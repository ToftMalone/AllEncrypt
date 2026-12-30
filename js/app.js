'use strict';

const VERSION_SITE = 'rwpt6q3tv6qsi8z3'; // inscrite par version.js
// Page et script de versions différentes (l'un vient d'un cache) : on recharge, une seule fois.
const memeVersion = document.documentElement.dataset.version === VERSION_SITE;
try {
  if (memeVersion) sessionStorage.removeItem('recharge');
  else if (!sessionStorage.getItem('recharge')) {
    sessionStorage.setItem('recharge', '1');
    location.reload();
  }
} catch { /* stockage bloqué : le message ci-dessous prend le relais */ }
if (!memeVersion) {
  const alerte = document.getElementById('alerte-accueil');
  alerte.textContent = t('misAJour');
  alerte.hidden = false;
  throw new Error('versions différentes');
}

const $ = id => document.getElementById(id);
const mdp = $('mdp');

const VIDE = {
  etape: 'accueil', fichiers: [], groupe: false, nom: '', taille: 0, chiffrer: true, nomSortie: '', telecharge: false
};
let etat = { ...VIDE };
let tache = null; // calcul en cours, avec sa fonction annuler()
let url = null; // adresse blob: du résultat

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
  const [titre, conseil] = t('erreurs')[code] || ['', ''];
  document.body.classList.toggle('erreur', !!code);
  mdp.setAttribute('aria-invalid', String(code === 'motdepasse'));
  $('alerte-mdp').hidden = !code;
  $('alerte-mdp').querySelector('strong').textContent = titre;
  $('alerte-mdp').querySelector('span').textContent = conseil;
  // Après le focus rendu au champ, qui peut faire défiler la page.
  if (code) requestAnimationFrame(() => $('alerte-mdp').scrollIntoView({ block: 'nearest' }));
}

function survoler(actif) {
  document.body.classList.toggle('survol', actif);
  $('titre-depot').textContent = t(actif ? 'lacher' : 'depose');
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
  const unites = t('unites');
  let n = octets, i = 0;
  while (n >= 1023.95 && i < unites.length - 1) { n /= 1024; i++; }
  const unite = i === 0 && octets < 2 ? t('octet') : unites[i];
  return n.toLocaleString(LANGUE, { maximumFractionDigits: i && n < 100 ? 1 : 0 }) + ' ' + unite;
}

function nomDeSortie(nom, chiffrer) {
  if (chiffrer) return nom + '.enc';
  // Un second téléchargement donne « photo.jpg (1).enc », « photo.jpg 2.enc » ou « photo.jpg-1.enc »
  // selon le navigateur : le numéro passe avant l'extension.
  return nom.replace(/\.enc$/i, '').replace(/^(.+)(\.(?=[^. ()-]*[a-z])[^. ()-]+)( ?\(\d+\)|[ -]\d{1,2})$/i, '$1$3$2') || t('nomFichier');
}

/* ---------- Annonce temporaire ---------- */

const annonce = $('annonce');
if (annonce) {
  const titre = $('annonce-titre');
  titre.addEventListener('click', () => titre.setAttribute('aria-expanded', annonce.classList.toggle('ouverte')));
}

/* ---------- Fenêtre « Comment ça marche » ---------- */

const guide = $('guide');
$('ouvrir-guide').addEventListener('click', () => {
  // Sur petit écran, tout tient sans défiler si aucune réponse n'est dépliée d'avance.
  if (matchMedia('(max-width: 600px), (max-height: 500px)').matches) for (const d of guide.querySelectorAll('details')) d.open = false;
  guide.showModal();
  guide.scrollTop = 0;
});
guide.addEventListener('click', ev => {
  // Le contenu remplit la fenêtre : un clic reçu par <dialog> lui-même vient donc du fond.
  if (ev.target === guide || ev.target.closest('[data-fermer-guide]')) guide.close();
});

/* ---------- Choix du fichier ---------- */

