'use strict';
// Rend le site utilisable hors ligne. Le réseau passe toujours en premier, pour qu'une correction
// de sécurité arrive dès la visite suivante ; la copie locale ne sert que sans connexion.
const VERSION_SITE = '0ymd0e2wpp76ftej'; // inscrite par version.js : à chaque version, toute la copie locale est refaite
const CACHE = 'allencrypt';
const FICHIERS = [
  './', 'manifest.webmanifest', 'icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'css/formes.css', 'css/style.css', 'fonts/roboto-flex-latin.woff2',
  'js/langues.js', 'js/zip.js', 'js/sortie.js', 'js/crypto.js', 'js/mots.js', 'js/app.js', 'js/worker.js',
  'vendor/libsodium/libsodium-sumo.js', 'vendor/libsodium/libsodium-wrappers.js'
];
// Gardés seulement après une première utilisation : inutile de les imposer à tout le monde.
const AU_BESOIN = ['fonts/roboto-flex-cyrillic.woff2'];
const PREFIXE = 'telechargement/';

self.addEventListener('install', ev => {
  self.skipWaiting();
  ev.waitUntil((async () => {
    const reponses = await Promise.all(FICHIERS.map(f => fetch(`${f}?v=${VERSION_SITE}`, { cache: 'no-cache' })));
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
  if (chemin.startsWith(PREFIXE)) return ev.respondWith(servir(chemin.slice(PREFIXE.length)));
  const fichier = chemin === '' || chemin === 'index.html' ? './' : chemin;
  if (FICHIERS.includes(fichier) || AU_BESOIN.includes(fichier)) ev.respondWith(repondre(ev, fichier));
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

/*
 * Gros résultats : le calcul envoie ses morceaux par un MessagePort, et le navigateur les télécharge comme un
 * fichier ordinaire venu d'un serveur. Rien ne quitte l'appareil et rien ne s'accumule en mémoire.
 */
const envois = new Map();

self.addEventListener('message', ({ data, ports: [port] }) => {
  if (!data?.telechargement || !port) return; // simple signal, pour que le navigateur ne nous endorme pas
  envois.set(data.telechargement, { ...data, port });
  port.postMessage('pret');
});

function servir(id) {
  const envoi = envois.get(id);
  if (!envoi) return new Response(null, { status: 404 });
  envois.delete(id);
  const { port, nom, taille } = envoi;
  let recu = () => {};
  const corps = new ReadableStream({
    start(flux) {
      port.onmessage = ({ data }) => {
        if (data === 'fin') flux.close();
        else if (data === 'erreur') flux.error(new Error('interrompu'));
        else flux.enqueue(data);
        recu();
      };
    },
    pull() { return new Promise(r => { recu = r; port.postMessage('suite'); }); },
    cancel() { port.postMessage('arret'); }
  }, { highWaterMark: 2 });
  const nomCode = encodeURIComponent(nom.toWellFormed?.() ?? nom).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16));
  return new Response(corps, { headers: {
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': `attachment; filename*=UTF-8''${nomCode}`,
    'Content-Length': String(taille),
    'X-Content-Type-Options': 'nosniff'
  } });
}
