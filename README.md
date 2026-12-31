# AllEncrypt

Chiffre et déchiffre n'importe quel fichier avec un mot de passe, directement dans le navigateur. Rien n'est envoyé.

## Lancer le site

C'est un site statique, sans compilation : ouvre `index.html`, ou sers le dossier.

```bash
python3 -m http.server
```

Ouvert en double-cliquant sur `index.html`, le site marche aussi, mais la page se fige pendant le calcul de la clé.

## Mise en ligne

Copie le dossier chez n'importe quel hébergeur statique, **en https** (nécessaire aussi pour installer le site depuis Chrome).
Si tu ajoutes ou renommes un fichier, mets à jour la liste dans `sw.js`.

La balise CSP interdit tout accès au réseau à la page et au worker, qui manipule le fichier et le mot de passe : créé depuis
une adresse `blob:`, il hérite de cette balise. Elle ne s'applique pas à `sw.js`, qui ne voit jamais le mot de passe mais
transmet les gros résultats. Le site refuse aussi de s'afficher dans le cadre d'un autre site, par un contrôle dans `js/app.js`.

Si ton hébergeur permet de régler les en-têtes (GitHub Pages ne le permet pas), ajoute en plus :

```
sur toutes les pages : Content-Security-Policy: frame-ancestors 'none'
sur sw.js :            Content-Security-Policy: default-src 'none'; connect-src 'self'
```

## Après chaque modification

```bash
node version.js
```

Sans ça, les navigateurs pourraient mélanger d'anciens et de nouveaux fichiers pendant quelques minutes. Les tests signalent un oubli.

## Langues

Le site suit la langue du navigateur, et passe en anglais si elle n'est pas traduite. Le français est écrit dans
`index.html` ; les autres langues sont dans `js/langues.js`. Les tests signalent un texte oublié.

## Taille des fichiers

Au-delà de 500 Mo, le résultat s'écrit directement sur le disque, et seul l'espace libre limite la taille :

- Chrome et Edge sur ordinateur demandent où enregistrer le fichier ;
- Firefox et Chrome sur Android le téléchargent au fur et à mesure, grâce au service worker (donc en https ou sur localhost) ;
- Safari l'écrit d'abord dans l'espace réservé au site : la limite est celle qu'il accorde aux sites. Cette copie, en clair
  après un déchiffrement, est effacée par « Un autre fichier » (au plus tôt une minute après le clic sur « Télécharger »)
  ou à la fermeture de la page. Si le navigateur est tué avant, elle l'est à une visite suivante, dix minutes plus tard au moins.

Ailleurs, par exemple en navigation privée dans Firefox, le navigateur garde le résultat en mémoire et refuse les très gros fichiers.

## Tests

```bash
node --test
```

## Organisation

| Fichier | Rôle |
| --- | --- |
| `index.html`, `js/app.js` | l'outil et ses écrans |
| `js/crypto.js` | le chiffrement et la description du format `.enc` |
| `js/force.js` | l'estimation de la force d'un mot de passe tapé à la main |
| `js/langues.js` | les traductions (français, anglais, allemand, italien, russe, chinois, japonais) |
| `js/sortie.js`, `sw.js` | l'écriture des gros résultats directement sur le disque |
| `js/zip.js` | réunit plusieurs fichiers dans un `.zip` avant le chiffrement |
| `js/worker.js` | exécute `crypto.js` hors de la page |
| `manifest.webmanifest`, `sw.js`, `icons/` | l'installation et l'usage hors ligne |
| `css/style.css`, `css/formes.css` | le style (teinte dans `--h`) et les formes |
| `vendor/libsodium` | libsodium.js 0.9.0 (licence ISC), non modifié |

## Chiffrement

- Générateur : 8 à 40 caractères tirés au hasard parmi 64, soit 6 bits chacun.
- Mot de passe tapé à la main : refusé s'il est trop facile à deviner, et jamais « Fort » s'il est fait de mots.
- Clé : Argon2id, 3 passes, 128 Mio de mémoire, sel aléatoire de 16 octets.
- Nom caché (option) : enregistré chiffré dans le fichier. L'indice, lui, est lisible par tous, et n'est vérifié qu'avec le bon mot de passe.
- Contenu : XChaCha20-Poly1305 en flux (`secretstream` de libsodium), par morceaux de 1 Mio.

Les fichiers créés avec la première version du format s'ouvrent toujours. Les fichiers `.enc` ne sont pas compatibles avec ceux de hat.sh.
