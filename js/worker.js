'use strict';
// Le calcul se fait ici pour que la page reste fluide. Annuler revient à arrêter ce worker.
importScripts('../vendor/libsodium/libsodium-sumo.js', '../vendor/libsodium/libsodium-wrappers.js', 'zip.js' + location.search, 'crypto.js' + location.search);

self.onmessage = async ({ data: demande }) => {
  try {
    await sodium.ready;
    postMessage({ resultat: await AllEncrypt.run(sodium, demande, {
      progres: progres => postMessage({ progres }),
      phase: phase => postMessage({ phase })
    }) });
  } catch (e) {
    postMessage({ erreur: e.code || 'inconnu' });
  }
};
postMessage({ pret: true });
