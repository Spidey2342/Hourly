-- Hourly: report and block. Run once in Supabase > SQL Editor, after setup.sql.
--
-- Blocking hides two people from each other everywhere: names, photos, files and stickers.
-- Reports go to the people listed in private.admins. To add yourself, run this with your own sign-in email:
--   insert into private.admins select id from auth.users where email = 'you@example.com';

begin;

/* ---------- tables: in the private schema, so the app can only reach them through the functions below ---------- */
create table private.admins (user_id uuid primary key references public.profiles on delete cascade);
create table private.paused (user_id uuid primary key references public.profiles on delete cascade, since timestamptz not null default now());
create table private.blocks (
  user_id uuid not null references public.profiles on delete cascade,
  blocked uuid not null references public.profiles on delete cascade,
  primary key (user_id, blocked),
  check (user_id <> blocked)
);
create index on private.blocks (blocked);
create table private.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid references public.profiles on delete set null,
  target uuid not null references public.profiles on delete cascade,
  photo_id uuid references public.photos on delete set null,
  path text, -- set when a photo was reported
  group_name text,
  reason text not null check (reason in ('sexual', 'bully', 'danger', 'consent', 'minor', 'other')),
  created_at timestamptz not null default now()
);
create index on private.reports (reporter);
create index on private.reports (target);
create index on private.reports (photo_id);
create index on private.reports (path);
alter table private.admins enable row level security;
alter table private.paused enable row level security;
alter table private.blocks enable row level security;
alter table private.reports enable row level security;
revoke all on private.admins, private.paused, private.blocks, private.reports from public, anon, authenticated;

/* ---------- who can see whom ---------- */
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins a where a.user_id = (select auth.uid()));
$$;
create function private.is_paused() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.paused s where s.user_id = (select auth.uid()));
$$;
-- True if either of you blocked the other, or their account is paused.
create function private.hidden(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.blocks b where (b.user_id = (select auth.uid()) and b.blocked = uid) or (b.user_id = uid and b.blocked = (select auth.uid())))
    or exists (select 1 from private.paused s where s.user_id = uid);
$$;
-- An admin can open a photo only while there is a report about it.
create function private.reviewable(file text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() and exists (select 1 from private.reports r where r.path = file);
$$;
create function private.my_blocks() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color) order by p.name), '[]'::jsonb)
  from private.blocks b join public.profiles p on p.id = b.blocked where b.user_id = (select auth.uid());
$$;
create function private.report_count() returns bigint
language sql stable security definer set search_path = '' as $$
  select case when private.is_admin() then (select count(*) from private.reports) else 0 end;
$$;
revoke all on function private.is_admin(), private.is_paused(), private.hidden(uuid), private.reviewable(text), private.my_blocks(), private.report_count() from public;
grant execute on function private.is_admin(), private.is_paused(), private.hidden(uuid), private.reviewable(text), private.my_blocks(), private.report_count() to authenticated;

-- A paused account belongs to no group until it is restored.
create or replace function private.is_member(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.group_id = gid and m.user_id = (select auth.uid())) and not private.is_paused();
$$;
create or replace function private.in_folder(folder text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.group_id::text = folder and m.user_id = (select auth.uid())) and not private.is_paused();
$$;
create or replace function private.me() returns uuid
language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if private.is_paused() then raise exception 'account paused'; end if;
  return auth.uid();
end $$;

drop policy "you and people in your groups" on public.profiles;
create policy "you and people in your groups" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (private.knows(id) and not private.is_paused() and not private.hidden(id)));
drop policy "members of your groups" on public.members;
create policy "members of your groups" on public.members for select to authenticated
  using (private.is_member(group_id) and not private.hidden(user_id));
drop policy "photos in your groups" on public.photos;
create policy "photos in your groups" on public.photos for select to authenticated
  using (user_id = (select auth.uid()) or (private.is_member(group_id) and not private.hidden(user_id)));
drop policy "stickers in your groups" on public.reactions;
create policy "stickers in your groups" on public.reactions for select to authenticated
  using (exists (select 1 from public.photos p where p.id = photo_id) and not private.hidden(user_id));

-- Files follow the photos: you can open a file if you can see its photo.
drop policy "hourly: see your groups' photos" on storage.objects;
create policy "hourly: see your groups' photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and ((storage.foldername(name))[2] = (select auth.uid())::text
    or exists (select 1 from public.photos p where p.path = objects.name) or private.reviewable(name)));
