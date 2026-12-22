const CACHE = "spelling-v27";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png", "words.txt", "words2.txt", "words3.txt", "words4.txt", "img/buddy1.webp", "img/buddy2.webp"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("spelling-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  // The game page: try the internet first so new words show up, use the saved copy when offline.
  if (new URL(req.url).pathname.endsWith("/homework.json")) return; // always from the internet
  const wm = new URL(req.url).pathname.match(/\/(words\d*\.txt)$/);
  if (wm) {
    // The word lists: always try the internet first so new words show up right away.
    const name = wm[1];
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(name, c)); return r; })
      .catch(() => caches.match(name)));
    return;
  }
  if (req.mode === "navigate") {
    const p = new URL(req.url).pathname, other = /\/[^\/]+\.html$/.test(p) && !p.endsWith("/index.html");
    const key = other ? p.split("/").pop() : "index.html";
    e.respondWith(fetch(req).then(r => { const c = r.clone(); if (r.ok) caches.open(CACHE).then(x => x.put(key, c)); return r; })
      .catch(() => caches.match(key).then(h => h || caches.match("index.html"))));
    return;
  }
  // Everything else (icons, fonts): use the saved copy, fetch and save it the first time.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok || r.type === "opaque") { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); }
    return r;
  })));
});

// Homework alerts (sent by GitHub Actions every Mon/Wed 3 PM)
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "Homework time!", {
    body: d.body || "Open the app to see today's homework.",
    icon: "icon-192.png", badge: "icon-192.png", tag: "homework", renotify: true,
    data: { url: d.url || "./?hw=1" }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || "./?hw=1", self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    for (const w of ws) { if (w.url.startsWith(self.registration.scope)) { w.navigate(url); return w.focus(); } }
    return clients.openWindow(url);
  }));
});
