/* 特异4课的农场 · 离线缓存 Service Worker
   策略：HTML 网络优先（在线时永远拿最新版，断网回退缓存），
   静态资源（图标 / manifest）缓存优先。改版时同步 bump VER，
   旧缓存会在 activate 时清掉。路径全部相对，兼容根目录与
   子路径（如 GitHub Pages 的 /farm-game/）两种托管。 */
var VER = "v51";
var CACHE = "erico-farm-" + VER;
var CORE = [
  "./",
  "index.html",
  "assets/manifest.webmanifest",
  "assets/icon-32.png",
  "assets/icon-48.png",
  "assets/icon-180.png",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/icon-512-maskable.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(CORE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return; /* 外部资源（字体等）走默认网络 */
  var accept = req.headers.get("accept") || "";
  var isHTML = req.mode === "navigate" || accept.indexOf("text/html") !== -1;
  if (isHTML) {
    /* 网络优先：有网时永远是新版；断网回退缓存里的页面 */
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put("index.html", copy); });
        return res;
      }).catch(function () {
        return caches.match("index.html").then(function (hit) {
          return hit || caches.match("./");
        });
      })
    );
    return;
  }
  /* 静态资源：缓存优先，缺了再联网并顺手存下 */
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      });
    })
  );
});
