// Cache hors ligne. data.json : réseau d'abord, cache en secours.
const CACHE = "g5-br-v13";
const FICHIERS = ["./", "index.html", "style.css", "app.js", "data.json", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png", "vendor/qrcode.js", "vendor/jsQR.js"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS))); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }).then((r) => {
      const copie = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copie));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((cs) => cs.length ? cs[0].focus() : self.clients.openWindow(e.notification.tag && e.notification.tag.startsWith("pret-") ? "./#revue" : "./")));
});
