'use strict';
// Le calcul se fait ici pour que la page reste fluide. Annuler revient à arrêter ce worker.
const v = location.search;
importScripts('../vendor/libsodium/libsodium-sumo.js', '../vendor/libsodium/libsodium-wrappers.js', 'zip.js' + v, 'sortie.js' + v, 'crypto.js' + v);

let annule = false, choisie;

self.onmessage = async ({ data }) => {
  if (data.annuler) { annule = true; return choisie?.({ annuler: true }); }
  if (data.sortie) return choisie(data.sortie);
  const verifier = () => { if (annule) throw new Error('annulé'); };
  try {
    await sodium.ready;
    postMessage({ resultat: await AllEncrypt.run(sodium, data, {
      progres(progres) { verifier(); postMessage({ progres }); },
      phase: phase => postMessage({ phase }),
      async sortie(infos) {
        const reponse = new Promise(r => { choisie = r; });
        postMessage({ sortie: infos });
        const sortie = await reponse;
        verifier();
        return sortie;
      }
    }) });
  } catch (e) {
    postMessage({ erreur: e.code || 'inconnu' });
  }
};
postMessage({ pret: true });