let lecture = 0;
/** @param {{chemin: string, fichier: File}[]} fichiers  chemin : nom dans le .zip */
async function charger(fichiers) {
  const numero = ++lecture;
  erreurAccueil('');
  const groupe = fichiers.length > 1;
  let infos;
  try {
    // Dans un groupe, seuls les .enc valent la peine d'être vérifiés.
    infos = await Promise.all((groupe ? fichiers.filter(f => /\.enc$/i.test(f.chemin)) : fichiers).map(f => AllEncrypt.inspect(f.fichier)));
  } catch {
    if (numero === lecture) erreurAccueil(t('illisible'));
    return;
  }
  if (numero !== lecture || etat.etape !== 'accueil') return;

  const dejaChiffres = infos.filter(i => i.chiffre).length;
  if (groupe && dejaChiffres === fichiers.length) {
    return erreurAccueil(t('tousChiffres'));
  }
  const info = groupe ? null : infos[0], chiffrer = groupe || !info.chiffre;
  const nom = groupe ? t('nomFichiers') + '.zip' : fichiers[0].chemin;
  const octets = fichiers.reduce((n, f) => n + f.fichier.size, 0);
  const affiche = groupe ? t('fichiers', { n: fichiers.length }) : nom;

  for (const el of document.querySelectorAll('[data-nom]')) el.textContent = affiche;
  $('taille').textContent = taille(octets);
  $('detecte').textContent = t(chiffrer ? 'aChiffrer' : 'aDechiffrer');
  const avis = dejaChiffres && groupe ? t('dejaDansLot', { n: dejaChiffres })
    : chiffrer && !groupe && /\.enc([ -]?\(?\d+\)?)?$/i.test(nom) ? t('encInconnu') : '';
  $('avis').textContent = avis;
  $('avis').hidden = !avis;
  $('lancer').textContent = t(chiffrer ? 'chiffrer' : 'dechiffrer');
  $('force').hidden = $('rappel').hidden = $('options').hidden = !chiffrer;
  $('indice-texte').textContent = info?.indice || '';
  $('indice-recu').hidden = !info?.indice;
  aller('mdp', { fichiers, groupe, nom, taille: octets, chiffrer });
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
  $('choisir-ou').hidden = true;
  oublierEnvoi();
  if (url) URL.revokeObjectURL(url);
  url = null;
  mdp.value = '';
  montrerMdp(false);
  mesurer();
  viderOptions();
  erreurMdp(null);
  $('copier').textContent = t('copier');
  aller('accueil', VIDE);
  $('choisir').focus();
}

$('choisir').addEventListener('click', () => $('selecteur').click());
$('selecteur').addEventListener('change', ev => {
  const fichiers = [...ev.target.files];
  ev.target.value = ''; // pour pouvoir rechoisir le même fichier
  if (fichiers.length) charger(sansDoublons(fichiers));
});

/** Deux fichiers de même nom, venus de dossiers différents, s'écraseraient dans le .zip. */
function sansDoublons(fichiers) {
  const vus = new Set();
  return fichiers.map(fichier => {
    let libre = fichier.name;
    for (let n = 2; vus.has(libre.toLowerCase()); n++) libre = fichier.name.replace(/(\.[^./]+)?$/, ext => ` (${n})${ext}`);
    vus.add(libre.toLowerCase());
    return { chemin: libre, fichier };
  });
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
  if ([...items].some(i => i.webkitGetAsEntry?.()?.isDirectory)) return erreurAccueil(t('pasDeDossier'));
  if (files.length) charger(sansDoublons([...files]));
});

/* ---------- Mot de passe ---------- */

const COURANTS = ['motdepasse', 'password', 'azerty', 'qwerty', 'qwertz', 'bonjour', 'soleil', 'chocolat', 'doudou', 'loulou', 'jetaime', 'iloveyou', 'marseille', 'passwort', 'hallo', 'letmein', 'welcome', 'dragon', 'ciao', 'privet', 'привет', 'пароль', 'admin', 'allencrypt'];
const RANGEES = 'azertyuiop qsdfghjklm wxcvbn qwertyuiop asdfghjkl zxcvbnm abcdefghijklmnopqrstuvwxyz 01234567890 йцукенгшщзхъ фывапролджэ ячсмитьбю абвгдеёжзийклмнопрстуфхцчшщъыьэюя';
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

const BITS_PAR_MOT = 11; // 2048 mots possibles
const BITS_PAR_SIGNE = 3; // prudent : un humain choisit rarement ses caractères au hasard
const BITS_FORT = 55;
const DICO = new Set(Object.values(MOTS).flat());

/**
 * Estime les bits d'un mot de passe tapé à la main. Les mots des listes comptent 11 bits au plus,
 * même collés les uns aux autres, et une seule fois chacun.
 */
