# AllEncrypt

Chiffrement de fichiers et de messages **100 % dans le navigateur** — rien n'est envoyé à un serveur.

- **Fichier** : un `.enc` est déchiffré, tout autre fichier est chiffré (traitement par blocs de 64 Kio).
- **Message** : le résultat chiffré est un texte copiable `AE1:<base64url>`, reconnu automatiquement.
- **Passes** : 1 à 64 couches XChaCha20‑Poly1305 (libsodium `secretstream`), chacune avec sa propre clé,
  avec un niveau affiché pour le fun (⚡ Éclair → 🏔️ Bunker nucléaire militaire). Une seule passe est déjà incassable.
- **Mot de passe** : Argon2id (64 Mio, 3 itérations), un sel distinct par passe. La force estimée est affichée
  en bits, avec un emoji et un verdict.
- **Uniquement de la cryptographie symétrique 256 bits** (XChaCha20‑Poly1305, Argon2id, BLAKE2b) : pas de
  courbe elliptique ni de RSA, donc non concerné par les attaques annoncées sur P‑256, et prêt pour le quantique.
  Le chiffrement par clé publique (modes 2 et 4) a été retiré : ces fichiers sont reconnus mais plus déchiffrés.
- **Passkey** : crée une passkey ou utilise une passkey AllEncrypt existante ; la même passkey est demandée
  pour déchiffrer. Une passkey est liée au domaine : garde le site à la même adresse.
  - Si le gestionnaire fournit l'extension **WebAuthn PRF** (Gestionnaire de mots de passe Google, iCloud,
    1Password, clés FIDO2 « hmac-secret »), le secret est calculé par la passkey (mode 3).
  - Sinon (**Bitwarden**, par exemple), AllEncrypt utilise un secret aléatoire de 256 bits enregistré comme
    identifiant utilisateur (`user.id`) de la passkey à sa création, et renvoyé par le gestionnaire après ta
    validation (mode 5). Ce secret est protégé par le coffre du gestionnaire.
  - Chaque passkey reçoit un nom unique, basé sur le nom du fichier (modifiable) : `rapport.pdf · AE-7K3QX9`,
    pour que le gestionnaire n'écrase jamais une passkey existante.
- **Langues** : l'interface suit la langue du système (français, anglais, espagnol, allemand, italien, portugais,
  néerlandais, polonais, turc, russe, ukrainien, japonais, chinois, coréen) ; un sélecteur en bas de page permet
  d'en changer. Les traductions sont dans `i18n.js`.
- **Application installable (PWA)** : fonctionne hors ligne, bouton « Installer », et apparaît dans le menu
  « Partager » d'Android pour chiffrer/déchiffrer un fichier ou un texte reçu.
- Thème clair/sombre automatique, animations fluides (respecte « réduire les animations »).

## Hébergement sur GitHub Pages

Settings → Pages → *Deploy from a branch* → choisir la branche et le dossier `/ (root)`.
Le site est statique : `index.html`, `i18n.js`, `sw.js`, `manifest.webmanifest`, `icons/` + `vendor/` (libsodium 0.8.4, licence ISC dans `vendor/LICENSE-libsodium.txt`).

## Format AE1

| Octets | Contenu |
|---|---|
| 0–2 | `AE1` |
| 3 | version (1) |
| 4 | mode : 1 = mot de passe, 3 = passkey (PRF), 5 = passkey (secret `user.id`) ; 2 et 4 = clé publique (retirés) |
| 5 | nombre de passes (1–64) |
| 6–9 | taille de bloc (u32 LE, 65536) |
| mode 1 | opslimit (u32), memlimit en Kio (u32), puis 16 o de sel par passe |
| mode 3 | sel PRF (32 o), longueur de l'identifiant de passkey (u16), identifiant, puis 16 o de sel par passe |
| mode 5 | comme le mode 3 ; les 32 premiers octets sont un sel de fichier |
| puis | 24 o d'en‑tête `secretstream` par passe |

Mode 3 : clé de la passe *i* = BLAKE2b‑256(clé = sortie PRF de la passkey, `AllEncrypt-AE1-passkey-v1` ‖ sel*ᵢ*).

Mode 5 : clé de la passe *i* = BLAKE2b‑256(clé = `userHandle` de la passkey, `AllEncrypt-AE1-passkey-uh-v1` ‖ sel de fichier ‖ sel*ᵢ*).

Corps : chaque bloc traverse les couches 1 → n (+17 o par couche), données associées = BLAKE2b‑256 de l'en‑tête,
`TAG_FINAL` sur le dernier bloc (détection de troncature).
