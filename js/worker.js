'use strict';
// Le calcul se fait ici pour que la page reste fluide. Annuler revient à arrêter ce worker.
importScripts('../vendor/libsodium/libsodium-sumo.js', '../vendor/libsodium/libsodium-wrappers.js', 'crypto.js');

self.onmessage = async ({ data: { mode, file, password } }) => {
  try {
    await sodium.ready;
    const blob = await AllEncrypt[mode](sodium, file, password, progress => postMessage({ progress }));
    postMessage({ blob });
  } catch (e) {
    postMessage({ error: e.code || 'inconnu' });
  }
};
postMessage({ ready: true });
