'use strict';

const $ = id => document.getElementById(id);
const mdp = $('mdp');

const VIDE = {
  etape: 'accueil', fichiers: [], groupe: false, nom: '', taille: 0, chiffrer: true, info: null, cle: null, nomSortie: '', telecharge: false
};
let etat = { ...VIDE };
let tache = null; // calcul en cours, avec sa fonction annuler()
let url = null; // adresse blob: du résultat

const ERREURS = {
  motdepasse: ['Mot de passe incorrect.', 'Vérifie les majuscules et les tirets, puis réessaie.'],
  altere: ['Fichier modifié ou incomplet.', 'Le déchiffrement s\'est arrêté. Demande ou récupère une nouvelle copie.'],
  version: ['Version inconnue.', 'Ce fichier vient d\'une autre version d\'AllEncrypt, ou il est abîmé.'],
  lecture: ['Fichier illisible.', 'Il a peut-être été déplacé ou modifié. Annule, puis choisis-le à nouveau.'],
  memoire: ['Mémoire insuffisante.', 'Ferme quelques onglets, puis réessaie.'],
  cle: ['Fichier-clé inutilisable.', 'Choisis un fichier qui n\'est pas vide.'],
  cleAbsente: ['Il manque le fichier-clé.', 'Ce fichier a été chiffré avec un mot de passe et un fichier-clé. Choisis-le ci-dessous.'],
  deux: ['Mot de passe ou fichier-clé incorrect.', 'Vérifie les deux, puis réessaie.'],
  memeCle: ['Ce fichier ne peut pas être sa propre clé.', 'Choisis un autre fichier-clé.'],
  indice: ['L\'indice contient ton mot de passe.', 'Tout le monde pourrait le lire. Change l\'indice.'],
  taille: ['Fichier trop gros pour ce navigateur.', 'Libère de l\'espace disque, ou essaie hors navigation privée.'],
  inconnu: ['Quelque chose a échoué.', 'Recharge la page, puis réessaie.']
};

/* ---------- Affichage ---------- */

function aller(etape, changements = {}) {
  etat = { ...etat, ...changements, etape };
  document.body.dataset.etape = etape;
  for (const el of document.querySelectorAll('[data-pour]')) el.toggleAttribute('hidden', el.dataset.pour !== etape);
  survoler(false);
  erreurAccueil('');
}

function erreurAccueil(texte) {
  $('alerte-accueil').textContent = texte;
  $('alerte-accueil').hidden = !texte;
}

function erreurMdp(code) {
  const [titre, conseil] = ERREURS[code] || ['', ''];
  document.body.classList.toggle('erreur', !!code);
  mdp.setAttribute('aria-invalid', String(code === 'motdepasse' || code === 'deux'));
  $('alerte-mdp').hidden = !code;
  $('alerte-mdp').querySelector('strong').textContent = titre;
  $('alerte-mdp').querySelector('span').textContent = conseil;
}

function survoler(actif) {
  document.body.classList.toggle('survol', actif);
  $('titre-depot').textContent = actif ? 'Lâche tout ici' : 'Dépose tes fichiers';
}

function avancer(p) {
  const pct = Math.floor(p * 100);
  $('pct').textContent = pct + '%';
  $('pct').setAttribute('aria-valuenow', pct);
}

// Sans ce masquage, un vieux navigateur montrerait le mot de passe : on y revient au champ classique.
const MASQUE_CSS = CSS.supports('-webkit-text-security', 'disc');
let mdpVisible = false;

function montrerMdp(visible) {
  if (MASQUE_CSS) mdp.classList.toggle('masque', !visible);
  else mdp.type = visible ? 'text' : 'password';
  mdpVisible = visible;
  $('voir').setAttribute('aria-pressed', visible);
}

function taille(octets) {
  const unites = ['octets', 'Ko', 'Mo', 'Go', 'To'];
  let n = octets, i = 0;
  while (n >= 1023.95 && i < unites.length - 1) { n /= 1024; i++; }
  const unite = i === 0 && octets < 2 ? 'octet' : unites[i];
  return n.toLocaleString('fr-FR', { maximumFractionDigits: i && n < 100 ? 1 : 0 }) + ' ' + unite;
}

