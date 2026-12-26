// Lets Hourly open without a signal. The page always comes from the network first, so updates arrive on their own.
// Only Hourly's own files are kept. Photos, accounts and anything from Supabase are never stored here.
const CACHE = "hourly-1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (e.request.mode === "navigate") e.respondWith(page(e.request));
  else if (url.pathname.startsWith("/assets/")) e.respondWith(asset(e.request));
});
async function page(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok && new URL(req.url).pathname === "/") {
      const html = await res.clone().text();
      await cache.put("/", new Response(html, { headers: { "content-type": "text/html" } })); // saved without the address, which can hold a sign-in code
    }
    return res;
  } catch { return (await cache.match("/")) || Response.error(); }
}
// These file names change with every update, so a saved copy is never out of date.
async function asset(req) {
  const cache = await caches.open(CACHE), hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    await cache.put(req, res.clone());
    const keys = (await cache.keys()).filter((k) => new URL(k.url).pathname.startsWith("/assets/"));
    await Promise.all(keys.slice(0, -40).map((k) => cache.delete(k))); // drop files from old versions
  }
  return res;
}
