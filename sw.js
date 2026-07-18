/* ==========================================================================
   Service Worker — Dashboard
   Ne met en cache QUE le shell du dashboard lui-même (index.html, css, js,
   config.json, manifest, icônes). Toute autre requête — en particulier les
   fetch() de découverte vers les manifest.json / index.html des applis
   listées — passe directement au réseau, sans jamais être interceptée.
   ========================================================================== */

const CACHE_NAME = "dashboard-shell-v1";

const SHELL_ASSETS = [
  ".",
  "index.html",
  "styles.css",
  "app.js",
  "config.json",
  "manifest.json",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
  "icons/favicon.png",
];

// Base = dossier où vit sw.js, calculée une fois, de façon synchrone.
const BASE = self.location.href.replace(/sw\.js(\?.*)?$/, "");
const SHELL_URLS = new Set(SHELL_ASSETS.map((asset) => new URL(asset, BASE).href));
const INDEX_URL = new URL("index.html", BASE).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll([...SHELL_URLS]);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const isOwnShellAsset = SHELL_URLS.has(request.url);
  const isOwnNavigation = request.mode === "navigate" && request.url.startsWith(BASE);

  // Rien à voir avec le shell du dashboard (par ex. un fetch de découverte
  // vers une appli tierce, ou une navigation vers une autre appli) :
  // on laisse passer, le navigateur gère la requête normalement.
  if (!isOwnShellAsset && !isOwnNavigation) return;

  event.respondWith(
    (async () => {
      const cached = await caches.match(request);

      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
          }
          return response;
        })
        .catch(async () => cached || (await caches.match(INDEX_URL)));

      return cached || networkFetch;
    })()
  );
});
