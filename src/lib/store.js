// Groups, photos and reactions. Signed-in groups are shared through Supabase; the rest live in this browser.
import { useSyncExternalStore } from "react";
import { rng, today, week } from "./core.js";
import { STICKERS } from "./stickers.js";
import { photoUrl } from "./photos.js";
import { linksFor, removeFiles, rpc, sb, upload } from "./cloud.js";

export const SAMPLE = { id: "sample", name: "The Usuals", members: ["You", "Maya", "Theo", "Priya", "Jonah"], sample: true };
const KEY = "hourly";
let state = { groups: [SAMPLE], cur: "sample", posts: new Map(), reacts: {}, ready: false,
  auth: sb ? "wait" : "off", user: null, profile: null, loaded: false, safety: null, shared: new Map(), own: {} };
let want = null; // the shared group to reopen once it has loaded
try {
  const s = JSON.parse(localStorage.getItem(KEY) || "{}");
  const groups = [SAMPLE, ...(s.groups || [])];
  want = s.cur;
  state = { ...state, groups, cur: groups.some((g) => g.id === s.cur) ? s.cur : "sample", reacts: s.reacts || {} };
} catch { /* start fresh */ }

const subs = new Set();
function set(patch) {
  state = { ...state, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify({ groups: state.groups.filter((g) => !g.sample && !g.shared), cur: want || state.cur, reacts: state.reacts }));
  } catch { /* private mode: keep working in memory */ }
  subs.forEach((f) => f());
}
export const useStore = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state);
export const groupOf = (s) => s.groups.find((g) => g.id === s.cur);

