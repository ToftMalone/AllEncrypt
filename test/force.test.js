'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { estimer, tropFacile, MOYEN, FORT } = require('../js/force.js');

const SITE = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!#%+=?@';
const tirer = (n, signes = SITE) => Array.from(crypto.getRandomValues(new Uint32Array(n)), o => signes[o % signes.length]).join('');
const part = (essai, n = 3000) => Array.from({ length: n }, essai).filter(Boolean).length / n;

test('un mot de passe trivial est refusé', () => {
  for (const mot of ['', 'a', '12345678', 'azertyuiop', '1qaz2wsx', 'Password1!', 'P@ssw0rd', 'P@ssw0rd123!', 'Pa$$w0rd', 'M0tdep@sse', 'Marseille13!', 'Toulouse31',
    'Jean2005', 'Julie2010', 'Nicolas1985', '14071789', '14/07/1989', '1989-07-14', 'motdepasse2026', 'aaaaaaaaaaaaaaaaaaaaaaaa', '密码密码密码'])
    assert.ok(tropFacile(mot), mot);
});

test('un mot de passe correct est accepté, même court s\'il est tiré au hasard', () => {
  for (const mot of ['cobalt-lune-galet-fjord-volt', 'je mange des pommes tous les jours a midi', '我喜欢吃苹果和香蕉每天']) assert.ok(!tropFacile(mot), mot);
  for (const [n, site, simple] of [[8, .06, .12], [10, .025, .06], [12, .01, .025]]) { // ceux qui ressemblent à un mot
    assert.ok(part(() => tropFacile(tirer(n))) < site, `${n} signes`);
    assert.ok(part(() => tropFacile(tirer(n, 'abcdefghijklmnopqrstuvwxyz0123456789'))) < simple, `${n} minuscules et chiffres`);
  }
});

test('une phrase connue reste faible, même déguisée', () => {
  for (const mot of ['The quick brown fox jumps over the lazy dog 1', 'thequickbrownfoxjumpsoverthelazydog!', 'Liberté, Égalité, Fraternité ! Vive la République 1789',
    'LIBERTE-EGALITE-FRATERNITE', 'Быть или не быть, вот в чём вопрос', 'To be or not to be, that is the question.'])
    assert.ok(estimer(mot) < MOYEN, `${mot} : ${estimer(mot)}`);
});

test('des mots tapés à la main ne sont jamais « Fort »', () => {
  const long = 'je mange des pommes tous les jours a midi et le soir aussi avec mes voisins du dessous, 12 fois par an !';
  for (const mot of [long, long.replaceAll(' ', ''), long.toUpperCase(), '床前明月光，疑是地上霜。举头望明月，低头思故乡。白日依山尽，黄河入海流。欲穷千里目，更上一层楼。',
    '吾輩は猫である。名前はまだ無い。どこで生れたかとんと見当がつかぬ。何でも薄暗いじめじめした所でニャーニャー泣いていた事だけは記憶している。'])
    assert.ok(estimer(mot) < FORT, `${mot} : ${estimer(mot)}`);
});

test('un long mot de passe aléatoire collé atteint « Fort »', () => {
  assert.ok(part(() => estimer(tirer(40)) >= FORT, 500) > .97);
});
