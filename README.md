# AllEncrypt

Chiffre et déchiffre n'importe quel fichier avec un mot de passe, directement dans le navigateur. Rien n'est envoyé.

## Lancer le site

C'est un site statique, sans compilation : ouvre `index.html`, ou sers le dossier.

```bash
python3 -m http.server
```

Pour la mise en ligne, copie le dossier chez n'importe quel hébergeur statique, **en https**.
Ouvert en double-cliquant sur `index.html`, le site marche aussi, mais la page se fige pendant le calcul de la clé.

## Tests

```bash
node --test
```

## Organisation

| Fichier | Rôle |
| --- | --- |
| `index.html`, `js/app.js` | l'outil et ses écrans |
| `comment-ca-marche.html` | la page d'explication |
| `js/crypto.js` | le chiffrement et la description du format `.enc` |
| `js/worker.js` | exécute `crypto.js` hors de la page |
| `js/mots.js` | les 2048 mots du générateur |
| `css/style.css`, `css/formes.css` | le style (teinte dans `--h`) et les formes |
| `vendor/libsodium` | libsodium.js 0.9.0 (licence ISC), non modifié |

## Chiffrement

- Clé : Argon2id, 3 passes, 128 Mio de mémoire, sel aléatoire de 16 octets.
- Contenu : XChaCha20-Poly1305 en flux (`secretstream` de libsodium), par morceaux de 1 Mio.

Les fichiers `.enc` ne sont pas compatibles avec ceux de hat.sh.