function nomDeSortie(nom, chiffrer) {
  if (chiffrer) return nom + '.enc';
  // Un second téléchargement donne « photo.jpg (1).enc », « photo.jpg 2.enc » ou « photo.jpg-1.enc »
  // selon le navigateur : le numéro passe avant l'extension.
  return nom.replace(/\.enc$/i, '').replace(/^(.+)(\.(?=[^. ()-]*[a-z])[^. ()-]+)( ?\(\d+\)|[ -]\d{1,2})$/i, '$1$3$2') || 'fichier';
}

/* ---------- Annonce temporaire ---------- */

const annonce = $('annonce');
if (annonce) {
  const titre = $('annonce-titre');
  titre.addEventListener('click', () => titre.setAttribute('aria-expanded', annonce.classList.toggle('ouverte')));
}

/* ---------- Fenêtre « Comment ça marche » ---------- */

const guide = $('guide');
$('ouvrir-guide').addEventListener('click', () => { guide.showModal(); guide.scrollTop = 0; });
guide.addEventListener('click', ev => {
  // Le contenu remplit la fenêtre : un clic reçu par <dialog> lui-même vient donc du fond.
  if (ev.target === guide || ev.target.closest('[data-fermer-guide]')) guide.close();
});

/* ---------- Choix du fichier ---------- */

const pluriel = (n, mot) => `${n.toLocaleString('fr-FR')} ${mot}${n > 1 ? 's' : ''}`;

let lecture = 0;
/** @param {{chemin: string, fichier: File}[]} fichiers  chemins relatifs, avec le dossier s'il y en a un */
async function charger(fichiers) {
  const numero = ++lecture;
  erreurAccueil('');
  if (!fichiers.length) return erreurAccueil('Il n\'y a aucun fichier là-dedans.');
  const groupe = fichiers.length > 1 || fichiers[0].chemin.includes('/');
  let infos;
  try {
    // Dans un groupe, seuls les .enc valent la peine d'être vérifiés.
    infos = await Promise.all((groupe ? fichiers.filter(f => /\.enc$/i.test(f.chemin)) : fichiers).map(f => AllEncrypt.inspect(f.fichier)));
  } catch {
    if (numero === lecture) erreurAccueil('Impossible de lire ces fichiers. Réessaie en les choisissant à nouveau.');
    return;
  }
  if (numero !== lecture || etat.etape !== 'accueil') return;

  const dejaChiffres = infos.filter(i => i.chiffre).length;
  if (groupe && dejaChiffres === fichiers.length) {
    return erreurAccueil('Ces fichiers sont déjà chiffrés. Pour les déchiffrer, ouvre-les un par un.');
  }
  const info = groupe ? null : infos[0], chiffrer = groupe || !info.chiffre;
  const racines = new Set(fichiers.map(f => f.chemin.split('/')[0]));
  const nom = !groupe ? fichiers[0].chemin : (racines.size === 1 ? [...racines][0] : 'fichiers') + '.zip';
  const octets = fichiers.reduce((n, f) => n + f.fichier.size, 0);
  const affiche = !groupe ? nom : racines.size === 1 ? [...racines][0] : pluriel(fichiers.length, 'fichier');

  for (const el of document.querySelectorAll('[data-nom]')) el.textContent = affiche;
  $('taille').textContent = (groupe && racines.size === 1 ? 'Dossier de ' + pluriel(fichiers.length, 'fichier') + ', ' : '') + taille(octets);
  $('detecte').textContent = chiffrer ? 'À chiffrer' : 'Déjà chiffré, à déchiffrer';
  const avis = dejaChiffres && groupe ? `${pluriel(dejaChiffres, 'fichier')} déjà chiffré${dejaChiffres > 1 ? 's' : ''} dans le lot : le mot de passe d'origine restera nécessaire.`
    : chiffrer && !groupe && /\.enc([ -]?\(?\d+\)?)?$/i.test(nom) ? 'Ce fichier .enc n\'est pas reconnu : il est abîmé ou vient d\'un autre outil. Tu peux seulement le chiffrer à nouveau.' : '';
  $('avis').textContent = avis;
  $('avis').hidden = !avis;
  $('lancer').textContent = chiffrer ? 'Chiffrer' : 'Déchiffrer';
  $('force').hidden = $('rappel').hidden = $('options').hidden = !chiffrer;
  $('indice-texte').textContent = info?.indice || '';
  $('indice-recu').hidden = !info?.indice;
  $('cle-requise').hidden = !info?.fichierCle;
  $(chiffrer ? 'cle-place-chiffrer' : 'cle-place-dechiffrer').append($('cle')); // un seul sélecteur, deux emplacements
  aller('mdp', { fichiers, groupe, nom, taille: octets, chiffrer, info });
  viserMdp();
}

