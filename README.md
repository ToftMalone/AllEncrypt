# AllEncrypt

Chiffrement de fichiers et de messages **100 % dans le navigateur** — rien n'est envoyé à un serveur.

- **Fichier** : un `.enc` est déchiffré, tout autre fichier est chiffré (traitement par blocs de 64 Kio).
- **Plusieurs fichiers** : sélectionne ou glisse-en plusieurs ; une seule clé pour tous (une seule dérivation),
  et le résultat est téléchargé dans un `.zip` (sans compression, ZIP64 au‑delà de 4 Gio).
- **Message** : le résultat chiffré est un texte copiable `AE1:<base64url>`, reconnu automatiquement.
- **Passes** : 1 à 64 couches, chacune avec sa propre clé, en **cascade** XChaCha20‑Poly1305 (libsodium
  `secretstream`) / AES‑256‑GCM (WebCrypto) : si l'un des deux algorithmes était cassé, l'autre protège encore.
  Un niveau est affiché (⚡ Éclair → 🏔️ Bunker nucléaire militaire) avec le gain réel. Une seule passe est déjà incassable.
- **Mot de passe** : Argon2id (64 Mio, 3 itérations), un sel distinct par passe, **clés en chaîne** : chaque clé
  dépend de la précédente, donc chaque essai d'un attaquant coûte *n* Argon2id d'affilée (×64 ≈ +6 bits à 64 passes).
  La force estimée est affichée en bits, avec un emoji et un verdict.
- **Fichier‑clé** (facultatif) : un second secret, en plus du mot de passe ou de la passkey. Importe n'importe quel
  fichier gardé secret (au moins 32 octets, jamais publié en ligne), ou génère un fichier `.aekey` (256 bits aléatoires).
  Il faudra les deux pour déchiffrer : un mot de passe volé ou deviné ne suffit plus. Sans le fichier‑clé intact,
  le contenu est irrécupérable : garde‑le en lieu sûr, avec une copie.
- **Mise à niveau des fichiers** (`#upgrade`) : transforme des fichiers v1 en v2, avec le même secret et le même
  nombre de passes. Les fichiers v1 restent de toute façon déchiffrables.
- **Uniquement de la cryptographie symétrique 256 bits** (XChaCha20‑Poly1305, AES‑256‑GCM, Argon2id, BLAKE2b) : pas de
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
  néerlandais, polonais, turc, russe, ukrainien, japonais, chinois, coréen), détectée automatiquement ;
  à défaut, l'anglais. Les traductions sont dans `i18n.js`.
- **Application installable (PWA)** : fonctionne hors ligne, bouton « Installer », et apparaît dans le menu
  « Partager » d'Android pour chiffrer/déchiffrer un fichier ou un texte reçu.
- **Calcul en arrière‑plan (Web Workers)** : Argon2id et les couches tournent hors de la page, l'interface reste
  fluide. Avec plusieurs passes, les couches se répartissent sur plusieurs cœurs (chaîne de montage : chaque worker
  traite une tranche de couches) ; les anciens fichiers v1 dérivent leurs clés en parallèle. Le cœur crypto commun
  est dans `core.js`, les workers dans `worker.js` ; sans workers, tout se fait dans la page, à l'identique.
- Thème clair/sombre automatique, animations fluides (respecte « réduire les animations »).
- **Aucune ressource externe** : polices Roboto Flex et Roboto Mono hébergées dans `fonts/` (licence SIL OFL 1.1),
  la page n'ouvre aucune connexion vers un autre site.

## Sécurité

- En‑têtes stricts : seuls les paramètres réellement écrits par AllEncrypt sont acceptés (Argon2id 3 itérations / 64 Mio,
  blocs de 64 Kio), un fichier piégé ne peut pas imposer un calcul ou une lecture démesurés.
- Anti‑clickjacking : dans un cadre (`iframe`), l'application ne s'affiche pas (GitHub Pages ne permet pas d'envoyer
  `frame-ancestors`).