function estimerBits(mot) {
  const utile = m => {
    const unSurDeux = r => [...m].filter((_, i) => i % 2 === r).join('');
    return Math.min(
      longueurUtile(m),
      longueurUtile(m.replace(/(.)\1+/g, '$1')), // 112233
      longueurUtile(unSurDeux(0)) + longueurUtile(unSurDeux(1)) // 010203
    );
  };
  const bas = mot.toLowerCase(), trouves = new Set();
  let reste = '';
  for (let i = 0; i < bas.length;) {
    let n = 9;
    while (n > 3 && !DICO.has(bas.slice(i, i + n))) n--;
    if (n > 3) {
      trouves.add(bas.slice(i, i + n));
      reste = reste.replace(/[\s_.-]$/, ''); // un séparateur entre deux mots n'apporte rien
      i += n;
    } else reste += bas[i++];
  }
  const parMots = [...trouves].reduce((total, m) => total + Math.min(BITS_PAR_MOT, BITS_PAR_SIGNE * longueurUtile(m)), 0);
  return Math.min(BITS_PAR_SIGNE * utile(mot), parMots + BITS_PAR_SIGNE * utile(reste));
}

let motsGeneres = []; // vide dès que le mot de passe est modifié à la main

function mesurer() {
  if (mdp.value !== motsGeneres.join('-')) motsGeneres = [];
  const nb = motsGeneres.length;
  const bits = nb ? nb * BITS_PAR_MOT : estimerBits(mdp.value);
  const score = Math.min(1, bits / BITS_FORT);
  $('jauge').style.width = score * 100 + '%';
  const niveau = !mdp.value ? '' : score < .45 ? t('faible') : score < .85 ? t('moyen') : t('fort');
  if ($('niveau').textContent !== niveau) $('niveau').textContent = niveau; // annoncé seulement s'il change
  $('bits').textContent = !mdp.value ? '' : (nb ? '' : '≈ ') + t('bits', { n: bits });
  $('reglage').hidden = !nb;
  $('lancer').disabled = !mdp.value;
}

function motAuHasard() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0];
  const liste = MOTS[LANGUE] ?? MOTS.en;
  return liste[n % liste.length]; // 2048 divise 2^32 : tous les mots ont la même chance
}

/** Garde les premiers mots déjà tirés et complète : déplacer le curseur ne change pas tout le mot de passe. */
function generer(gardes = []) {
  const curseur = $('curseur'), nb = curseur.valueAsNumber;
  motsGeneres = Array.from({ length: nb }, (_, i) => gardes[i] ?? motAuHasard());
  mdp.value = motsGeneres.join('-');
  const mots = t('mots', { n: nb });
  $('nb-mots').textContent = mots;
  curseur.setAttribute('aria-valuetext', `${t('bits', { n: nb * BITS_PAR_MOT })}, ${mots}`);
  curseur.style.setProperty('--plein', (nb - curseur.min) / (curseur.max - curseur.min));
  mesurer();
  erreurMdp(null);
}

mdp.addEventListener('input', () => { mesurer(); erreurMdp(null); });
$('voir').addEventListener('click', () => montrerMdp(!mdpVisible));
$('generer').addEventListener('click', () => { generer(); montrerMdp(true); });
$('curseur').addEventListener('input', () => generer(motsGeneres));

