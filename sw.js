/* 歌曲学习笔记 Service Worker
   策略：
   - 页面导航（index.html / 歌页）：网络优先，4 秒超时或断网回退缓存
     → 在线永远拿最新版，离线也能打开
   - 同源静态资源（发音包 / 主题脚本 / 图标）：缓存优先 + 后台静默更新
   - 跨域请求（Google 字体）：不代理，直接放行
   改动缓存结构或发音包内容时升级 CACHE 版本号，activate 会自动清旧缓存。 */
const CACHE = "song-notes-v13";
const CORE = [
  "./",
  "./index.html",
  "./sakwan.html",
  "./sakwan-audio.js",
  "./maithangkan.html",
  "./maithangkan-audio.js",
  "./near.html",
  "./song-publication-core.js?v=5",
  "./song-study.css?v=20261225-words1",
  "./song-study.js?v=20261225-words1",
  "./near-publication.json",
  "./admin-uploads.js?v=20261220-local1",
  "./until-you.html",
  "./phut-ching.html",
  "./i-like-you-the-most.html",
  "./melt.html",
  "./mai-khoei.html",
  "./aat-ja-mee-sak-wan.html",
  "./why-dont-you-stay.html",
  "./phaan.html",
  "./theme.css?v=20261225-controls1",
  "./theme.js?v=20261225-controls1",
  "./fx.js",
  "./manifest.webmanifest",
  "./favicon.svg",
  "./icon-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil((async function () {
    const cache = await caches.open(CACHE);
    // 逐个 add：某个文件 404 不至于让整个 SW 安装失败、离线全废
    await Promise.all(CORE.map(async function (url) {
      // Only add the new guard; keep already downloaded pronunciation audio.
      if (!await cache.match(url)) return cache.add(new Request(url, { cache: "reload" })).catch(function () {});
    }));
    self.skipWaiting();
  })());
});

self.addEventListener("activate", function (event) {
  event.waitUntil((async function () {
    const keys = await caches.keys();
    await Promise.all(keys.filter(function (k) {
      return k.indexOf("song-notes-") === 0 && k !== CACHE;
    }).map(function (k) { return caches.delete(k); }));
    await self.clients.claim();
  })());
});

function networkFirst(request) {
  return new Promise(function (resolve) {
    const timer = setTimeout(function () { resolve(null); }, 4000);
    fetch(request).then(function (response) {
      clearTimeout(timer);
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(function (c) { c.put(request, copy); });
      }
      resolve(response);
    }).catch(function () {
      clearTimeout(timer);
      resolve(null);
    });
  }).then(function (response) {
    if (response) return response;
    return caches.match(request).then(function (hit) {
      return hit || caches.match("./index.html");
    });
  });
}

function staleWhileRevalidate(request) {
  return caches.match(request).then(function (hit) {
    const refresh = fetch(request).then(function (response) {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(function (c) { c.put(request, copy); });
      }
      return response;
    }).catch(function () { return null; });
    return hit || refresh;
  });
}

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // 原唱按需分段播放，交给浏览器处理 Range，避免把 206 响应写入 Cache API。
  if (request.headers.has("Range") || url.pathname.endsWith(".mp3")) return;

  // A published timeline must be read from the network before a cached copy.
  if (url.pathname.endsWith('/near-publication.json')) {
    event.respondWith(fetch(request, {cache: 'no-store'}).then(function(response) {
      if (!response.ok) throw new Error('Publication unavailable');
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(function(cache) { return cache.put(request, copy); }));
      return response;
    }).catch(function() {
      return caches.match(request).then(function(hit) { return hit || Response.error(); });
    }));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }
  event.respondWith(staleWhileRevalidate(request));
});
