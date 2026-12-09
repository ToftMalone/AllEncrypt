# AllEncrypt

Chiffrement de fichiers et de messages **100 % dans le navigateur** — rien n'est envoyé à un serveur.

- **Fichier** : un `.enc` est déchiffré, tout autre fichier est chiffré (traitement par blocs de 64 Kio).
- **Message** : le résultat chiffré est un texte copiable `AE1:<base64url>`, reconnu automatiquement.
- **Passes** : 1 à 64 couches XChaCha20‑Poly1305 (libsodium `secretstream`), chacune avec sa propre clé.
- **Mot de passe** : Argon2id (64 Mio, 3 itérations), un sel distinct par passe.
- **Clé publique post‑quantique** : X‑Wing (ML‑KEM‑768 + X25519), une encapsulation par passe (`AEPQ:…` / `AESQ:…`).
  Les anciens fichiers chiffrés avec une clé X25519 seule (`AESK:…`) restent déchiffrables.
- **Passkey** : extension WebAuthn PRF. Crée une passkey ou utilise une passkey AllEncrypt existante ;
  la même passkey est demandée pour déchiffrer. Une passkey est liée au domaine : garde le site à la même adresse.
  Compatible : Gestionnaire de mots de passe Google (Chrome Android/ordinateur), iCloud (iOS/macOS 18+),
  1Password, clés de sécurité FIDO2 « hmac-secret ». Bitwarden ne fournit pas encore PRF aux sites tiers.
- **Application installable (PWA)** : fonctionne hors ligne, bouton « Installer », et apparaît dans le menu
  « Partager » d'Android pour chiffrer/déchiffrer un fichier ou un texte reçu.
- Thème clair/sombre automatique, animations fluides (respecte « réduire les animations »).

## Hébergement sur GitHub Pages

Settings → Pages → *Deploy from a branch* → choisir la branche et le dossier `/ (root)`.
Le site est statique : `index.html`, `sw.js`, `manifest.webmanifest`, `icons/` + `vendor/` (libsodium 0.8.4, licence ISC dans `vendor/LICENSE-libsodium.txt`).

## Format AE1

| Octets | Contenu |
|---|---|
| 0–2 | `AE1` |
| 3 | version (1) |
| 4 | mode : 1 = mot de passe, 2 = clé publique X25519 (ancien), 3 = passkey, 4 = clé publique X‑Wing |
| 5 | nombre de passes (1–64) |
| 6–9 | taille de bloc (u32 LE, 65536) |
| mode 1 | opslimit (u32), memlimit en Kio (u32), puis 16 o de sel par passe |
| mode 2 | 32 o de clé publique éphémère par passe |
| mode 3 | sel PRF (32 o), longueur de l'identifiant de passkey (u16), identifiant, puis 16 o de sel par passe |
| mode 4 | 1120 o de chiffré X‑Wing par passe |
| puis | 24 o d'en‑tête `secretstream` par passe |

Mode 4 : clé de la passe *i* = BLAKE2b‑256(clé = `AllEncrypt-AE1-XWing-v1`, ss*ᵢ* ‖ ct*ᵢ* ‖ BLAKE2b‑256(pk)).

Mode 3 : clé de la passe *i* = BLAKE2b‑256(clé = sortie PRF de la passkey, `AllEncrypt-AE1-passkey-v1` ‖ sel*ᵢ*).

Corps : chaque bloc traverse les couches 1 → n (+17 o par couche), données associées = BLAKE2b‑256 de l'en‑tête,
`TAG_FINAL` sur le dernier bloc (détection de troncature).
