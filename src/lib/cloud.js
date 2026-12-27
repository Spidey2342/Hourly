// Talks to Supabase: accounts, groups, shared photos. Without keys in .env.local, `sb` is null and the app stays on this device.
import { createClient } from "@supabase/supabase-js";

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key, VITE_EMAIL_LOGIN } = import.meta.env;
export const sb = url && key ? createClient(url, key, { auth: { flowType: "pkce" } }) : null;
export const emailLogin = VITE_EMAIL_LOGIN === "on";

export async function rpc(name, args) {
  const { data, error } = await sb.rpc(name, args);
  if (error) throw error;
  return data;
}
const SAY = [
  ["invite expired", "That invite link has expired. Ask for a new one."],
  ["group full", "That group is full. Groups hold 12 people."],
  ["too many groups", "You're in 20 groups already. Leave one first."],
  ["account paused", "Your account is paused, so this isn't available."],
  ["too many reports", "You have a lot of reports waiting already. Try again once they've been looked at."],
  ["not in your groups", "They're no longer in your groups."],
  ["photos_group", "You already posted in that hour."],
  ["expired or is invalid", "That code is wrong or has expired."],
  ["rate limit", "Too many tries. Wait a minute, then try again."],
  ["google is off", "Google sign-in isn't switched on yet. Try again soon."],
  ["not authorized", "This email can't get codes yet. Use Google instead."],
];
export const explain = (e) => SAY.find(([k]) => (e?.message || "").toLowerCase().includes(k))?.[1] || "Something went wrong. Check your connection and try again.";

// Google opens as a full page, so find out first if it's switched on instead of landing on an error there.
export async function googleSignIn() {
  const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
  if (res.ok && (await res.json()).external?.google === false) throw Error("google is off");
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
  if (error) throw error;
}

/* files */
const bucket = () => sb.storage.from("photos");
export async function upload(path, dataUrl) {
  const blob = await (await fetch(dataUrl)).blob();
  const { error } = await bucket().upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw error;
}
export async function removeFiles(paths) {
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await bucket().remove(paths.slice(i, i + 100));
    if (error) throw error;
  }
}
// The bucket is private, so photos are shown through links that last a day.
const links = new Map(), DAY = 86400;
export async function linksFor(paths) {
  const soon = Date.now() + 3600e3, need = paths.filter((p) => !(links.get(p)?.until > soon));
  if (need.length) {
    const { data, error } = await bucket().createSignedUrls(need, DAY);
    if (error) throw error;
    for (const d of data) if (d.signedUrl) links.set(d.path, { url: d.signedUrl, until: Date.now() + DAY * 1000 });
  }
  return (p) => links.get(p)?.url;
}