/** Place le focus dans le formulaire. Sur écran tactile, on évite le champ : le clavier cacherait l'écran. */
function viserMdp() {
  if (matchMedia('(pointer: fine)').matches) { mdp.focus(); mdp.select(); }
  else $('titre-mdp').focus();
}

function recommencer() {
  tache?.annuler();
  tache = null;
  if (url) URL.revokeObjectURL(url);
  url = null;
  mdp.value = '';
  montrerMdp(false);
  mesurer();
  viderOptions();
  erreurMdp(null);
  $('copier').textContent = 'Copier le mot de passe';
  aller('accueil', VIDE);
  $('choisir').focus();
}

$('choisir').addEventListener('click', () => $('selecteur').click());
$('choisir-dossier').addEventListener('click', () => $('selecteur-dossier').click());
$('choisir-dossier').hidden = !('webkitdirectory' in $('selecteur-dossier'));
for (const id of ['selecteur', 'selecteur-dossier']) {
  $(id).addEventListener('change', ev => {
    const fichiers = [...ev.target.files].map(fichier => ({ chemin: fichier.webkitRelativePath || fichier.name, fichier }));
    if (fichiers.length) charger(sansDoublons(fichiers));
    ev.target.value = ''; // pour pouvoir rechoisir le même fichier
  });
}

/** Deux fichiers de même nom, venus de dossiers différents, s'écraseraient dans le .zip. */
function sansDoublons(fichiers) {
  const vus = new Set();
  return fichiers.map(({ chemin, fichier }) => {
    let libre = chemin;
    for (let n = 2; vus.has(libre.toLowerCase()); n++) libre = chemin.replace(/(\.[^./]+)?$/, ext => ` (${n})${ext}`);
    vus.add(libre.toLowerCase());
    return { chemin: libre, fichier };
  });
}

/** Parcourt ce qui a été déposé, dossiers compris. */
async function parcourir(entrees) {
  const fichiers = [];
  const visiter = async (entree, dossier) => {
    const chemin = dossier + entree.name;
    if (entree.isFile) fichiers.push({ chemin, fichier: await new Promise((ok, non) => entree.file(ok, non)) });
    else {
      const lecteur = entree.createReader();
      for (let lot; (lot = await new Promise((ok, non) => lecteur.readEntries(ok, non))).length;) { // par lots de 100
        for (const e of lot) await visiter(e, chemin + '/');
      }
    }
  };
  for (const e of entrees) await visiter(e, '');
  return fichiers;
}

for (const b of document.querySelectorAll('[data-recommencer]')) b.addEventListener('click', recommencer);

