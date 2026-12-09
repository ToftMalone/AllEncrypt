/* AllEncrypt — service worker : fonctionnement hors ligne + réception des partages (Android).
   Aucun contenu utilisateur n'est envoyé sur le réseau : les partages restent dans le cache local. */
"use strict";
const VERSION = "allencrypt-v2";
const SHARE_CACHE = "allencrypt-share";
const FONT_CACHE = "allencrypt-fonts";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./vendor/libsodium-sumo.js",
  "./vendor/libsodium-wrappers-sumo.js",
  "./icons/favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon.png",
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
    const keep = new Set([VERSION, SHARE_CACHE, FONT_CACHE]);
    for (const k of await caches.keys()) if (!keep.has(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

const scopeUrl = new URL(self.registration.scope);

async function handleShare(request) {
  try {
    const form = await request.formData();
    const files = form.getAll("file").filter((f) => f && typeof f === "object" && "size" in f && (f.size > 0 || f.name));
    const text = [form.get("text"), form.get("url"), form.get("title")].find((v) => typeof v === "string" && v.trim()) || "";
    const c = await caches.open(SHARE_CACHE);
    if (files.length) {
      const f = files[0];
      await c.put("share-file", new Response(f, { headers: { "Content-Type": f.type || "application/octet-stream" } }));
      await c.put("share-meta", new Response(JSON.stringify({ file: { name: f.name, type: f.type }, count: files.length }), { headers: { "Content-Type": "application/json" } }));
    } else if (text) {
      await c.put("share-meta", new Response(JSON.stringify({ text }), { headers: { "Content-Type": "application/json" } }));
    }
    return Response.redirect(new URL("./?share=1", scopeUrl).href, 303);
  } catch (e) {
    return Response.redirect(new URL("./?share=error", scopeUrl).href, 303);
  }
}

// Réseau d'abord (3 s max) pour la page, afin de recevoir vite les mises à jour ; cache sinon.
async function networkFirst(request, cacheKey) {
  const cache = await caches.open(VERSION);
  try {
    const res = await Promise.race([
      fetch(request),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 3000)),
    ]);
    if (res && res.ok) cache.put(cacheKey, res.clone());
    return res;
  } catch (e) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
    throw e;
  }
}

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

  if (url.origin === scopeUrl.origin) {
    if (req.mode === "navigate") {
      event.respondWith(networkFirst(req, "./index.html"));
    } else {
      event.respondWith(staleWhileRevalidate(req, VERSION));
    }
    return;
  }
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(staleWhileRevalidate(req, FONT_CACHE));
  }
});