- Le partage Android n'accepte que les envois du système ou de l'application (`Sec-Fetch-Site`).
- Noms de fichiers nettoyés dans les `.zip` et les téléchargements (chemins, caractères de contrôle, inversion de sens).
- Les secrets de passkey et les textes déchiffrés sont effacés dès qu'ils ne servent plus.
- Les passkeys sont liées au domaine `toftmalone.github.io`, partagé par toutes les pages GitHub Pages de ce compte :
  n'y publie pas d'autre site, ou utilise un domaine dédié (attention : changer de domaine rend les fichiers
  chiffrés par passkey indéchiffrables sur la nouvelle adresse).

## Hébergement sur GitHub Pages

Settings → Pages → *Deploy from a branch* → choisir la branche et le dossier `/ (root)`.
Le site est statique : `index.html`, `core.js`, `worker.js`, `i18n.js`, `sw.js`, `manifest.webmanifest`, `icons/`, `fonts/` + `vendor/` (libsodium 0.8.4, licence ISC dans `vendor/LICENSE-libsodium.txt`).

## Format AE1

| Octets | Contenu |
|---|---|
| 0–2 | `AE1` |
| 3 | version : 2 (actuelle) ou 1 (toujours déchiffrée) |
| 4 | mode : 1 = mot de passe, 3 = passkey (PRF), 5 = passkey (secret `user.id`) ; 2 et 4 = clé publique (retirés) ; bit `0x10` = fichier‑clé (v2) |
| 5 | nombre de passes (1–64) |
| 6–9 | taille de bloc (u32 LE, 65536) |
| mode 1 | opslimit (u32), memlimit en Kio (u32), puis 16 o de sel par passe |
| mode 3 | sel PRF (32 o), longueur de l'identifiant de passkey (u16), identifiant, puis 16 o de sel par passe |
| mode 5 | comme le mode 3 ; les 32 premiers octets sont un sel de fichier |
| puis | 24 o par passe : en‑tête `secretstream` (couche XChaCha20) ou graine AES (couche AES‑256‑GCM, v2) |

Mode 3 : clé de la passe *i* = BLAKE2b‑256(clé = sortie PRF de la passkey, `AllEncrypt-AE1-passkey-v1` ‖ sel*ᵢ*).

Mode 5 : clé de la passe *i* = BLAKE2b‑256(clé = `userHandle` de la passkey, `AllEncrypt-AE1-passkey-uh-v1` ‖ sel de fichier ‖ sel*ᵢ*).

Corps : chaque bloc traverse les couches 1 → n (+17 o par couche), données associées = BLAKE2b‑256 de l'en‑tête,
`TAG_FINAL` sur le dernier bloc (détection de troncature).

### Version 2

- Mot de passe : *c*₁ = Argon2id(mdp, sel₁), *c*ᵢ = Argon2id(mdp ‖ *c*ᵢ₋₁, selᵢ) ; passkey : matière de la couche *i*
  calculée comme en version 1.
- Clé de la couche *i* = BLAKE2b‑256(clé = *c*ᵢ, `AllEncrypt-AE2-layer` ‖ octet (*i* − 1) ‖ octet algoᵢ), avec algo = 0
  (XChaCha20) ou 1 (AES) : l'octet d'indice compte les couches à partir de 0.
- 1re, 3e, 5e… couche : XChaCha20‑Poly1305 `secretstream` ; 2e, 4e… couche : AES‑256‑GCM avec
  sous‑clé = BLAKE2b‑256(clé = clé de couche, graine de 24 o), nonce = n° de bloc (7 o LE) ‖ 0⁴ ‖ drapeau « dernier bloc »,
  +16 o par bloc. Mêmes données associées.
- Fichier‑clé (bit `0x10` de l'octet de mode, authentifié avec l'en‑tête) : empreinte *f* du fichier‑clé, puis
  clé de couche finale = BLAKE2b‑256(clé = clé de couche, `AllEncrypt-AE2-keyfile` ‖ *f*).
  - Fichier `.aekey` généré (≤ 4 Kio, contient `AEK1:` + 43 caractères base64url) : *f* = BLAKE2b‑256(clé =
    `AllEncrypt-keyfile-AEK1`, les 32 octets décodés). Seule cette ligne compte : le reste du fichier peut changer.
  - Tout autre fichier (≥ 32 octets) : *f* = BLAKE2b‑256(clé = `AllEncrypt-keyfile-raw-v1`, contenu exact).