// Toute la page accepte le dépôt : un fichier lâché à côté de la forme ferait sinon quitter le site.
const aDesFichiers = ev => ev.dataTransfer?.types.includes('Files');
addEventListener('dragover', ev => {
  if (!aDesFichiers(ev)) return;
  ev.preventDefault();
  const libre = etat.etape === 'accueil' && !guide.open;
  ev.dataTransfer.dropEffect = libre ? 'copy' : 'none';
  if (libre && !document.body.classList.contains('survol')) survoler(true);
});
addEventListener('dragleave', ev => { if (!ev.relatedTarget) survoler(false); });
addEventListener('drop', ev => {
  if (!aDesFichiers(ev)) return;
  ev.preventDefault();
  survoler(false);
  if (etat.etape !== 'accueil' || guide.open) return;
  const { files, items } = ev.dataTransfer;
  // À lire tout de suite : le navigateur vide dataTransfer à la fin de l'événement.
  const entrees = [...items].filter(i => i.kind === 'file').map(i => i.webkitGetAsEntry?.());
  const simples = [...files].map(fichier => ({ chemin: fichier.name, fichier }));
  if (!entrees.some(e => e?.isDirectory)) charger(sansDoublons(simples));
  else {
    parcourir(entrees.filter(Boolean)).then(f => charger(sansDoublons(f)),
      () => erreurAccueil('Impossible de lire ce dossier. Réessaie avec « ou un dossier ».'));
  }
});

/* ---------- Mot de passe ---------- */

const COURANTS = ['motdepasse', 'password', 'azerty', 'qwerty', 'qwertz', 'bonjour', 'soleil', 'chocolat', 'doudou', 'loulou', 'jetaime', 'iloveyou', 'marseille', 'admin', 'allencrypt'];
const RANGEES = 'azertyuiop qsdfghjklm wxcvbn qwertyuiop asdfghjkl zxcvbnm abcdefghijklmnopqrstuvwxyz 01234567890';
const SUITES = RANGEES + ' ' + [...RANGEES].reverse().join('');

/** Longueur utile du mot de passe : ce qui se devine tout seul (suites, répétitions, mots courants) ne compte pas. */
function longueurUtile(mot) {
  let s = mot.toLowerCase();
  for (const c of COURANTS) s = s.replaceAll(c, c[0]);
  const vus = new Set();
  let n = Math.min(2, s.length);
  for (let i = 2; i < s.length; i++) {
    const trio = s.slice(i - 2, i + 1);
    if (!vus.has(trio) && !SUITES.includes(trio) && new Set(trio).size > 1) n++;
    vus.add(trio);
  }
  return n;
}

function mesurer() {
  const mot = mdp.value, unSurDeux = r => [...mot].filter((_, i) => i % 2 === r).join('');
  const utile = Math.min(
    longueurUtile(mot),
    longueurUtile(mot.replace(/(.)\1+/g, '$1')), // 112233
    longueurUtile(unSurDeux(0)) + longueurUtile(unSurDeux(1)) // 010203
  );
  const score = Math.min(1, utile / 18);
  $('jauge').style.width = score * 100 + '%';
  const niveau = !mot ? '' : score < .45 ? 'Faible' : score < .85 ? 'Moyen' : 'Fort';
  if ($('niveau').textContent !== niveau) $('niveau').textContent = niveau; // annoncé seulement s'il change
  $('lancer').disabled = !mdp.value;
}

function motAuHasard() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0];
  return MOTS[n % MOTS.length]; // 2048 divise 2^32 : tous les mots ont la même chance
}

mdp.addEventListener('input', () => { mesurer(); erreurMdp(null); });
$('voir').addEventListener('click', () => montrerMdp(!mdpVisible));
$('generer').addEventListener('click', () => {
  mdp.value = Array.from({ length: 5 }, motAuHasard).join('-');
  montrerMdp(true);
  mesurer();
  erreurMdp(null);
});

$('copier').addEventListener('click', async () => {
  let ok = true;
  try { await navigator.clipboard.writeText(mdp.value); }
  catch { ok = copierAncien(mdp.value); }
  $('copier').textContent = ok ? 'Mot de passe copié' : 'Copie impossible ici';
});

// navigator.clipboard n'existe qu'en https ou sur localhost.
function copierAncien(texte) {
  const zone = document.createElement('textarea');
  zone.value = texte;
  document.body.append(zone);
  zone.select();
  try { return document.execCommand('copy'); } catch { return false; } finally { zone.remove(); }
}

/* ---------- Options ---------- */

