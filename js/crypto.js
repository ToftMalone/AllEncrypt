'use strict';
/*
 * Cœur de chiffrement d'AllEncrypt. Chargé par le worker, ou directement par la page
 * quand le navigateur refuse les workers (site ouvert en file://).
 *
 * Format d'un fichier .enc, version 2 (entiers petit-boutistes) :
 *
 *   signature   10 octets   "ALLENCRYPT"
 *   version      1 octet    2
 *   réservé      2 octets   0
 *   L            2 octets   longueur de l'indice
 *   M            4 octets   longueur des informations privées, une fois en clair
 *   indice       L octets   UTF-8, LISIBLE PAR TOUS mais protégé contre la modification
 *   sel         16 octets   aléatoire, pour Argon2id
 *   en-tête     24 octets   secretstream XChaCha20-Poly1305
 *   privé       M + 17      JSON chiffré ({ nom }), complété d'espaces pour ne pas trahir la longueur du nom ;
 *                           authentifie aussi tout ce qui précède
 *   morceaux    1 Mio + 17 octets chacun, le dernier pouvant être plus court
 *
 * La version 1, toujours lisible, n'a ni octets réservés, ni L, M et indice :
 * le sel suit la version, et la partie privée est vide.
 *
 * La partie privée distingue un mauvais mot de passe d'un fichier abîmé : si elle ne passe pas,
 * c'est la clé (ou l'en-tête) ; si un morceau suivant ne passe pas, le contenu a changé.
 * Le dernier morceau porte l'étiquette FINAL, donc un fichier tronqué est toujours détecté.
 *
 * Clé : Argon2id(mot de passe, sel).
 */