/* photos on disk */
let db = null;
export const loadImg = (src) => new Promise((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = no;
  i.src = src;
});
const wrap = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
(async () => {
  try {
    const r = indexedDB.open("hourly", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id" });
    db = await wrap(r);
    const all = await wrap(db.transaction("photos").objectStore("photos").getAll());
    const posts = new Map(state.posts);
    await Promise.all(all.map(async (p) => { try { posts.set(p.id, { ...p, img: await loadImg(p.src) }); } catch { /* skip a broken photo */ } }));
    set({ posts, ready: true });
  } catch { set({ ready: true }); }
})();
const write = (fn) => new Promise((ok, no) => {
  if (!db) return no(new Error("no storage"));
  const t = db.transaction("photos", "readwrite");
  fn(t.objectStore("photos"));
  t.oncomplete = ok;
  t.onerror = () => no(t.error);
});

const photoId = (gid, day, x, i) => `${gid}|${day}|${x}|${i}`;
export async function addPhoto(day, x, src, gallery) {
  if (groupOf(state).shared) {
    const gid = state.cur, path = `${gid}/${state.user.id}/${crypto.randomUUID()}.jpg`;
    await upload(path, src);
    try { await rpc("add_photo", { p_group: gid, p_day: day, p_hour: x, p_path: path, p_gallery: gallery }); }
    catch (e) { removeFiles([path]).catch(() => {}); throw e; }
    await refresh();
    return true;
  }
  const p = { id: photoId(state.cur, day, x, 0), src, gallery };
  const img = await loadImg(src);
  const reacts = { ...state.reacts };
  delete reacts[p.id];
  set({ posts: new Map(state.posts).set(p.id, { ...p, img }), reacts });
  try { await write((s) => s.put(p)); return true; } catch { return false; }
}
export async function removePhoto(p) {
  if (p.pid) {
    await removeFiles([p.path]);
    await rpc("remove_photo", { p_photo: p.pid });
    return refresh();
  }
  const id = p.id;
  const posts = new Map(state.posts), reacts = { ...state.reacts };
  posts.delete(id);
  delete reacts[id];
  set({ posts, reacts });
  write((s) => s.delete(id)).catch(() => {});
}
const saving = new Map(); // photo id -> timer, while your stickers are on their way
export function setReacts(p, list) {
  if (!p.pid) return set({ reacts: { ...state.reacts, [p.id]: list } });
  set({ own: { ...state.own, [p.id]: list } });
  clearTimeout(saving.get(p.id));
  const t = setTimeout(async () => {
    try { await rpc("set_reactions", { p_photo: p.pid, p_list: list.map(({ s, x, y, r }) => ({ s, x, y, r })) }); }
    catch { /* the next refresh shows what was really saved */ }
    if (saving.get(p.id) === t) saving.delete(p.id);
  }, 500);
  saving.set(p.id, t);
}
export function switchGroup(cur) { want = null; set({ cur }); refresh().catch(() => {}); }

/* ---------- accounts and shared groups ---------- */
// The name and color picked on the sign-up page, kept in this tab until the account exists.
const DRAFT = "hourly-draft";
export const saveDraft = (d) => d ? sessionStorage.setItem(DRAFT, JSON.stringify(d)) : sessionStorage.removeItem(DRAFT);
async function useDraft(home) {
  const d = JSON.parse(sessionStorage.getItem(DRAFT) || "null");
  if (!d) return;
  saveDraft(null); // if saving fails, the app asks for a name as usual
  if (!home.profile) try { await rpc("save_profile", { p_name: d.name, p_color: d.color }); home.profile = d; } catch { /* asked again in the app */ }
}

let turn = 0;
export async function refresh() {
  if (!state.user) return;
  const me = state.user.id, mine = ++turn, home = await rpc("home");
  await useDraft(home);
  const shared = home.groups.map((g) => {
    const m = [...g.members].sort((a, b) => (b.id === me) - (a.id === me)); // you first, then by join date
    return { id: g.id, name: g.name, shared: true, members: m.map((p) => p.name), ids: m.map((p) => p.id), colors: m.map((p) => p.color) };
  });
  const groups = [...state.groups.filter((g) => !g.shared), ...shared];
  const find = (id) => groups.some((g) => g.id === id);
  // The sample group is only for people without an account.
  const cur = want && want !== "sample" && find(want) ? want : state.cur !== "sample" && find(state.cur) ? state.cur : (shared[0] || groups.find((g) => !g.sample) || SAMPLE).id;
  const g = shared.find((q) => q.id === cur);
  let map = state.shared, own = state.own;
  if (g) {
    const list = await rpc("group_week", { p_group: cur, p_from: week()[0] }), link = await linksFor(list.map((p) => p.path));
    map = new Map(); own = {};
    for (const p of list) {
      const i = g.ids.indexOf(p.user), id = photoId(cur, p.day, p.hour, i), at = ({ by, ...r }) => ({ ...r, by: g.ids.indexOf(by) });
      map.set(id, { pid: p.id, path: p.path, url: link(p.path), gallery: p.gallery, base: p.reactions.filter((r) => r.by !== me).map(at) });
      own[id] = saving.has(id) ? state.own[id] || [] : p.reactions.filter((r) => r.by === me).map((r, n) => ({ ...at(r), k: p.id + n }));
    }
  }
  if (mine !== turn || state.user?.id !== me) return; // something newer has started
  want = null;
  // `blocked` is missing until supabase/safety.sql has been run; report and block stay hidden until then.
  const safety = home.blocked ? { blocked: home.blocked, paused: home.paused, admin: home.admin, reports: home.reports } : null;
  set({ groups, cur, profile: home.profile, loaded: true, safety, shared: map, own });
}
sb?.auth.onAuthStateChange((_, session) => {
  const user = session?.user || null;
  if (user && user.id === state.user?.id) return;
  if (user) set({ auth: "in", user, loaded: false });
  else {
    const groups = state.groups.filter((g) => !g.shared);
    set({ auth: "out", user: null, profile: null, loaded: false, safety: null, groups, cur: groups.some((g) => g.id === state.cur) ? state.cur : "sample", shared: new Map(), own: {} });
  }
  if (user) setTimeout(() => refresh().catch(() => {}), 0); // not inside the auth callback, which holds a lock
});
export async function saveProfile(name, color) { await rpc("save_profile", { p_name: name, p_color: color }); await refresh(); }
export async function blockPerson(id) { await rpc("block_person", { p_user: id }); await refresh(); }
export async function unblockPerson(id) { await rpc("unblock_person", { p_user: id }); await refresh(); }
export const sendReport = (why, who, gid) => rpc("report", who.photo ? { p_reason: why, p_photo: who.photo } : { p_reason: why, p_user: who.id, p_group: gid });
export async function joinGroup(code) { want = await rpc("join_group", { p_code: code }); await refresh(); }
export async function leaveGroup(gid) {
  await removeFiles(await rpc("my_files", { p_group: gid }));
  await rpc("leave_group", { p_group: gid });
  await refresh();
}
export async function deleteAccount() {
  await removeFiles(await rpc("my_files", { p_group: null }));
  await rpc("delete_account");
  await sb.auth.signOut({ scope: "local" });
}

export async function createGroup(name) {
  if (state.user) { want = await rpc("create_group", { p_name: name }); return refresh(); }
  const g = { id: "g" + Date.now(), name, members: ["You"] };
  set({ groups: [...state.groups, g], cur: g.id });
}

/* who posted what */
const scenesFor = (x) =>
  x < 5 || x > 20 ? ["gig", "night", "bed", "snack", "pet"]
  : x < 10 ? ["coffee", "sheets", "shoes", "train", "plant", "pet"]
  : x < 17 ? ["desk", "ramen", "pool", "coffee", "shoes", "city", "pet", "train", "plant"]
  : x < 19 ? ["road", "snack", "city", "ramen", "train"]
  : ["night", "snack", "gig", "ramen", "train"];
// How likely each sample friend is to post, so their habits (and awards) differ.
const HABIT = { You: 0.6, Maya: 0.72, Theo: 0.4, Priya: 0.6, Jonah: 0.52 };
const NIGHT = { Jonah: 0.6, Maya: 0.15, Theo: 0.2, Priya: 0.08, You: 0.15 };
const EARLY = { Priya: 0.7, Maya: 0.25, You: 0.2, Theo: 0.05, Jonah: 0.03 };

export function samplePhoto(name, i, day, x, id) {
  const l = scenesFor(x), seed = `${day}${x}${name}`;
  const base = Math.floor(rng(day + x)() * l.length);
  // Step through each set by hour, so neighbouring hours never repeat a photo.
  return { id, name, i, day, x, seed, url: photoUrl(l[(base + i) % l.length], x + +day.slice(-2) * 3) };
}
function sampleReacts(p, n) {
  const r = rng(p.seed + "react");
  if (r() > 0.3) return [];
  const by = (p.i + 1 + Math.floor(r() * (n - 1))) % n;
  return [{ s: STICKERS[Math.floor(r() * STICKERS.length)].id, by, x: 0.35 + r() * 0.4, y: 0.25 + r() * 0.3, r: r() * 0.6 - 0.3 }];
}
export function photosAt(st, g, day, x) {
  const out = [], t = today();
  if (g.shared) {
    g.members.forEach((name, i) => {
      const id = photoId(g.id, day, x, i), p = st.shared.get(id), own = st.own[id] || [];
      if (p) out.push({ ...p, id, name, i, color: g.colors[i], day, x, mine: i === 0, own, reacts: [...p.base, ...own] });
    });
    return out;
  }
  if (day > t || (day === t && x > new Date().getHours())) return out;
  g.members.forEach((name, i) => {
    const id = photoId(g.id, day, x, i), mine = i === 0 && st.posts.get(id);
    let p;
    if (mine) p = { id, name, i, day, x, img: mine.img, mine: true, gallery: mine.gallery, base: [] };
    else {
      if (!g.sample || (i === 0 && day === t)) return;
      const chance = x < 5 ? NIGHT[name] : x < 8 ? EARLY[name] : HABIT[name];
      if (rng(`${day}${x}${name}`)() >= chance) return;
      p = samplePhoto(name, i, day, x, id);
      p.base = sampleReacts(p, g.members.length);
    }
    p.own = st.reacts[id] || [];
    p.reacts = [...p.base, ...p.own];
    out.push(p);
  });
  return out;
}
export function weekOf(st, g) {
  const out = [];
  for (const day of week()) for (let x = 0; x < 24; x++) {
    const photos = photosAt(st, g, day, x);
    if (photos.length) out.push({ day, x, photos });
  }
  return out;
}
