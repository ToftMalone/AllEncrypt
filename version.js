'use strict';
/*
 * À lancer après chaque modification du site : node version.js
 *
 * GitHub Pages laisse les navigateurs garder chaque fichier dix minutes. Sans numéro de version, une page neuve
 * pourrait donc tourner avec un ancien script. Ce programme calcule une empreinte du contenu et l'inscrit dans
 * index.html, js/app.js et sw.js : une nouvelle version utilise de nouvelles adresses (js/app.js?v=…).
 * Avec --verifier, il signale seulement un oubli (c'est ce que font les tests).
 */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const SUIVIS = ['index.html', 'sw.js', 'js/app.js', 'js/langues.js', 'js/sortie.js', 'js/crypto.js', 'js/force.js', 'js/zip.js', 'js/worker.js', 'css/style.css', 'css/formes.css'];
const poser = (texte, v) => texte
  .replace(/((?:href|src)="[^"?]*\?v=)[0-9a-z]*/g, `$1${v}`)
  .replace(/(data-version=")[0-9a-z]*/g, `$1${v}`)
  .replace(/(const VERSION_SITE = ')[0-9a-z]*/g, `$1${v}`);

const empreinte = crypto.createHash('sha256');
for (const f of SUIVIS) empreinte.update(f + '\0' + poser(lire(f), '') + '\0');
// 16 caractères, chiffres et lettres minuscules
const version = BigInt('0x' + empreinte.digest('hex')).toString(36).slice(-16);
const perimes = SUIVIS.filter(f => poser(lire(f), version) !== lire(f));

if (!process.argv.includes('--verifier')) {
  for (const f of perimes) fs.writeFileSync(path.join(__dirname, f), poser(lire(f), version));
  console.log(`Version ${version}` + (perimes.length ? ` inscrite dans ${perimes.join(', ')}` : ', déjà à jour'));
} else if (perimes.length) {
  console.error(`Lance « node version.js » : ${perimes.join(', ')} à mettre à jour`);
  process.exitCode = 1;
}
