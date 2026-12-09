# AllEncrypt

Chiffrement de fichiers et de messages **100 % dans le navigateur** — rien n'est envoyé à un serveur.

- **Fichier** : un `.enc` est déchiffré, tout autre fichier est chiffré (traitement par blocs de 64 Kio).
- **Message** : le résultat chiffré est un texte copiable `AE1:<base64url>`, reconnu automatiquement.
- **Passes** : 1 à 64 couches XChaCha20‑Poly1305 (libsodium `secretstream`), chacune avec sa propre clé.
- **Mot de passe** : Argon2id (64 Mio, 3 itérations), un sel distinct par passe.
- **Clé publique** : échange X25519 avec une clé éphémère par passe (`AEPK:…` / `AESK:…`).
- Thème clair/sombre automatique (Material You).

## Hébergement sur GitHub Pages

Settings → Pages → *Deploy from a branch* → choisir la branche et le dossier `/ (root)`.
Le site est statique : `index.html` + `vendor/` (libsodium 0.8.4, licence ISC dans `vendor/LICENSE-libsodium.txt`).

## Format AE1

| Octets | Contenu |
|---|---|
| 0–2 | `AE1` |
| 3 | version (1) |
| 4 | mode : 1 = mot de passe, 2 = clé publique |
| 5 | nombre de passes (1–64) |
| 6–9 | taille de bloc (u32 LE, 65536) |
| mode 1 | opslimit (u32), memlimit en Kio (u32), puis 16 o de sel par passe |
| mode 2 | 32 o de clé publique éphémère par passe |
| puis | 24 o d'en‑tête `secretstream` par passe |

Corps : chaque bloc traverse les couches 1 → n (+17 o par couche), données associées = BLAKE2b‑256 de l'en‑tête,
`TAG_FINAL` sur le dernier bloc (détection de troncature).
