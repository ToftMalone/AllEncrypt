'use strict';
// Rend le site utilisable hors ligne. Le réseau passe toujours en premier, pour qu'une correction
// de sécurité arrive dès la visite suivante ; la copie locale ne sert que sans connexion, ou si le réseau ne répond pas.
const VERSION_SITE = 'liwdkmj7se9t6689'; // inscrite par version.js : à chaque version, toute la copie locale est refaite
const CACHE = 'allencrypt';
const FICHIERS = [
  './', 'manifest.webmanifest', 'icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'css/formes.css', 'css/style.css', 'fonts/roboto-flex-latin.woff2',
  'js/langues.js', 'js/zip.js', 'js/sortie.js', 'js/crypto.js', 'js/force.js', 'js/app.js', 'js/worker.js',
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
    // Pendant une mise en ligne, le serveur peut encore donner d'anciens fichiers : on réessaiera à la prochaine visite.
    for (const f of ['./', 'js/app.js']) {
      if (!(await reponses[FICHIERS.indexOf(f)].clone().text()).includes(VERSION_SITE)) throw new Error('versions différentes');
    }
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

let muet = 0; // dernière fois que le réseau n'a pas répondu à temps
async function repondre(ev, fichier) {
  const reseau = fetch(ev.request, { cache: 'no-cache' });
  const cache = await caches.open(CACHE);
  // La page, js/ et css/ vont ensemble : seule l'installation les remplace, tous à la fois.
  if (!/^(\.\/|js\/|css\/)/.test(fichier)) {
    ev.waitUntil(reseau.then(r => { if (r.ok) return cache.put(fichier, r.clone()); }).catch(() => {}));
  }
  const copie = await cache.match(fichier);
  if (!copie) return reseau;
  // Une fois le réseau reconnu muet, on ne refait pas attendre pour chaque fichier.
  const delai = Date.now() - muet < 30000 ? 200 : 4000;
  const patience = new Promise(r => setTimeout(r, delai, null));
  const reponse = await Promise.race([reseau, patience]).catch(() => copie);
  if (!reponse) muet = Date.now();
  return reponse || copie;
}

/*
 * Gros résultats : le calcul envoie ses morceaux par un MessagePort, et le navigateur les télécharge comme un
 * fichier ordinaire venu d'un serveur. Rien ne quitte l'appareil et rien ne s'accumule en mémoire.
 */
const envois = new Map();

self.addEventListener('message', ev => {
  const { data, ports: [port] } = ev;
  if (typeof data?.effacer === 'string' && data.effacer.startsWith('resultat-')) return ev.waitUntil(effacer(data.effacer, data.delai));
  if (!data?.telechargement || !port) return; // simple signal, pour que le navigateur ne nous endorme pas
  envois.set(data.telechargement, { ...data, port });
  port.postMessage({ ping: true }); // prêt, et capable de répondre à « ping »
});

/** Une page se ferme en laissant un résultat dans l'espace réservé (Safari, voir app.js) : on l'efface dès qu'elle a lâché son verrou. */
async function effacer(nom, delai) {
  await new Promise(r => setTimeout(r, delai));
  const supprimer = async () => {
    const dossier = await navigator.storage.getDirectory();
    for (let essai = 0; essai < 20; essai++) {
      try { return await dossier.removeEntry(nom); }
      catch (e) { if (e.name === 'NotFoundError') return; }
      await new Promise(r => setTimeout(r, 250)); // encore ouvert par un calcul qui s'arrête
    }
  };
  await (navigator.locks ? navigator.locks.request(nom, supprimer) : supprimer());
}

function servir(id) {
  const envoi = envois.get(id);
  if (!envoi) return new Response(null, { status: 404 });
  envois.delete(id);
  const { port, nom, taille } = envoi;
  let recu = () => {};
  const corps = new ReadableStream({
    start(flux) {
      port.onmessage = ({ data }) => {
        if (data === 'ping') return port.postMessage('pong');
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