const AllEncrypt = (() => {
  const SIGNATURE = new TextEncoder().encode('ALLENCRYPT');
  const VERSION = 2;
  const SALT = 16, HEADER = 24, OVERHEAD = 17;
  const FIXE = SIGNATURE.length + 9;
  const CHUNK = 1024 * 1024;
  const INDICE_MAX = 1024, PRIVE_MAX = 65536, BOURRAGE = 256;
  const MIO = 1024 * 1024;
  // Coût d'Argon2id. Le changer impose une nouvelle version du format.
  const PASSES = 3, MEMOIRE = 128 * MIO;

  class CryptoError extends Error {
    /** @param {'motdepasse'|'altere'|'version'|'lecture'|'memoire'} code */
    constructor(code) { super(code); this.code = code; }
  }

  async function read(blob, start, end) {
    try { return new Uint8Array(await blob.slice(start, end).arrayBuffer()); }
    catch { throw new CryptoError('lecture'); }
  }

  const hasSignature = bytes => SIGNATURE.every((b, i) => bytes[i] === b);

  /** Lit ce qui est en clair au début d'un fichier. Ne demande ni mot de passe ni libsodium. */
  async function inspect(file) {
    const start = await read(file, 0, FIXE + INDICE_MAX);
    if (!hasSignature(start)) return { chiffre: false };
    const info = { chiffre: true, version: start[SIGNATURE.length], reserve: 0, indice: '', prive: 0, fixe: SIGNATURE.length + 1 };
    if (info.version !== 2 || start.length < FIXE) return info;
    const vue = new DataView(start.buffer), base = SIGNATURE.length + 1;
    const longueur = vue.getUint16(base + 2, true);
    info.reserve = start[base] | start[base + 1];
    info.prive = vue.getUint32(base + 4, true);
    info.fixe = FIXE + longueur;
    info.valide = longueur <= INDICE_MAX && info.prive <= PRIVE_MAX;
    if (info.valide) info.indice = new TextDecoder().decode(start.subarray(FIXE, FIXE + longueur));
    return info;
  }

  function deriveKey(sodium, password, salt) {
    // NFC : « é » s'écrit de deux façons en Unicode selon le système, la clé doit être la même.
    const bytes = new TextEncoder().encode(password.normalize('NFC'));
    try {
      return sodium.crypto_pwhash(sodium.crypto_secretstream_xchacha20poly1305_KEYBYTES, bytes, salt,
        PASSES, MEMOIRE, sodium.crypto_pwhash_ALG_ARGON2ID13);
    } catch { throw new CryptoError('memoire'); }
  }

  function encodePrivate(nom) {
    const json = new TextEncoder().encode(JSON.stringify(nom ? { nom } : {}));
    const bytes = new Uint8Array(Math.ceil(json.length / BOURRAGE) * BOURRAGE).fill(0x20);
    bytes.set(json);
    return bytes;
  }

  /**
   * @param {{motDePasse: string, indice?: string, nom?: string}} options
   *   nom : nom d'origine à enregistrer, chiffré, dans le fichier
   * @param {(infos: {nom: string, taille: number}) => Promise<object>} ouvrir
   *   donne la sortie (voir sortie.js), une fois la clé calculée ; reçoit la taille exacte du résultat
   */
  async function encrypt(sodium, file, { motDePasse, indice = '', nom = '' }, onProgress = () => {}, ouvrir = Sorties.blob) {
    const salt = sodium.randombytes_buf(SALT);
    const hint = new TextEncoder().encode(indice);
    if (hint.length > INDICE_MAX) throw new RangeError('indice trop long');
    const prive = encodePrivate(nom);
    const key = deriveKey(sodium, motDePasse, salt);
    const { state, header } = sodium.crypto_secretstream_xchacha20poly1305_init_push(key);
    sodium.memzero(key);
    const push = (bytes, ad, tag) => sodium.crypto_secretstream_xchacha20poly1305_push(state, bytes, ad, tag);
    const { crypto_secretstream_xchacha20poly1305_TAG_MESSAGE: MESSAGE,
      crypto_secretstream_xchacha20poly1305_TAG_FINAL: FINAL } = sodium;

    const prefix = new Uint8Array(FIXE + hint.length + SALT + HEADER);
    const vue = new DataView(prefix.buffer), base = SIGNATURE.length;
    prefix.set(SIGNATURE);
    prefix[base] = VERSION;
    vue.setUint16(base + 3, hint.length, true);
    vue.setUint32(base + 5, prive.length, true);
    prefix.set(hint, FIXE);
    prefix.set(salt, FIXE + hint.length);
    prefix.set(header, FIXE + hint.length + SALT);

    const debut = push(prive, prefix, MESSAGE);
    const morceaux = Math.max(1, Math.ceil(file.size / CHUNK));
    const out = await ouvrir({ nom: '', taille: prefix.length + debut.length + file.size + morceaux * OVERHEAD });
    return ecrire(out, async () => {
      await out.add(prefix);
      await out.add(debut);
      let pos = 0;
      do { // au moins un morceau, même pour un fichier vide
        const end = Math.min(pos + CHUNK, file.size);
        await out.add(push(await read(file, pos, end), null, end === file.size ? FINAL : MESSAGE));
        pos = end;
        onProgress(file.size ? pos / file.size : 1);
      } while (pos < file.size);
      return { blob: await out.finish() };
    });
  }

  async function decrypt(sodium, file, { motDePasse }, onProgress = () => {}, ouvrir = Sorties.blob) {
    const info = await inspect(file);
    if (!info.chiffre) throw new CryptoError('altere');
    if (info.version !== undefined && info.version !== 1 && info.version !== 2 || info.reserve) throw new CryptoError('version');
    const taillePrefixe = info.fixe + SALT + HEADER;
    if (info.version === undefined || (info.version === 2 && !info.valide)
      || file.size < taillePrefixe + info.prive + 2 * OVERHEAD) throw new CryptoError('altere');

    const prefix = await read(file, 0, taillePrefixe);
    const salt = prefix.slice(info.fixe, info.fixe + SALT);
    const key = deriveKey(sodium, motDePasse, salt);
    const state = sodium.crypto_secretstream_xchacha20poly1305_init_pull(prefix.slice(taillePrefixe - HEADER), key);
    sodium.memzero(key);
    const pull = (bytes, ad) => sodium.crypto_secretstream_xchacha20poly1305_pull(state, bytes, ad);
    let pos = taillePrefixe + info.prive + OVERHEAD;
    const prive = pull(await read(file, taillePrefixe, pos), prefix);
    if (!prive) throw new CryptoError('motdepasse');
    const { nom = '' } = info.version === 1 ? {} : JSON.parse(new TextDecoder().decode(prive.message));

    const morceaux = Math.ceil((file.size - pos) / (CHUNK + OVERHEAD));
    const out = await ouvrir({ nom: String(nom), taille: Math.max(0, file.size - pos - morceaux * OVERHEAD) });
    return ecrire(out, async () => {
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
      return { blob: await out.finish(), nom: String(nom) };
    });
  }

  /** En cas d'échec, abandonne ce qui est déjà écrit avant de transmettre l'erreur. */
  async function ecrire(out, travail) {
    try { return await travail(); }
    catch (e) {
      try { await out.abort(); } catch { /* l'erreur d'origine compte plus */ }
      throw e;
    }
  }

  /** Sans WebAssembly (mode Isolement d'Apple, ou vieux navigateur que la CSP en prive), la clé est bien plus lente : autant le dire. */
  function wasmMarche() {
    try { return !!new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); } catch { return false; }
  }

  /**
   * Travail complet demandé par la page, dans le worker ou non.
   * @param {{mode: 'encrypt'|'decrypt', fichiers: {chemin: string, fichier: File}[], groupe: boolean, direct: boolean, options: object}} demande
   *   direct : le résultat est trop gros pour un Blob, suivi.sortie() dit où l'écrire
   * @param {{progres: (p: number) => void, phase: (nom: 'groupe'|'cle'|'cleLente'|'contenu') => void,
   *   sortie: (infos: {nom: string, taille: number}) => Promise<object>}} suivi
   */
  async function run(sodium, { mode, fichiers, groupe, direct, options }, { progres, phase, sortie }) {
    let source = fichiers[0].fichier, debut = 0;
    if (groupe) {
      phase('groupe');
      debut = .3;
      source = await Zip.creer(fichiers, read, p => progres(p * debut));
    }
    phase(wasmMarche() ? 'cle' : 'cleLente');
    // Argon2id bloque son fil d'exécution : on laisse d'abord la page s'afficher.
    await new Promise(r => setTimeout(r, 60));
    return (mode === 'encrypt' ? encrypt : decrypt)(sodium, source, options, p => {
      phase('contenu');
      progres(debut + p * (1 - debut));
    }, direct ? async infos => Sorties.ouvrir(await sortie(infos)) : undefined);
  }

  return { inspect, encrypt, decrypt, run };
})();

if (typeof module === 'object') module.exports = AllEncrypt;
