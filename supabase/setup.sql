-- Hourly: database, privacy rules and photo storage.
-- Paste all of this into Supabase > SQL Editor and press Run, once, on a new project.
--
-- How access works: signed-in people can only READ rows for groups they belong to (the policies below).
-- Every WRITE goes through a function that checks who is asking, so the tables take no direct writes.

begin;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

/* ---------- tables ---------- */
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  color smallint not null default 0 check (color between 0 and 4)
);
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 24),
  created_at timestamptz not null default now()
);
create table public.members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index on public.members (user_id);
create table public.invites (
  code text primary key,
  group_id uuid not null references public.groups on delete cascade,
  expires_at timestamptz not null default now() + interval '14 days'
);
create index on public.invites (group_id);
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null,
  user_id uuid not null,
  day date not null,
  hour smallint not null check (hour between 0 and 23),
  path text not null unique,
  gallery boolean not null default false,
  created_at timestamptz not null default now(),
  unique (group_id, user_id, day, hour),
  -- Leaving a group takes your photos with you.
  foreign key (group_id, user_id) references public.members on delete cascade
);
create index on public.photos (group_id, day);
create table public.reactions (
  id bigint generated always as identity primary key,
  photo_id uuid not null references public.photos on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  sticker text not null check (sticker in ('iconic', 'same', 'cooked', 'noway', 'mood', 'ten')),
  x real not null check (x between 0 and 1),
  y real not null check (y between 0 and 1),
  r real not null check (r between -1 and 1)
);
create index on public.reactions (photo_id);
create index on public.reactions (user_id);

/* ---------- who can read what ---------- */
create function private.is_member(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.group_id = gid and m.user_id = (select auth.uid()));
$$;
create function private.knows(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members a join public.members b using (group_id)
    where a.user_id = (select auth.uid()) and b.user_id = uid);
$$;
-- Files are stored as <group>/<user>/<file>.jpg
create function private.in_folder(folder text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.group_id::text = folder and m.user_id = (select auth.uid()));
$$;
revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.photos enable row level security;
alter table public.reactions enable row level security;

create policy "you and people in your groups" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.knows(id));
create policy "your groups" on public.groups for select to authenticated using (private.is_member(id));
create policy "members of your groups" on public.members for select to authenticated using (private.is_member(group_id));
create policy "photos in your groups" on public.photos for select to authenticated using (private.is_member(group_id));
create policy "stickers in your groups" on public.reactions for select to authenticated
  using (exists (select 1 from public.photos p where p.id = photo_id));
-- invites has no policy on purpose: codes are only reachable through the functions below.

revoke all on public.profiles, public.groups, public.members, public.invites, public.photos, public.reactions from anon, authenticated;
grant select on public.profiles, public.groups, public.members, public.photos, public.reactions to authenticated;

/* ---------- tidy up ---------- */
create function private.drop_empty_group() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.groups g where g.id = old.group_id
    and not exists (select 1 from public.members m where m.group_id = g.id);
  return null;
end $$;
create trigger drop_empty_group after delete on public.members for each row execute function private.drop_empty_group();
revoke all on function private.drop_empty_group() from public;

/* ---------- reading ---------- */
create function public.home() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'profile', (select jsonb_build_object('name', p.name, 'color', p.color) from public.profiles p where p.id = (select auth.uid())),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'members', (
        select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color) order by m.joined_at)
        from public.members m join public.profiles p on p.id = m.user_id where m.group_id = g.id)) order by g.created_at)
      from public.groups g), '[]'::jsonb));
$$;
create function public.group_week(p_group uuid, p_from date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'user', p.user_id, 'day', p.day, 'hour', p.hour, 'path', p.path, 'gallery', p.gallery,
    'reactions', (select coalesce(jsonb_agg(jsonb_build_object('by', r.user_id, 's', r.sticker, 'x', r.x, 'y', r.y, 'r', r.r) order by r.id), '[]'::jsonb)
                  from public.reactions r where r.photo_id = p.id))), '[]'::jsonb)
  from public.photos p where p.group_id = p_group and p.day >= p_from;
$$;
-- Your own files, so they can be removed from storage when you leave a group or delete your account.
create function public.my_files(p_group uuid default null) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(p.path), '[]'::jsonb) from public.photos p
  where p.user_id = (select auth.uid()) and (p_group is null or p.group_id = p_group);
$$;

/* ---------- writing ---------- */
create function private.me() returns uuid
language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  return auth.uid();
end $$;
revoke all on function private.me() from public;

create function public.save_profile(p_name text, p_color int) returns void
language sql security definer set search_path = '' as $$
  insert into public.profiles (id, name, color) values (private.me(), btrim(p_name), p_color)
  on conflict (id) do update set name = excluded.name, color = excluded.color;
$$;