const NOMS_NIVEAUX = ['Normale', 'Renforcée', 'Élevée', 'Maximale'];
const niveau = () => Number($('resistance').value);

function majOptions() {
  const n = niveau(), { facteur } = AllEncrypt.NIVEAUX[n];
  $('resistance-nom').textContent = NOMS_NIVEAUX[n];
  $('resistance').setAttribute('aria-valuetext', NOMS_NIVEAUX[n]);
  $('cran').dataset.niveau = n;
  $('resistance-aide').textContent = n
    ? `${facteur} fois plus long à deviner, mais aussi à ouvrir. Un mot généré de plus ferait bien mieux : 2048 fois.`
    : 'Convient à un mot de passe fort. À augmenter si le tien est court.';
  const actives = [$('cacher-nom').checked, n > 0, !!etat.cle, !!$('indice').value.trim()].filter(Boolean).length;
  $('options-compte').textContent = actives ? pluriel(actives, 'active') : '';
}

function choisirCle(fichier) {
  etat.cle = fichier;
  $('cle-nom').textContent = fichier ? fichier.name : 'Choisir un fichier-clé';
  $('retirer-cle').hidden = !fichier;
  majOptions();
}

function deplierOptions(ouvert) {
  $('options').classList.toggle('ouverte', ouvert);
  $('options-titre').setAttribute('aria-expanded', ouvert);
}

function viderOptions() {
  $('cacher-nom').checked = false;
  $('resistance').value = 0;
  $('indice').value = '';
  deplierOptions(false);
  choisirCle(null);
}

$('options-titre').addEventListener('click', () => deplierOptions(!$('options').classList.contains('ouverte')));
for (const id of ['cacher-nom', 'resistance', 'indice']) $(id).addEventListener('input', () => { majOptions(); erreurMdp(null); });
$('choisir-cle').addEventListener('click', () => $('selecteur-cle').click());
$('retirer-cle').addEventListener('click', () => { choisirCle(null); erreurMdp(null); $('choisir-cle').focus(); });
$('selecteur-cle').addEventListener('change', ev => {
  const fichier = ev.target.files[0];
  ev.target.value = '';
  if (!fichier) return;
  // Le fichier-clé doit rester en clair : pris dans le lot à chiffrer, il risquerait d'être supprimé ensuite.
  const pareil = f => f.name === fichier.name && f.size === fichier.size && f.lastModified === fichier.lastModified;
  if (!fichier.size) return erreurMdp('cle');
  if (etat.fichiers.some(f => pareil(f.fichier))) return erreurMdp('memeCle');
  choisirCle(fichier);
  erreurMdp(null);
});
majOptions();

/* ---------- Calcul ---------- */

/** Lance le travail dans un worker, ou dans la page si le navigateur le refuse (ouverture en file://). */
function travailler(demande) {
  let annule = false, worker = null;
  const promesse = new Promise((resolve, reject) => {
    const echouer = code => reject(Object.assign(new Error(code), { code }));
    const suivi = {
      progres(p) {
        if (annule) throw new Error('annulé'); // interrompt aussi le calcul fait dans la page
        avancer(p);
      },
      phase(nom) { if (!annule && $('phase').textContent !== PHASES[nom]) $('phase').textContent = PHASES[nom]; }
    };
    const dansLaPage = async () => {
      try {
        await charge('vendor/libsodium/libsodium-sumo.js');
        await charge('vendor/libsodium/libsodium-wrappers.js');
        await sodium.ready;
        resolve(await AllEncrypt.run(sodium, demande, suivi));
      } catch (e) { echouer(e.code || 'inconnu'); }
    };
    try { worker = new Worker('js/worker.js'); } catch { return dansLaPage(); }
    let pret = false;
    worker.onerror = ev => {
      ev.preventDefault();
      worker.terminate();
      if (pret) echouer('inconnu'); else if (!annule) dansLaPage();
    };
    worker.onmessage = ({ data }) => {
      if (data.pret) {
        pret = true;
        worker.postMessage(demande);
      } else if ('progres' in data) suivi.progres(data.progres);
      else if (data.phase) suivi.phase(data.phase);
      else {
        worker.terminate();
        if (data.resultat) resolve(data.resultat); else echouer(data.erreur);
      }
    };
  });
  return { promesse, annuler() { annule = true; worker?.terminate(); } };
}

