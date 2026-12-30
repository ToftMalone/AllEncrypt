'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const TEXTES = require('../js/langues.js');

const lire = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const { fr, ...autres } = TEXTES;

test('chaque texte de la page et du script existe dans toutes les langues', () => {
  const html = [...lire('index.html').matchAll(/data-t(?:-aria|-exemple)?="(\w+)"/g)].map(m => m[1]);
  const attendues = [...new Set([...html, ...Object.keys(fr), 'titrePage', 'description'])].sort();
  for (const [langue, textes] of Object.entries(autres)) {
    assert.deepEqual(Object.keys(textes).sort(), attendues, langue);
    assert.deepEqual(Object.keys(textes.erreurs), Object.keys(fr.erreurs), langue);
  }
  for (const [, cle] of lire('js/app.js').matchAll(/\bt\('(\w+)'/g)) assert.ok(cle in fr, cle);
});

test('les traductions gardent leurs variables', () => {
  const variables = v => typeof v === 'string' ? (v.match(/\{\w+\}/g) || []).sort().join() : typeof v === 'object' && v.other ? variables(v.other) : '';
  for (const [langue, textes] of Object.entries(autres)) for (const cle in fr) assert.equal(variables(textes[cle]), variables(fr[cle]), `${langue}.${cle}`);
});
