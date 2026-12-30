'use strict';
/*
 * Où va le résultat. Toutes les sorties ont la même forme : add(octets), finish(), abort().
 *
 *   blob      en morceaux gérés par le navigateur, suffisant jusqu'à quelques centaines de Mo
 *   fichier   écrit dans le fichier choisi par l'utilisateur (Chrome et Edge sur ordinateur)
 *   flux      envoyé au service worker, qui en fait un téléchargement ordinaire (Firefox, Chrome sur Android)
 *   prive     écrit dans l'espace disque réservé au site, puis téléchargé (Safari)
 *
 * « fichier » et « flux » ne gardent rien en mémoire : seul l'espace disque limite la taille.
 * Un déchiffrement qui échoue en route appelle abort() : le fichier entamé est abandonné.
 */
const Sorties = (() => {
  const erreur = code => Object.assign(new Error(code), { code });
  const traduire = e => e.code && typeof e.code === 'string' ? e : erreur(e.name === 'QuotaExceededError' ? 'taille' : 'arrete');

  /** Regroupe la sortie en Blobs, que le navigateur peut ranger sur le disque au lieu de la mémoire. */
  function blob() {
    const blobs = [];
    let parts = [];
    // Faute de place, un navigateur peut créer sans erreur un Blob illisible : on relit un octet pour le savoir.
    const check = async b => {
      try { await b.slice(0, 1).arrayBuffer(); } catch { throw erreur('taille'); }
      return b;
    };
    const flush = async () => {
      const b = new Blob(parts);
      parts = [];
      blobs.push(await check(b));
    };
    return {
      async add(octets) { parts.push(octets); if (parts.length === 32) await flush(); },
      async finish() { await flush(); return check(new Blob(blobs, { type: 'application/octet-stream' })); },
      async abort() {}
    };
  }

  async function fichier({ fichier: cible }) {
    const ecriture = await cible.createWritable().catch(e => { throw traduire(e); });
    return {
      add: octets => ecriture.write(octets).catch(e => { throw traduire(e); }),
      async finish() { await ecriture.close().catch(e => { throw traduire(e); }); return null; },
      async abort() {
        // Le navigateur a créé un fichier vide au moment du choix : on ne le laisse pas traîner.
        try { await ecriture.abort(); } catch { /* déjà fermé */ }
        try { if (!(await cible.getFile()).size) await cible.remove(); } catch { /* suppression impossible ici */ }
      }
    };
  }

  /** Le service worker demande chaque morceau par « suite » : on n'envoie jamais plus vite que le disque n'écrit. */
  function flux({ port, ping }) {
    let demandes = 0, arrete = false, reveil = () => {}, silences = 0;
    port.onmessage = ({ data }) => {
      silences = 0;
      if (data === 'suite') demandes++;
      if (data === 'arret') arrete = true;
      reveil();
    };
    const tour = async () => {
      if (!demandes && !arrete) {
        // Un service worker arrêté par le navigateur ne prévient pas : sans réponse pendant 15 s, on renonce.
        silences = 0;
        const veille = ping && setInterval(() => {
          if (++silences > 4) { arrete = true; reveil(); } else port.postMessage('ping');
        }, 3000);
        while (!demandes && !arrete) await new Promise(r => { reveil = r; });
        clearInterval(veille);
      }
      if (arrete) throw erreur('arrete');
      demandes--;
    };
    return {
      async add(octets) { if (octets.length) { await tour(); port.postMessage(octets, [octets.buffer]); } },
      async finish() { await tour(); port.postMessage('fin'); return null; },
      async abort() { port.postMessage('erreur'); }
    };
  }

  async function prive({ nom }) {
    const dossier = await navigator.storage.getDirectory();
    const cible = await dossier.getFileHandle(nom, { create: true });
    const acces = await cible.createSyncAccessHandle();
    let position = 0;
    return {
      async add(octets) {
        let ecrits = 0;
        try { ecrits = acces.write(octets, { at: position }); } catch (e) { throw erreur('taille'); }
        if (ecrits !== octets.length) throw erreur('taille');
        position += ecrits;
      },
      async finish() { acces.flush(); acces.close(); return cible.getFile(); },
      async abort() { acces.close(); await dossier.removeEntry(nom); }
    };
  }

  async function ouvrir(choix) {
    if (choix.fichier) return fichier(choix);
    if (choix.port) return flux(choix);
    if (choix.nom) try { return await prive(choix); } catch { /* espace réservé indisponible */ }
    return blob();
  }

  return { blob, ouvrir };
})();

if (typeof module === 'object') module.exports = Sorties;
