const CACHE_VERSION = "vajranova-cache-v2";

// मुख्य App Shell फ़ाइलें (ऑफ़लाइन चलने के लिए)
const APP_SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./style.css",
  "./script.js",
  "./movies.js",
  "./books.js",
  "./games.js",
  "./js/app-bootstrap.js",
  "./icon-192.png"
];

// पूरी तरह ऑफ़लाइन होने पर बैकअप पेज
const OFFLINE_FALLBACK_HTML = `<!DOCTYPE html>
<html lang="hi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>VajranovA - Offline</title>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #0f172a; color: #f8fafc; font-family: system-ui, sans-serif; text-align: center; padding: 24px; }
    h1 { color: #38bdf8; margin-bottom: 8px; font-size: 24px; }
    p { color: #94a3b8; max-width: 340px; line-height: 1.5; font-size: 14px; }
    button { margin-top: 16px; background: #e50914; color: #fff; border: none; padding: 10px 20px; border-radius: 8px; font-weight: 700; cursor: pointer; }
  </style>
</head>
<body>
  <h1>✨ VajranovA</h1>
  <p>अभी इंटरनेट कनेक्शन उपलब्ध नहीं है। नेटवर्क वापस आते ही नीचे दिए बटन पर टैप करें।</p>
  <button type="button" onclick="location.reload()">↻ दोबारा कोशिश करें</button>
</body>
</html>`;

// ==========================================
// 1. Install: सुरक्षित तरीके से App Shell प्री-कैश करें
// ==========================================
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.allSettled(
          APP_SHELL_ASSETS.map(async (assetUrl) => {
            try {
              const res = await fetch(assetUrl, { cache: "no-cache" });
              if (res.ok && res.type === "basic") {
                await cache.put(assetUrl, res);
              }
            } catch {
              // कोई फ़ाइल उपलब्ध न होने पर पूरा SW install न रुके
            }
          })
        )
      )
      .then(() => self.skipWaiting())
  );
});

// ==========================================
// 2. Activate: पुराने वर्ज़न के सारे कैश हटाएँ
// ==========================================
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

// ==========================================
// 3. Caching Strategies
// ==========================================
async function networkFirst(request, { isNavigation = false } = {}) {
  const cache = await caches.open(CACHE_VERSION);
  try {
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.ok && networkResponse.type === "basic") {
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch {
    const cachedResponse = await cache.match(request);
    if (cachedResponse) return cachedResponse;

    if (isNavigation) {
      const cachedHome = (await cache.match("./index.html")) || (await cache.match("./"));
      if (cachedHome) return cachedHome;

      return new Response(OFFLINE_FALLBACK_HTML, {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8" }
      });
    }

    return new Response(JSON.stringify({ error: "offline" }), {
      status: 503,
      headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_VERSION);
  const cachedResponse = await cache.match(request);

  const networkUpdate = fetch(request)
    .then((networkResponse) => {
      if (networkResponse && networkResponse.ok && networkResponse.type === "basic") {
        cache.put(request, networkResponse.clone());
      }
      return networkResponse;
    })
    .catch(() => null);

  if (cachedResponse) {
    return cachedResponse;
  }

  const fresh = await networkUpdate;
  return (
    fresh ||
    new Response("", {
      status: 504,
      statusText: "Gateway Timeout"
    })
  );
}

// ==========================================
// 4. Fetch Router (Third-party / Firebase / Non-GET Bypass)
// ==========================================
self.addEventListener("fetch", (event) => {
  const { request } = event;

  // केवल GET रिक्वेस्ट हैंडल करें (Firestore POST/PUT आदि को न छुएँ)
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // बाहरी साइट्स (Ads, YouTube, OpenSheet, Google APIs) और Firebase internal paths को सीधा जाने दें
  if (url.origin !== self.location.origin || url.pathname.startsWith("/__/")) {
    return;
  }

  // HTML पेज नेविगेशन -> Network-First
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, { isNavigation: true }));
    return;
  }

  // लोकल JSON डेटा (games.json, hindi_quotes.json) -> Network-First
  if (url.pathname.endsWith(".json")) {
    event.respondWith(networkFirst(request));
    return;
  }

  // CSS, JS, Icons, Images -> Stale-While-Revalidate
  event.respondWith(staleWhileRevalidate(request));
});

