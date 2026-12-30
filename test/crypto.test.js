'use strict';
// Lancer avec : node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

// Le fichier libsodium-wrappers.js demande "libsodium-sumo" par son nom npm.
const vendor = path.join(__dirname, '../vendor/libsodium');
const resolve = Module._resolveFilename;
Module._resolveFilename = function (name, ...rest) {
  return name === 'libsodium-sumo' ? path.join(vendor, 'libsodium-sumo.js') : resolve.call(this, name, ...rest);
};
const sodium = require(path.join(vendor, 'libsodium-wrappers.js'));
const { NIVEAUX, inspect, encrypt, decrypt } = require('../js/crypto.js');
const Zip = require('../js/zip.js');

const MIB = 1024 * 1024, OVERHEAD = 17;
const DATA = 19 + 40 + 256 + OVERHEAD; // début du contenu, sans indice et avec un nom court
const PW = 'cobalt-lune-galet-fjord-volt', motDePasse = PW;
const random = n => { const b = Buffer.alloc(n); for (let i = 0; i < n; i += 65536) crypto.getRandomValues(b.subarray(i, Math.min(n, i + 65536))); return b; };
const bytes = async blob => Buffer.from(await blob.arrayBuffer());
const chiffrer = async (contenu, options) => (await encrypt(sodium, new Blob([contenu]), { motDePasse, ...options })).blob;
const dechiffrer = (blob, options) => decrypt(sodium, blob, { motDePasse, ...options });
const rejects = (promise, code) => assert.rejects(promise, e => e.code === code || assert.fail(`${e.code || e} au lieu de ${code}`));
test.before(() => sodium.ready);

for (const size of [0, 1, MIB - 1, MIB, MIB + 1, 40 * MIB + 7]) {
  test(`aller-retour de ${size} octets`, async () => {
    const source = random(size);
    const enc = await chiffrer(source);
    assert.equal(enc.size, DATA + size + OVERHEAD * Math.max(1, Math.ceil(size / MIB)));
    assert.equal((await inspect(enc)).chiffre, true);
    assert.ok(source.equals(await bytes((await dechiffrer(enc)).blob)));
  });
}

test('un fichier de la version 1 s\'ouvre toujours', async () => {
  const v1 = new Blob([Buffer.from('QUxMRU5DUllQVAG/b7QIsb5tUZNveKv1AFY5rKrNzCSrEfLJUg4UQ45SNpc5mgI7A6wFgssSMoSDgQGoVZT3tR/8n2lSTI7k0PGQPE2mJzVtwWF4Q+Bg2+vNjgNQ3WnLFdUy80DAMw/qZZyl', 'base64')]);
  assert.equal((await inspect(v1)).chiffre, true);
  const { blob, nom } = await dechiffrer(v1);
  assert.equal((await bytes(blob)).toString(), 'fichier de la version 1');
  assert.equal(nom, '');
  await rejects(dechiffrer(v1, { motDePasse: 'autre' }), 'motdepasse');
});

test('détection', async () => {
  for (const texte of ['', 'ALLENC', 'du texte ordinaire']) assert.equal((await inspect(new Blob([texte]))).chiffre, false);
});

test('mauvais mot de passe', async () => {
  await rejects(dechiffrer(await chiffrer('secret'), { motDePasse: 'cobalt-lune-galet' }), 'motdepasse');
});

test('un mot de passe accentué marche quelle que soit sa forme Unicode', async () => {
  const enc = await chiffrer('secret', { motDePasse: 'été'.normalize('NFC') });
  assert.equal((await bytes((await dechiffrer(enc, { motDePasse: 'été'.normalize('NFD') })).blob)).toString(), 'secret');
});

test('deux chiffrements du même fichier sont différents', async () => {
  assert.ok(!(await bytes(await chiffrer('x'))).equals(await bytes(await chiffrer('x'))));
});