create policy "hourly: admins remove reported photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and private.reviewable(name));

/* ---------- the app's functions ---------- */
create or replace function public.home() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'profile', (select jsonb_build_object('name', p.name, 'color', p.color) from public.profiles p where p.id = (select auth.uid())),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'members', (
        select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color) order by m.joined_at)
        from public.members m join public.profiles p on p.id = m.user_id where m.group_id = g.id)) order by g.created_at)
      from public.groups g), '[]'::jsonb),
    'blocked', private.my_blocks(), 'paused', private.is_paused(), 'admin', private.is_admin(), 'reports', private.report_count());
$$;

create or replace function public.set_reactions(p_photo uuid, p_list jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); gid uuid; owner uuid;
begin
  select group_id, user_id into gid, owner from public.photos where id = p_photo for update;
  if gid is null or not private.is_member(gid) or private.hidden(owner) then raise exception 'not a member'; end if;
  if jsonb_array_length(p_list) > 4 then raise exception 'too many stickers'; end if;
  delete from public.reactions where photo_id = p_photo and user_id = me;
  insert into public.reactions (photo_id, user_id, sticker, x, y, r)
    select p_photo, me, e->>'s', (e->>'x')::real, (e->>'y')::real, (e->>'r')::real from jsonb_array_elements(p_list) e;
end $$;

-- A paused person can still delete everything they have here.
create or replace function public.delete_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;

create function public.block_person(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  if p_user = me or not private.knows(p_user) then raise exception 'not in your groups'; end if;
  insert into private.blocks (user_id, blocked) values (me, p_user) on conflict do nothing;
end $$;
create function public.unblock_person(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from private.blocks where user_id = private.me() and blocked = p_user;
$$;

-- Report a photo (p_photo) or a person in one of your groups (p_user and p_group).
create function public.report(p_reason text, p_photo uuid default null, p_user uuid default null, p_group uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); who uuid := p_user; gid uuid := p_group; file text;
begin
  if p_photo is not null then select user_id, group_id, path into who, gid, file from public.photos where id = p_photo; end if;
  if who is null or who = me or not private.is_member(gid) or private.hidden(who)
    or not exists (select 1 from public.members where group_id = gid and user_id = who) then raise exception 'not in your groups'; end if;
  -- The same report twice counts once.
  if exists (select 1 from private.reports where reporter = me and target = who and path is not distinct from file) then return; end if;
  if (select count(*) from private.reports where reporter = me) >= 20 then raise exception 'too many reports'; end if;
  insert into private.reports (reporter, target, photo_id, path, group_name, reason)
    values (me, who, p_photo, file, (select name from public.groups where id = gid), p_reason);
end $$;

/* ---------- for admins ---------- */
create function public.review_list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'reason', r.reason, 'path', r.path, 'group', r.group_name, 'at', r.created_at,
        'who', t.name, 'by', b.name, 'self', r.target = auth.uid(), 'here', r.photo_id is not null) order by r.created_at), '[]'::jsonb)
      from private.reports r join public.profiles t on t.id = r.target left join public.profiles b on b.id = r.reporter),
    'paused', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color) order by s.since desc), '[]'::jsonb)
      from private.paused s join public.profiles p on p.id = s.user_id));
end $$;
-- p_action: 'keep' closes the report, 'remove' also deletes the photo, 'pause' also pauses the person. A closed report is deleted.
create function public.review(p_report uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare r private.reports;
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  select * into r from private.reports where id = p_report;
  if r.id is null then return; end if;
  if p_action = 'keep' then delete from private.reports where id = r.id;
  elsif p_action = 'remove' and r.path is not null then
    delete from private.reports where path = r.path;
    delete from public.photos where path = r.path;
  elsif p_action = 'pause' and r.target <> auth.uid() then
    insert into private.paused (user_id) values (r.target) on conflict do nothing;
    delete from private.reports where target = r.target;
  else raise exception 'not allowed'; end if;
end $$;
create function public.restore_person(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed'; end if;
  delete from private.paused where user_id = p_user;
end $$;

revoke all on function public.block_person(uuid), public.unblock_person(uuid), public.report(text, uuid, uuid, uuid),
  public.review_list(), public.review(uuid, text), public.restore_person(uuid) from public, anon;
grant execute on function public.block_person(uuid), public.unblock_person(uuid), public.report(text, uuid, uuid, uuid),
  public.review_list(), public.review(uuid, text), public.restore_person(uuid) to authenticated;

commit;
