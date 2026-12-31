'use strict';
// Le calcul se fait ici pour que la page reste fluide. Annuler revient à arrêter ce worker.
// base et version viennent de adresseWorker(), dans app.js. Un onglet ouvert avant cette version charge encore ce fichier directement.
const base = self.BASE ?? new URL('../', location.href).href, version = self.VERSION ?? location.search;
importScripts(base + 'vendor/libsodium/libsodium-sumo.js', base + 'vendor/libsodium/libsodium-wrappers.js',
  ...['zip', 'sortie', 'crypto'].map(f => `${base}js/${f}.js${version}`));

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
