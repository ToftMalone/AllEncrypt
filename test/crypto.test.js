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
const { isEncrypted, encrypt, decrypt } = require('../js/crypto.js');

const MIB = 1024 * 1024, PREFIX = 51, OVERHEAD = 17;
const PW = 'cobalt-lune-galet-fjord-volt';
const random = n => { const b = Buffer.alloc(n); for (let i = 0; i < n; i += 65536) crypto.getRandomValues(b.subarray(i, Math.min(n, i + 65536))); return b; };
const bytes = async blob => Buffer.from(await blob.arrayBuffer());
const rejects = (promise, code) => assert.rejects(promise, e => e.code === code || assert.fail(`${e.code || e} au lieu de ${code}`));
test.before(() => sodium.ready);

for (const size of [0, 1, MIB - 1, MIB, MIB + 1, 40 * MIB + 7]) {
  test(`aller-retour de ${size} octets`, async () => {
    const source = random(size);
    const enc = await encrypt(sodium, new Blob([source]), PW);
    assert.equal(enc.size, PREFIX + OVERHEAD + size + OVERHEAD * Math.max(1, Math.ceil(size / MIB)));
    assert.equal(await isEncrypted(enc), true);
    assert.ok(source.equals(await bytes(await decrypt(sodium, enc, PW))));
  });
}

test('détection', async () => {
  assert.equal(await isEncrypted(new Blob([])), false);
  assert.equal(await isEncrypted(new Blob(['ALLENC'])), false);
  assert.equal(await isEncrypted(new Blob(['du texte ordinaire'])), false);
});

test('mauvais mot de passe', async () => {
  const enc = await encrypt(sodium, new Blob(['secret']), PW);
  await rejects(decrypt(sodium, enc, 'cobalt-lune-galet'), 'motdepasse');
});

test('un mot de passe accentué marche quelle que soit sa forme Unicode', async () => {
  const enc = await encrypt(sodium, new Blob(['secret']), 'été'.normalize('NFC'));
  assert.equal((await bytes(await decrypt(sodium, enc, 'été'.normalize('NFD')))).toString(), 'secret');
});

test('deux chiffrements du même fichier sont différents', async () => {
  const [a, b] = [await encrypt(sodium, new Blob(['x']), PW), await encrypt(sodium, new Blob(['x']), PW)];
  assert.ok(!(await bytes(a)).equals(await bytes(b)));
});

test('toute altération est détectée', async () => {
  const good = await bytes(await encrypt(sodium, new Blob([random(3 * MIB + 5)]), PW));
  const data = PREFIX + OVERHEAD, step = MIB + OVERHEAD;
  const flip = i => { const c = Buffer.from(good); c[i] ^= 1; return new Blob([c]); };
  const cut = n => new Blob([good.subarray(0, n)]);

  await rejects(decrypt(sodium, flip(20), PW), 'motdepasse'); // sel : indiscernable d'une mauvaise clé
  await rejects(decrypt(sodium, flip(10), PW), 'version');
  await rejects(decrypt(sodium, flip(data + 100), PW), 'altere');
  await rejects(decrypt(sodium, flip(good.length - 1), PW), 'altere');
  await rejects(decrypt(sodium, cut(12), PW), 'altere');
  await rejects(decrypt(sodium, cut(data), PW), 'altere');
  await rejects(decrypt(sodium, cut(data + step), PW), 'altere'); // coupé pile entre deux morceaux
  await rejects(decrypt(sodium, cut(good.length - 3), PW), 'altere');
  await rejects(decrypt(sodium, new Blob([good, 'x']), PW), 'altere');
  const swapped = Buffer.concat([good.subarray(0, data), good.subarray(data + step, data + 2 * step), good.subarray(data, data + step), good.subarray(data + 2 * step)]);
  await rejects(decrypt(sodium, new Blob([swapped]), PW), 'altere');
});
