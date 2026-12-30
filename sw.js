'use strict';
// Rend le site utilisable hors ligne. Le réseau passe toujours en premier, pour qu'une correction
// de sécurité arrive dès la visite suivante ; la copie locale ne sert que sans connexion.
const VERSION_SITE = 'bc200c1381'; // inscrite par version.js : à chaque version, toute la copie locale est refaite
const CACHE = 'allencrypt';
const FICHIERS = [
  './', 'manifest.webmanifest', 'icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'css/formes.css', 'css/style.css', 'fonts/roboto-flex-latin.woff2',
  'js/zip.js', 'js/crypto.js', 'js/mots.js', 'js/app.js', 'js/worker.js',
  'vendor/libsodium/libsodium-sumo.js', 'vendor/libsodium/libsodium-wrappers.js'
];

self.addEventListener('install', ev => {
  self.skipWaiting();
  ev.waitUntil((async () => {
    const reponses = await Promise.all(FICHIERS.map(f => fetch(`${f}?v=bc200c1381${VERSION_SITE}`, { cache: 'no-cache' })));
    if (!reponses.every(r => r.ok)) throw new Error('copie locale incomplète');
    const cache = await caches.open(CACHE);
    await Promise.all(FICHIERS.map((f, i) => cache.put(f, reponses[i])));
  })());
});
self.addEventListener('activate', ev => ev.waitUntil(self.clients.claim()));

self.addEventListener('fetch', ev => {
  const adresse = new URL(ev.request.url), portee = self.registration.scope;
  if (ev.request.method !== 'GET' || !adresse.href.startsWith(portee)) return;
  const chemin = (adresse.origin + adresse.pathname).slice(portee.length);
  const fichier = chemin === '' || chemin === 'index.html' ? './' : chemin;
  if (FICHIERS.includes(fichier)) ev.respondWith(repondre(ev, fichier));
});

async function repondre(ev, fichier) {
  const cache = await caches.open(CACHE);
  try {
    const reponse = await fetch(ev.request, { cache: 'no-cache' });
    if (reponse.ok) ev.waitUntil(cache.put(fichier, reponse.clone()));
    return reponse;
  } catch (e) {
    const copie = await cache.match(fichier);
    if (copie) return copie;
    throw e;
  }
}
