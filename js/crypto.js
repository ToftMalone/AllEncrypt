'use strict';
/*
 * Cœur de chiffrement d'AllEncrypt. Chargé par le worker, ou directement par la page
 * quand le navigateur refuse les workers (site ouvert en file://).
 *
 * Format d'un fichier .enc, version 1 :
 *
 *   signature   10 octets   "ALLENCRYPT"
 *   version      1 octet    1
 *   sel         16 octets   aléatoire, pour Argon2id
 *   en-tête     24 octets   secretstream XChaCha20-Poly1305
 *   contrôle    17 octets   message vide, qui authentifie tout ce qui précède
 *   morceaux    1 Mio + 17 octets chacun, le dernier pouvant être plus court
 *
 * Le contrôle distingue un mauvais mot de passe d'un fichier abîmé : s'il ne passe pas,
 * c'est la clé (ou l'en-tête) ; si un morceau suivant ne passe pas, le contenu a changé.
 * Le dernier morceau porte l'étiquette FINAL, donc un fichier tronqué est toujours détecté.
 */
const AllEncrypt = (() => {
  const SIGNATURE = new TextEncoder().encode('ALLENCRYPT');
  const VERSION = 1;
  const SALT = 16, HEADER = 24, OVERHEAD = 17;
  const PREFIX = SIGNATURE.length + 1 + SALT + HEADER;
  const CHUNK = 1024 * 1024;
  // Figés pour la version 1. Les changer impose une nouvelle version du format.
  const ARGON_OPS = 3, ARGON_MEM = 128 * 1024 * 1024;

  class CryptoError extends Error {
    /** @param {'motdepasse'|'altere'|'version'|'lecture'|'memoire'|'taille'} code */
    constructor(code) { super(code); this.code = code; }
  }

  async function read(blob, start, end) {
    try { return new Uint8Array(await blob.slice(start, end).arrayBuffer()); }
    catch { throw new CryptoError('lecture'); }
  }

  const hasSignature = bytes => SIGNATURE.every((b, i) => bytes[i] === b);

  /** Vrai si le fichier commence par la signature d'AllEncrypt. */
  async function isEncrypted(file) {
    return hasSignature(await read(file, 0, SIGNATURE.length));
  }

  function deriveKey(sodium, password, salt) {
    // NFC : « é » s'écrit de deux façons en Unicode selon le système, la clé doit être la même.
    const bytes = new TextEncoder().encode(password.normalize('NFC'));
    try {
      return sodium.crypto_pwhash(sodium.crypto_secretstream_xchacha20poly1305_KEYBYTES, bytes, salt,
        ARGON_OPS, ARGON_MEM, sodium.crypto_pwhash_ALG_ARGON2ID13);
    } catch { throw new CryptoError('memoire'); }
  }

  /** Regroupe la sortie en Blobs, que le navigateur peut ranger sur le disque au lieu de la mémoire. */
  function collector() {
    const blobs = [];
    let parts = [];
    // Faute de place, un navigateur peut créer sans erreur un Blob illisible : on relit un octet pour le savoir.
    const check = async blob => {
      try { await blob.slice(0, 1).arrayBuffer(); } catch { throw new CryptoError('taille'); }
      return blob;
    };
    const flush = async () => {
      const blob = new Blob(parts);
      parts = [];
      blobs.push(await check(blob));
    };
    return {
      async add(bytes) { parts.push(bytes); if (parts.length === 32) await flush(); },
      async finish() { await flush(); return check(new Blob(blobs, { type: 'application/octet-stream' })); }
    };
  }

  async function encrypt(sodium, file, password, onProgress = () => {}) {
    const salt = sodium.randombytes_buf(SALT);
    const key = deriveKey(sodium, password, salt);
    const { state, header } = sodium.crypto_secretstream_xchacha20poly1305_init_push(key);
    sodium.memzero(key);
    const push = (bytes, ad, tag) => sodium.crypto_secretstream_xchacha20poly1305_push(state, bytes, ad, tag);
    const { crypto_secretstream_xchacha20poly1305_TAG_MESSAGE: MESSAGE,
      crypto_secretstream_xchacha20poly1305_TAG_FINAL: FINAL } = sodium;

    const prefix = new Uint8Array(PREFIX);
    prefix.set(SIGNATURE);
    prefix[SIGNATURE.length] = VERSION;
    prefix.set(salt, SIGNATURE.length + 1);
    prefix.set(header, SIGNATURE.length + 1 + SALT);

    const out = collector();
    await out.add(prefix);
    await out.add(push(new Uint8Array(0), prefix, MESSAGE));
    let pos = 0;
    do { // au moins un morceau, même pour un fichier vide
      const end = Math.min(pos + CHUNK, file.size);
      await out.add(push(await read(file, pos, end), null, end === file.size ? FINAL : MESSAGE));
      pos = end;
      onProgress(file.size ? pos / file.size : 1);
    } while (pos < file.size);
    return out.finish();
  }

  async function decrypt(sodium, file, password, onProgress = () => {}) {
    const start = await read(file, 0, PREFIX + OVERHEAD);
    if (!hasSignature(start)) throw new CryptoError('altere');
    if (start.length > SIGNATURE.length && start[SIGNATURE.length] !== VERSION) throw new CryptoError('version');
    if (file.size < PREFIX + 2 * OVERHEAD) throw new CryptoError('altere');

    const prefix = start.subarray(0, PREFIX);
    const salt = prefix.slice(SIGNATURE.length + 1, SIGNATURE.length + 1 + SALT);
    const key = deriveKey(sodium, password, salt);
    const state = sodium.crypto_secretstream_xchacha20poly1305_init_pull(prefix.slice(PREFIX - HEADER), key);
    sodium.memzero(key);
    const pull = (bytes, ad) => sodium.crypto_secretstream_xchacha20poly1305_pull(state, bytes, ad);
    if (!pull(start.slice(PREFIX), prefix)) throw new CryptoError('motdepasse');

    const out = collector();
    let pos = PREFIX + OVERHEAD;
    while (pos < file.size) {
      const end = Math.min(pos + CHUNK + OVERHEAD, file.size);
      if (end - pos < OVERHEAD) throw new CryptoError('altere');
      const chunk = pull(await read(file, pos, end), null);
      const isLast = end === file.size;
      if (!chunk || (chunk.tag === sodium.crypto_secretstream_xchacha20poly1305_TAG_FINAL) !== isLast) {
        throw new CryptoError('altere');
      }
      await out.add(chunk.message);
      pos = end;
      onProgress(pos / file.size);
    }
    return out.finish();
  }

  return { isEncrypted, encrypt, decrypt };
})();

if (typeof module === 'object') module.exports = AllEncrypt;