$('copier').addEventListener('click', async () => {
  let ok = true;
  try { await navigator.clipboard.writeText(mdp.value); }
  catch { ok = copierAncien(mdp.value); }
  $('copier').textContent = t(ok ? 'copie' : 'copieImpossible');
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

function majOptions() {
  const actives = [$('cacher-nom').checked, !!$('indice').value.trim()].filter(Boolean).length;
  $('options-compte').textContent = actives ? t('actives', { n: actives }) : '';
}

function deplierOptions(ouvert) {
  $('options').classList.toggle('ouverte', ouvert);
  document.body.classList.toggle('options-ouvertes', ouvert);
  $('options-titre').setAttribute('aria-expanded', ouvert);
}

function viderOptions() {
  $('cacher-nom').checked = false;
  $('indice').value = '';
  deplierOptions(false);
  majOptions();
}

$('options-titre').addEventListener('click', () => deplierOptions(!$('options').classList.contains('ouverte')));
for (const id of ['cacher-nom', 'indice']) $(id).addEventListener('input', () => { majOptions(); erreurMdp(null); });
majOptions();

/* ---------- Calcul ---------- */

/**
 * Lance le travail dans un worker, ou dans la page si le navigateur le refuse (ouverture en file://).
 * choisirSortie : appelée pour les gros résultats, une fois le mot de passe vérifié.
 */
function travailler(demande, choisirSortie) {
  const phases = { groupe: t('phaseGroupe'), cle: t('phaseCle'), contenu: demande.direct ? t('phaseDirect') : '' };
  let annule = false, worker = null;
  const promesse = new Promise((resolve, reject) => {
    const echouer = code => reject(Object.assign(new Error(code), { code }));
    const suivi = {
      progres(p) {
        if (annule) throw new Error('annulé'); // interrompt aussi le calcul fait dans la page
        avancer(p);
      },
      phase(nom) { if (!annule && $('phase').textContent !== phases[nom]) $('phase').textContent = phases[nom]; },
      sortie: choisirSortie
    };
    const dansLaPage = async () => {
      try {
        await charge('vendor/libsodium/libsodium-sumo.js');
        await charge('vendor/libsodium/libsodium-wrappers.js');
        await sodium.ready;
        resolve(await AllEncrypt.run(sodium, demande, suivi));
      } catch (e) { echouer(e.code || 'inconnu'); }
    };
    try { worker = new Worker('js/worker.js?v=' + VERSION_SITE); } catch { return dansLaPage(); }
    let pret = false;
    worker.onerror = ev => {
      ev.preventDefault();
      worker.terminate();
      if (pret) echouer('inconnu'); else if (!annule) dansLaPage();
    };
    worker.onmessage = async ({ data }) => {
      if (annule && !data.resultat && !data.erreur) return;
      if (data.pret) {
        pret = true;
        worker.postMessage(demande);
      } else if ('progres' in data) suivi.progres(data.progres);
      else if (data.phase) suivi.phase(data.phase);
      else if (data.sortie) {
        const sortie = await choisirSortie(data.sortie);
        worker.postMessage({ sortie }, sortie.port ? [sortie.port] : []);
      }
      else {
        worker.terminate();
        if (data.resultat) resolve(data.resultat); else echouer(data.erreur);
      }
    };
  });
  return { promesse, annuler() {
    annule = true;
    if (!worker) return;
    // Un gros résultat est peut-être en cours d'écriture : on laisse au worker le temps de l'abandonner proprement.
    if (demande.direct) worker.postMessage({ annuler: true });
    setTimeout(() => worker.terminate(), demande.direct ? 3000 : 0);
  } };
}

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

/* ---------- Gros résultats, écrits directement sur le disque (voir sortie.js) ---------- */

const GROS = 500 * 1024 * 1024; // au-delà, un Blob risquerait de dépasser ce que le navigateur accorde
const attendre = ms => new Promise(r => setTimeout(r, ms));

/** Choisit la meilleure façon d'enregistrer ce que ce navigateur sait faire. */
async function choisirSortie(nom, octets) {
  if (window.showSaveFilePicker) {
    const fichier = await demanderFichier(nom);
    if (fichier) return { fichier };
  }
  // Safari ne sait pas télécharger ce que fournit un service worker.
  if (!navigator.vendor.startsWith('Apple')) {
    const port = await ouvrirEnvoi(nom, octets);
    if (port) return { port };
  }
  return { nom: reserve = PREFIXE_RESERVE + Date.now() };
}

/** Le navigateur n'ouvre sa fenêtre qu'après un clic récent : sinon, ou si elle est refermée, un bouton la rouvre. */
async function demanderFichier(nom) {
  const bouton = $('choisir-ou');
  if (navigator.userActivation?.isActive) {
    try { return await showSaveFilePicker({ suggestedName: nom }); } catch { /* le bouton prend le relais */ }
  }
  $('phase').textContent = t('phaseOu');
  bouton.hidden = false;
  try {
    for (;;) {
      await new Promise(r => bouton.addEventListener('click', r, { once: true }));
      try { return await showSaveFilePicker({ suggestedName: nom }); }
      catch (e) { if (e.name !== 'AbortError') return null; }
    }
  } finally { bouton.hidden = true; }
}

let cadre = null, signal = 0;
/** Demande au service worker de servir le résultat comme un téléchargement. Renvoie le port où l'écrire. */
async function ouvrirEnvoi(nom, octets) {
  if (!navigator.serviceWorker) return null;
  const actif = (await Promise.race([navigator.serviceWorker.ready, attendre(4000)]))?.active;
  if (!actif) return null;
  const { port1, port2 } = new MessageChannel(), id = crypto.randomUUID();
  const pret = new Promise(r => { port1.onmessage = () => r(true); });
  actif.postMessage({ telechargement: id, nom, taille: octets }, [port2]);
  if (!await Promise.race([pret, attendre(2000)])) return null; // ancienne version du service worker
  port1.onmessage = null;
  oublierEnvoi();
  cadre = document.createElement('iframe');
  cadre.hidden = true;
  cadre.src = 'telechargement/' + id;
  document.body.append(cadre);
  // Sans nouvelles de la page, le navigateur arrêterait le service worker, et le téléchargement avec lui.
  signal = setInterval(() => actif.postMessage('actif'), 8000);
  return port1;
}

function oublierEnvoi() {
  clearInterval(signal);
  cadre?.remove();
  cadre = null;
  const nom = reserve;
  reserve = '';
  if (nom) navigator.storage.getDirectory().then(d => d.removeEntry(nom)).catch(() => {});
}

// Résultats laissés dans l'espace réservé au site par une page fermée trop tôt.
const PREFIXE_RESERVE = 'resultat-';
let reserve = '';
(async () => {
  const dossier = await navigator.storage?.getDirectory?.();
  for await (const nom of dossier?.keys() ?? []) {
    if (nom.startsWith(PREFIXE_RESERVE) && Date.now() - nom.slice(PREFIXE_RESERVE.length) > 86400000) await dossier.removeEntry(nom);
  }
})().catch(() => {});

$('formulaire').addEventListener('submit', async ev => {
  ev.preventDefault();
  if (!mdp.value || etat.etape !== 'mdp') return;
  const { chiffrer, fichiers, groupe, nom } = etat;
  const indice = chiffrer ? $('indice').value.trim() : '';
  const compact = t => t.normalize('NFC').toLowerCase().replace(/[\s-]+/g, '');
  if (compact(mdp.value) && compact(indice).includes(compact(mdp.value))) return erreurMdp('indice');
  const cache = chiffrer && $('cacher-nom').checked;

  erreurMdp(null);
  avancer(0);
  $('phase').textContent = '';
  $('titre-calcul').textContent = t(chiffrer ? 'chiffrement' : 'dechiffrement');
  aller('calcul');
  $('titre-calcul').focus();

  const nomAleatoire = cache ? nomAuHasard() : '';
  const nomFinal = nomCache => nomAleatoire || (nomCache ? nomSur(nomCache) : nomDeSortie(nom, chiffrer));
  const direct = etat.taille > GROS;
  let sortie = {};

  const celleCi = tache = travailler({
    mode: chiffrer ? 'encrypt' : 'decrypt', fichiers, groupe, direct,
    options: { motDePasse: mdp.value, indice, nom: cache ? nom : '' }
  }, async infos => sortie = await choisirSortie(nomFinal(infos.nom), infos.taille));
  try {
    const { blob, nom: nomCache } = await celleCi.promesse;
    if (tache !== celleCi) return; // annulé entre-temps
    if (blob) url = URL.createObjectURL(blob);
    const nomSortie = sortie.fichier?.name || nomFinal(nomCache);
    $('titre-fini').textContent = t(!chiffrer ? 'finiDechiffre' : groupe ? 'finiChiffres' : 'finiChiffre');
    // Sans Blob, le fichier est déjà sur le disque : il n'y a plus rien à télécharger.
    $('nom-sortie').textContent = blob ? nomSortie : t(sortie.fichier ? 'enregistre' : 'telecharge', { nom: nomSortie });
    $('telecharger').hidden = !blob;
    aller('fini', { nomSortie, telecharge: !blob });
    $('titre-fini').focus();
  } catch (e) {
    if (tache !== celleCi) return;
    aller('mdp');
    erreurMdp(t('erreurs')[e.code] ? e.code : 'inconnu');
    viserMdp();
  }
  tache = null;
});

function nomAuHasard() {
  return t('nomFichier') + '-' + Array.from(crypto.getRandomValues(new Uint8Array(3)), o => o.toString(16).padStart(2, '0')).join('') + '.enc';
}

/** Le nom caché vient du fichier reçu : on retire les chemins et les caractères invisibles, qui pourraient tromper. */
function nomSur(nom) {
  return nom.split(/[\\/]/).pop().replace(/[\p{Cc}\p{Cf}]/gu, '').trim() || t('nomFichier');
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
