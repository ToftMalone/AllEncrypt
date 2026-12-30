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

La balise CSP interdit à la page tout accès au réseau, mais elle ne s'applique pas à `js/worker.js`, qui
manipule le fichier et le mot de passe. Si ton hébergeur permet de régler les en-têtes, ajoute celui-ci sur ce fichier :

```
Content-Security-Policy: default-src 'none'; script-src 'self' 'wasm-unsafe-eval'
```

## Tests

```bash
node --test
```

## Organisation

| Fichier | Rôle |
| --- | --- |
| `index.html`, `js/app.js` | l'outil et ses écrans |
| `js/crypto.js` | le chiffrement et la description du format `.enc` |
| `js/zip.js` | réunit plusieurs fichiers dans un `.zip` avant le chiffrement (les dossiers vides ne sont pas gardés) |
| `js/worker.js` | exécute `crypto.js` hors de la page |
| `js/mots.js` | les 2048 mots du générateur |
| `manifest.webmanifest`, `sw.js`, `icons/` | l'installation et l'usage hors ligne |
| `css/style.css`, `css/formes.css` | le style (teinte dans `--h`) et les formes |
| `vendor/libsodium` | libsodium.js 0.9.0 (licence ISC), non modifié |

## Chiffrement

- Clé : Argon2id, sel aléatoire de 16 octets. L'option Résistance règle le coût :
  3 passes sur 128 Mio (normale), puis 6, 12 ou 24 passes sur 256 Mio, soit 4, 8 ou 16 fois plus de travail.
- Fichier-clé (option) : son empreinte BLAKE2b est mélangée à la clé. Il faut alors les deux.
- Nom caché (option) : enregistré chiffré dans le fichier. L'indice, lui, est lisible par tous.
- Contenu : XChaCha20-Poly1305 en flux (`secretstream` de libsodium), par morceaux de 1 Mio.

Les fichiers créés avec la première version du format s'ouvrent toujours. Les fichiers `.enc` ne sont pas compatibles avec ceux de hat.sh.
