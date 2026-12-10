/* AllEncrypt — service worker : fonctionnement hors ligne + réception des partages (Android).
   Aucun contenu utilisateur n'est envoyé sur le réseau : les partages restent dans le cache local. */
"use strict";
const VERSION = "allencrypt-v13";
const V = "?v=13"; // même suffixe que dans index.html : une nouvelle page ne réutilise jamais d'anciens scripts
const SHARE_CACHE = "allencrypt-share";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./i18n.js" + V,
  "./core.js" + V,
  "./worker.js" + V,
  "./vendor/libsodium-sumo.js" + V,
  "./vendor/libsodium-wrappers-sumo.js" + V,
  "./fonts/fonts.css" + V,
  "./fonts/roboto-flex-latin.woff2",
  "./fonts/roboto-flex-latin-ext.woff2",
  "./fonts/roboto-mono-latin.woff2",
  "./icons/logo-graphite.svg",
  "./icons/logo-graphite-192.png",
  "./icons/logo-graphite-512.png",
  "./icons/logo-graphite-maskable-512.png",
  "./icons/logo-graphite-apple-touch.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keep = new Set([VERSION, SHARE_CACHE]); // l'ancien cache des polices Google est supprimé
    // Le cache est partagé par tous les sites de <compte>.github.io : on ne touche qu'aux nôtres.
    for (const k of await caches.keys()) if (k.startsWith("allencrypt-") && !keep.has(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

const scopeUrl = new URL(self.registration.scope);

async function handleShare(request) {
  // Un partage vient du système (Sec-Fetch-Site: none) ou de l'application elle-même ;
  // un autre site ne peut pas glisser de fichiers ou de texte dans AllEncrypt.
  const site = request.headers.get("Sec-Fetch-Site");
  if (site && site !== "none" && site !== "same-origin") return Response.redirect(new URL("./", scopeUrl).href, 303);
  try {
    const form = await request.formData();
    const files = form.getAll("file").filter((f) => f && typeof f === "object" && "size" in f && (f.size > 0 || f.name));
    // Texte partagé : texte et lien (beaucoup d'applications envoient les deux) ; le titre seulement s'il n'y a rien d'autre.
    const field = (k) => { const v = form.get(k); return typeof v === "string" ? v.trim() : ""; };
    const parts = [];
    for (const v of [field("text"), field("url")]) if (v && !parts.some((x) => x.includes(v))) parts.push(v);
    if (!parts.length && field("title")) parts.push(field("title"));
    const text = parts.join("\n");
    await caches.delete(SHARE_CACHE);
    const c = await caches.open(SHARE_CACHE);
    if (files.length) {
      const list = files.map((f) => ({ name: f.name, type: f.type }));
      for (let i = 0; i < files.length; i++) {
        await c.put("share-file-" + i, new Response(files[i], { headers: { "Content-Type": files[i].type || "application/octet-stream" } }));
      }
      await c.put("share-meta", new Response(JSON.stringify({ files: list }), { headers: { "Content-Type": "application/json" } }));
    } else if (text) {
      await c.put("share-meta", new Response(JSON.stringify({ text }), { headers: { "Content-Type": "application/json" } }));
    }
    return Response.redirect(new URL("./?share=1", scopeUrl).href, 303);
  } catch (e) {
    await caches.delete(SHARE_CACHE).catch(() => {});
    return Response.redirect(new URL("./?share=error", scopeUrl).href, 303);
  }
}

// Page de l'application : réseau d'abord (3 s max) pour recevoir vite les mises à jour ; cache sinon.
async function networkFirst(request, cacheKey) {
  const cache = await caches.open(VERSION);
  let timer;
  try {
    const res = await Promise.race([
      fetch(request),
      new Promise((_, rej) => { timer = setTimeout(() => rej(new Error("timeout")), 3000); }),
    ]);
    const html = (res.headers.get("content-type") || "").includes("text/html");
    if (res.ok && html) { cache.put(cacheKey, res.clone()); return res; }
    const hit = await cache.match(cacheKey);
    return hit || res;
  } catch (e) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
    throw e;
  } finally { clearTimeout(timer); }
}
const isShell = (url) => url.pathname === scopeUrl.pathname || url.pathname === scopeUrl.pathname + "index.html";

// Cache d'abord, rafraîchi en arrière-plan.
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const net = fetch(request).then((res) => {
    if (res && (res.ok || res.type === "opaque")) cache.put(request, res.clone());
    return res;
  }).catch(() => null);
  return hit || (await net) || Response.error();
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);

  if (req.method === "POST" && url.origin === scopeUrl.origin && url.pathname === new URL("./share-target", scopeUrl).pathname) {
    event.respondWith(handleShare(req));
    return;
  }
  if (req.method !== "GET") return;

  if (url.origin === scopeUrl.origin && url.pathname.startsWith(scopeUrl.pathname)) {
    if (req.mode === "navigate") {
      // Seule la page de l'application est mise en cache ; les autres pages du site passent telles quelles.
      if (isShell(url)) event.respondWith(networkFirst(req, "./index.html"));
    } else {
      event.respondWith(staleWhileRevalidate(req, VERSION));
    }
    return;
  }
});