test('nom caché : absent du fichier, longueur masquée, rendu au déchiffrement', async () => {
  const nom = 'licenciement-dupont é.pdf';
  const [avec, sans] = [await chiffrer('x', { nom }), await chiffrer('x')];
  assert.equal(avec.size, sans.size);
  assert.ok(!(await bytes(avec)).includes('dupont'));
  assert.equal((await dechiffrer(avec)).nom, nom);
  const long = 'é'.repeat(300);
  assert.equal((await dechiffrer(await chiffrer('x', { nom: long }))).nom, long);
});

test('indice : lisible sans mot de passe, impossible à modifier', async () => {
  const enc = await chiffrer('x', { indice: 'le chat d\'été 🐈' });
  assert.equal((await inspect(enc)).indice, 'le chat d\'été 🐈');
  assert.equal((await bytes((await dechiffrer(enc)).blob)).toString(), 'x');
  const faux = await bytes(enc);
  faux[19] ^= 1;
  await rejects(dechiffrer(new Blob([faux])), 'motdepasse');
});

test('fichier-clé : il faut les deux', async () => {
  const fichierCle = new Blob([random(5 * MIB)]);
  const enc = await chiffrer('x', { fichierCle });
  assert.equal((await inspect(enc)).fichierCle, true);
  assert.equal((await bytes((await dechiffrer(enc, { fichierCle })).blob)).toString(), 'x');
  await rejects(dechiffrer(enc), 'cle');
  await rejects(dechiffrer(enc, { fichierCle: new Blob(['autre']) }), 'motdepasse');
  await rejects(dechiffrer(enc, { fichierCle, motDePasse: 'autre' }), 'motdepasse');
  await rejects(chiffrer('x', { fichierCle: new Blob([]) }), 'cle');
  // Retirer l'option de l'en-tête ne dispense pas du fichier-clé.
  const force = await bytes(enc);
  force[12] = 0;
  await rejects(dechiffrer(new Blob([force])), 'motdepasse');
});

for (const niveau of NIVEAUX.keys()) {
  test(`résistance ${niveau}`, async () => {
    const enc = await chiffrer('x', { niveau });
    assert.equal((await inspect(enc)).niveau, niveau);
    assert.equal((await bytes((await dechiffrer(enc)).blob)).toString(), 'x');
  });
}

test('toute altération est détectée', async () => {
  const good = await bytes(await chiffrer(random(3 * MIB + 5)));
  const step = MIB + OVERHEAD;
  const flip = (i, masque = 1) => { const c = Buffer.from(good); c[i] ^= masque; return new Blob([c]); };
  const cut = n => new Blob([good.subarray(0, n)]);

  await rejects(dechiffrer(flip(30)), 'motdepasse'); // sel : indiscernable d'une mauvaise clé
  await rejects(dechiffrer(flip(11)), 'motdepasse'); // résistance
  await rejects(dechiffrer(flip(11, 128)), 'altere');
  await rejects(dechiffrer(flip(18, 128)), 'altere'); // longueur privée démesurée
  await rejects(dechiffrer(flip(10, 128)), 'version');
  await rejects(dechiffrer(flip(DATA + 100)), 'altere');
  await rejects(dechiffrer(flip(good.length - 1)), 'altere');
  for (const n of [10, 11, 12, 18, 19, 40, DATA, DATA + step, good.length - 3]) await rejects(dechiffrer(cut(n)), 'altere');
  await rejects(dechiffrer(new Blob([good, 'x'])), 'altere');
  const swapped = Buffer.concat([good.subarray(0, DATA), good.subarray(DATA + step, DATA + 2 * step), good.subarray(DATA, DATA + step), good.subarray(DATA + 2 * step)]);
  await rejects(dechiffrer(new Blob([swapped])), 'altere');
});

test('zip : structure et sommes de contrôle', async () => {
  const lire = async (b, d, f) => new Uint8Array(await b.slice(d, f).arrayBuffer());
  const zip = await bytes(await Zip.creer([
    { chemin: 'a/é.txt', fichier: new Blob(['123456789']) }, { chemin: 'vide', fichier: new Blob([]) }
  ], lire));
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  assert.equal(zip.readUInt32LE(14), 0xCBF43926); // CRC-32 de référence de « 123456789 »
  assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50);
  assert.equal(zip.readUInt16LE(zip.length - 12), 2);
});