const PHASES = { groupe: 'Regroupement des fichiers', cle: 'Calcul de la clé', contenu: '' };

const scripts = {};
function charge(src) {
  return scripts[src] ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => { delete scripts[src]; reject(new Error(src)); };
    document.head.append(s);
  });
}

$('formulaire').addEventListener('submit', async ev => {
  ev.preventDefault();
  if (!mdp.value || etat.etape !== 'mdp') return;
  const { chiffrer, fichiers, groupe, nom, info, cle } = etat;
  const indice = chiffrer ? $('indice').value.trim() : '';
  const compact = t => t.normalize('NFC').toLowerCase().replace(/[\s-]+/g, '');
  if (compact(mdp.value) && compact(indice).includes(compact(mdp.value))) return erreurMdp('indice');
  if (info?.fichierCle && !cle) { erreurMdp('cleAbsente'); $('choisir-cle').focus(); return; }
  const cache = chiffrer && $('cacher-nom').checked;

  erreurMdp(null);
  avancer(0);
  $('phase').textContent = '';
  $('titre-calcul').textContent = chiffrer ? 'Chiffrement en cours' : 'Déchiffrement en cours';
  aller('calcul');
  $('titre-calcul').focus();

  const celleCi = tache = travailler({
    mode: chiffrer ? 'encrypt' : 'decrypt', fichiers, groupe,
    options: { motDePasse: mdp.value, niveau: niveau(), fichierCle: cle, indice, nom: cache ? nom : '' }
  });
  try {
    const { blob, nom: nomCache } = await celleCi.promesse;
    if (tache !== celleCi) return; // annulé entre-temps
    url = URL.createObjectURL(blob);
    const nomSortie = cache ? nomAuHasard() : nomCache ? nomSur(nomCache) : nomDeSortie(nom, chiffrer);
    $('titre-fini').textContent = !chiffrer ? 'Fichier déchiffré' : groupe ? 'Fichiers chiffrés' : 'Fichier chiffré';
    $('nom-sortie').textContent = nomSortie;
    $('rappel-texte').textContent = cle
      ? `Garde bien ton mot de passe et ton fichier-clé (${cle.name}), sans le modifier. S'il en manque un, personne ne pourra rouvrir ce fichier, même pas AllEncrypt.`
      : 'Garde bien ton mot de passe. Sans lui, personne ne pourra rouvrir ce fichier, même pas AllEncrypt.';
    aller('fini', { nomSortie });
    $('titre-fini').focus();
  } catch (e) {
    if (tache !== celleCi) return;
    aller('mdp');
    erreurMdp(e.code === 'motdepasse' && cle ? 'deux' : ERREURS[e.code] ? e.code : 'inconnu');
    viserMdp();
  }
  tache = null;
});

function nomAuHasard() {
  return 'fichier-' + Array.from(crypto.getRandomValues(new Uint8Array(3)), o => o.toString(16).padStart(2, '0')).join('') + '.enc';
}

/** Le nom caché vient du fichier reçu : on retire les chemins et les caractères invisibles, qui pourraient tromper. */
function nomSur(nom) {
  return nom.split(/[\\/]/).pop().replace(/[\p{Cc}\p{Cf}]/gu, '').trim() || 'fichier';
}

$('telecharger').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = url;
  a.download = etat.nomSortie;
  a.click();
  etat.telecharge = true;
});

// Quitter la page fait perdre le calcul en cours, ou un résultat pas encore téléchargé.
addEventListener('beforeunload', ev => {
  if (etat.etape === 'calcul' || (etat.etape === 'fini' && !etat.telecharge)) ev.preventDefault();
});

// Permet d'installer le site et de s'en servir hors ligne. Impossible en file://.
if (location.protocol.startsWith('http')) navigator.serviceWorker?.register('sw.js').catch(() => {});
