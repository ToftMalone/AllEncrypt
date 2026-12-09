/* AllEncrypt : noyau crypto commun à la page (index.html) et aux workers (worker.js).
   Ni DOM ni texte affiché : les erreurs portent un code (aeCode), traduit en message par la page. */
// Révision du noyau : la page refuse un worker dont le noyau diffère (à changer à chaque modification de core.js ou worker.js).
const CORE_REV = 1;
const SSH = 24, ABYTES = 17, AES_TAG = 16; // champ de 24 o par couche ; surcoût XChaCha20-Poly1305 / AES-256-GCM
const LAYER_CONTEXT = "AllEncrypt-AE2-layer";
const ALG_X = 0, ALG_A = 1; // algorithme d'une couche : XChaCha20-Poly1305 ou AES-256-GCM
const algOf = (version, i) => version >= 2 && i % 2 === 1 ? ALG_A : ALG_X;
const overheadFor = (version, passes) => { let n = 0; for (let i = 0; i < passes; i++) n += algOf(version, i) === ALG_A ? AES_TAG : ABYTES; return n; };
// Codes : "auth" (bloc idx, compté à partir de 1, non authentique), "trunc" (contenu coupé ou réordonné), "noaes".
const coreErr = (code, idx) => Object.assign(new Error(code), { aeCode: code, idx });
const LAYER_CTX_BYTES = new TextEncoder().encode(LAYER_CONTEXT);

function argon(pwBytes, salt, ops, memKib) {
  const S = self.sodium;
  return S.crypto_pwhash(32, pwBytes, salt, ops, memKib * 1024, S.crypto_pwhash_ALG_ARGON2ID13);
}
function layerKey(c, i, alg) {
  const msg = new Uint8Array(LAYER_CTX_BYTES.length + 2);
  msg.set(LAYER_CTX_BYTES); msg[LAYER_CTX_BYTES.length] = i; msg[LAYER_CTX_BYTES.length + 1] = alg;
  return self.sodium.crypto_generichash(32, msg, c);
}
async function aesKey(key, field, usage) {
  const subtle = self.crypto && self.crypto.subtle;
  if (!subtle) throw coreErr("noaes");
  const sub = self.sodium.crypto_generichash(32, field, key);
  try { return await subtle.importKey("raw", sub, { name: "AES-GCM" }, false, [usage]); }
  finally { self.sodium.memzero(sub); }
}
// Couches idx0 … idx0 + keys.length − 1. fields = null : chiffrement, avec un champ de 24 o neuf par couche
// (en-tête secretstream ou graine AES) ; sinon déchiffrement avec les champs lus dans l'en-tête.
async function makeLayers(version, idx0, keys, fields) {
  const S = self.sodium, layers = [], out = [];
  for (let k = 0; k < keys.length; k++) {
    const aes = algOf(version, idx0 + k) === ALG_A;
    if (fields) {
      layers.push(aes ? { aes: await aesKey(keys[k], fields[k], "decrypt") }
        : { state: S.crypto_secretstream_xchacha20poly1305_init_pull(fields[k], keys[k]) });
    } else if (aes) {
      const field = S.randombytes_buf(SSH);
      layers.push({ aes: await aesKey(keys[k], field, "encrypt") }); out.push(field);
    } else {
      const r = S.crypto_secretstream_xchacha20poly1305_init_push(keys[k]);
      layers.push({ state: r.state }); out.push(r.header);
    }
  }
  return { layers, fields: fields || out };
}

// Nonce AES-GCM d'un bloc : numéro (7 o, petit-boutiste) ‖ 0 0 0 0 ‖ drapeau « dernier bloc ».
function gcmIv(idx, last) {
  const iv = new Uint8Array(12);
  for (let b = 0, n = idx; b < 7; b++) { iv[b] = n % 256; n = Math.floor(n / 256); }
  iv[11] = last ? 1 : 0;
  return iv;
}
// Un lot de blocs (numéros first, first + 1, … sur total) à travers les couches, dans l'ordre.
async function encBatch(layers, pieces, first, total, ad) {
  const S = self.sodium, push = S.crypto_secretstream_xchacha20poly1305_push, subtle = self.crypto.subtle;
  const TAG_MSG = S.crypto_secretstream_xchacha20poly1305_TAG_MESSAGE, TAG_FIN = S.crypto_secretstream_xchacha20poly1305_TAG_FINAL;
  const isLast = (j) => first + j + 1 === total;
  for (const l of layers) {
    if (l.aes) pieces = await Promise.all(pieces.map((d, j) => subtle.encrypt({ name: "AES-GCM", iv: gcmIv(first + j, isLast(j)), additionalData: ad }, l.aes, d).then((r) => new Uint8Array(r))));
    else pieces = pieces.map((d, j) => push(l.state, d, ad, isLast(j) ? TAG_FIN : TAG_MSG));
  }
  return pieces;
}
// Même chose à rebours (dernière couche d'abord).
async function decBatch(layers, pieces, first, total, ad) {
  const S = self.sodium, pull = S.crypto_secretstream_xchacha20poly1305_pull, subtle = self.crypto && self.crypto.subtle;
  const TAG_FIN = S.crypto_secretstream_xchacha20poly1305_TAG_FINAL;
  const isLast = (j) => first + j + 1 === total;
  for (let li = layers.length - 1; li >= 0; li--) {
    const l = layers[li];
    if (l.aes) {
      const raw = pieces;
      pieces = await Promise.all(pieces.map((d, j) => subtle.decrypt({ name: "AES-GCM", iv: gcmIv(first + j, isLast(j)), additionalData: ad }, l.aes, d).then((r) => new Uint8Array(r), () => null)));
      const bad = pieces.indexOf(null);
      if (bad >= 0) {
        // Authentique avec l'autre drapeau « dernier bloc » : le contenu a été coupé ou rallongé, pas un mauvais secret.
        const flip = await subtle.decrypt({ name: "AES-GCM", iv: gcmIv(first + bad, !isLast(bad)), additionalData: ad }, l.aes, raw[bad]).then(() => true, () => false);
        throw flip ? coreErr("trunc") : coreErr("auth", first + bad + 1);
      }
    } else {
      pieces = pieces.map((d, j) => {
        let r = false;
        try { r = pull(l.state, d, ad); } catch (e) { r = false; }
        if (!r) throw coreErr("auth", first + j + 1);
        if ((r.tag === TAG_FIN) !== isLast(j)) throw coreErr("trunc");
        return r.message;
      });
    }
  }
  return pieces;
}

// Lot ⇄ un seul ArrayBuffer transférable entre la page et les workers.
function packPieces(pieces) {
  let n = 0; for (const d of pieces) n += d.length;
  const buf = new Uint8Array(n), lens = [];
  let o = 0;
  for (const d of pieces) { buf.set(d, o); o += d.length; lens.push(d.length); }
  return { buf: buf.buffer, lens };
}
function unpackPieces(buf, lens) {
  const u = new Uint8Array(buf), out = [];
  let o = 0;
  for (const n of lens) { out.push(u.subarray(o, o + n)); o += n; }
  return out;
}