create function public.create_group(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); gid uuid;
begin
  if (select count(*) from public.members where user_id = me) >= 20 then raise exception 'too many groups'; end if;
  insert into public.groups (name) values (btrim(p_name)) returning id into gid;
  insert into public.members (group_id, user_id) values (gid, me);
  return gid;
end $$;

-- Returns the group's working invite. p_fresh switches the old one off and makes a new one.
create function public.invite_code(p_group uuid, p_fresh boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  perform private.me();
  if not private.is_member(p_group) then raise exception 'not a member'; end if;
  perform 1 from public.groups where id = p_group for update;
  if p_fresh then delete from public.invites where group_id = p_group; end if;
  select code into c from public.invites where group_id = p_group and expires_at > now() + interval '1 day' limit 1;
  if c is null then
    delete from public.invites where group_id = p_group;
    c := replace(gen_random_uuid()::text, '-', '');
    insert into public.invites (code, group_id) values (c, p_group);
  end if;
  return c;
end $$;

-- What someone sees before joining: the group's name and size, nothing else.
create function public.preview_invite(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', g.name, 'count', (select count(*) from public.members m where m.group_id = g.id))
  from public.invites i join public.groups g on g.id = i.group_id
  where i.code = p_code and i.expires_at > now();
$$;

create function public.join_group(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); gid uuid;
begin
  select group_id into gid from public.invites where code = p_code and expires_at > now();
  if gid is null then raise exception 'invite expired'; end if;
  perform 1 from public.groups where id = gid for update;
  if exists (select 1 from public.members where group_id = gid and user_id = me) then return gid; end if;
  if (select count(*) from public.members where group_id = gid) >= 12 then raise exception 'group full'; end if;
  if (select count(*) from public.members where user_id = me) >= 20 then raise exception 'too many groups'; end if;
  insert into public.members (group_id, user_id) values (gid, me);
  return gid;
end $$;

create function public.add_photo(p_group uuid, p_day date, p_hour int, p_path text, p_gallery boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); pid uuid;
begin
  if not private.is_member(p_group) then raise exception 'not a member'; end if;
  -- One day either side covers every time zone.
  if p_day not between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date + 1 then raise exception 'wrong day'; end if;
  if p_path !~ ('^' || p_group || '/' || me || '/[0-9a-f-]{36}\.jpg$') then raise exception 'wrong path'; end if;
  insert into public.photos (group_id, user_id, day, hour, path, gallery)
    values (p_group, me, p_day, p_hour, p_path, p_gallery) returning id into pid;
  return pid;
end $$;

create function public.remove_photo(p_photo uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.photos where id = p_photo and user_id = private.me();
$$;

-- Replaces your stickers on one photo. Four at most.
create function public.set_reactions(p_photo uuid, p_list jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); gid uuid;
begin
  select group_id into gid from public.photos where id = p_photo for update;
  if gid is null or not private.is_member(gid) then raise exception 'not a member'; end if;
  if jsonb_array_length(p_list) > 4 then raise exception 'too many stickers'; end if;
  delete from public.reactions where photo_id = p_photo and user_id = me;
  insert into public.reactions (photo_id, user_id, sticker, x, y, r)
    select p_photo, me, e->>'s', (e->>'x')::real, (e->>'y')::real, (e->>'r')::real from jsonb_array_elements(p_list) e;
end $$;

create function public.leave_group(p_group uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  delete from public.reactions r using public.photos p where r.photo_id = p.id and p.group_id = p_group and r.user_id = me;
  delete from public.members where group_id = p_group and user_id = me;
end $$;

create function public.delete_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = private.me();
$$;

revoke all on function public.home(), public.group_week(uuid, date), public.my_files(uuid), public.save_profile(text, int),
  public.create_group(text), public.invite_code(uuid, boolean), public.preview_invite(text), public.join_group(text),
  public.add_photo(uuid, date, int, text, boolean), public.remove_photo(uuid), public.set_reactions(uuid, jsonb),
  public.leave_group(uuid), public.delete_account() from public, anon;
grant execute on function public.home(), public.group_week(uuid, date), public.my_files(uuid), public.save_profile(text, int),
  public.create_group(text), public.invite_code(uuid, boolean), public.preview_invite(text), public.join_group(text),
  public.add_photo(uuid, date, int, text, boolean), public.remove_photo(uuid), public.set_reactions(uuid, jsonb),
  public.leave_group(uuid), public.delete_account() to authenticated;
grant execute on function public.preview_invite(text) to anon;

/* ---------- photo files: private, 2 MB, JPG only ---------- */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('photos', 'photos', false, 2097152, array['image/jpeg']);
create policy "hourly: see your groups' photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and private.in_folder((storage.foldername(name))[1]));
create policy "hourly: add your own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and private.in_folder((storage.foldername(name))[1]) and (storage.foldername(name))[2] = (select auth.uid())::text);
create policy "hourly: remove your own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[2] = (select auth.uid())::text);

commit;
