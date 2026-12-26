// Installing Hourly as an app, and keeping it up to date.
import { useSyncExternalStore } from "react";

const KEY = "hourly-install"; // set once someone says "Not now" or installs
const android = /android/i.test(navigator.userAgent);
const installed = () => matchMedia("(display-mode: standalone)").matches;
const done = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };
let offer = null; // the browser's own install prompt, saved until someone taps Install
const subs = new Set(), tell = () => subs.forEach((f) => f());

addEventListener("beforeinstallprompt", (e) => {
  if (!android) return; // other devices keep their browser's own way
  e.preventDefault();
  if (!installed() && !done()) { offer = e; tell(); }
});
export function dismiss() {
  try { localStorage.setItem(KEY, "1"); } catch { /* it can ask again next time */ }
  offer = null;
  tell();
}
addEventListener("appinstalled", dismiss);
export const useOffer = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => offer);
export async function install() {
  const e = offer;
  offer = null; // the browser allows each prompt once
  tell();
  await e.prompt();
  if ((await e.userChoice).outcome === "accepted") dismiss();
}

if (import.meta.env.PROD && "serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));

// An installed app can stay open for days. Coming back after a while loads the newest version, unless you're in the middle of something.
const mine = document.querySelector('script[src*="/assets/"]')?.getAttribute("src");
let left = 0;
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") left = Date.now();
  else if (left && Date.now() - left > 60000) update();
});
addEventListener("pageshow", (e) => { if (e.persisted) update(); }); // the browser brought back a frozen copy of the page
setInterval(() => document.visibilityState === "visible" && update(), 15 * 60000);
// A file from an old version can be gone after an update. Load the new version, at most once a minute.
addEventListener("vite:preloadError", (e) => {
  const last = +sessionStorage.getItem("hourly-reload") || 0;
  if (Date.now() - last < 60000) return;
  e.preventDefault();
  sessionStorage.setItem("hourly-reload", Date.now());
  location.reload();
});
async function update() {
  if (!mine) return;
  const busy = () => document.querySelector("dialog[open], header[inert]") || /^#\/sign/.test(location.hash) || document.activeElement?.matches("input");
  try {
    const html = await (await fetch("/", { cache: "no-store" })).text();
    if (html.includes("/assets/") && !html.includes(mine) && !busy()) location.reload();
  } catch { /* offline: carry on */ }
}
