'use strict';

const VERSION_SITE = 'liwdkmj7se9t6689'; // inscrite par version.js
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

// Un site qui affiche AllEncrypt dans un cadre pourrait le recouvrir de faux boutons. GitHub Pages ne permet pas de l'interdire par un en-tête.
if (window !== window.top) {
  const alerte = document.getElementById('alerte-accueil');
  alerte.textContent = t('dansUnCadre');
  alerte.hidden = false;
  throw new Error('affiché dans un cadre');
}

const $ = id => document.getElementById(id);
const mdp = $('mdp');

const VIDE = {
  etape: 'accueil', fichiers: [], groupe: false, nom: '', taille: 0, chiffrer: true, indice: '', nomSortie: '', telecharge: false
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
  mdp.setAttribute('aria-invalid', String(['motdepasse', 'indiceDouteux', 'faible'].includes(code)));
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

let mdpVisible = false;

function montrerMdp(visible) {
  mdp.type = visible ? 'text' : 'password';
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

// Ce que le système ou le navigateur ajoute au nom d'une copie : « (1) », « 2 », « -1 », « - Copie », « copy 2 »…
const COPIE = '(?: ?\\(\\d+\\)|[ -]\\d{1,2}|(?: -)? (?:copie|copy|kopie|copia|копия|コピー|副本)(?: ?\\(\\d+\\)| \\d+)?)';
const NOM_ENC = new RegExp(`\\.enc(?=${COPIE}?$)`, 'i');
const NOM_COPIE = new RegExp(`^(.+)(\\.(?=[^. ()-]*[a-z])[^. ()-]+)(${COPIE})$`, 'i');

function nomDeSortie(nom, chiffrer) {
  if (chiffrer) return nom + '.enc';
  // « photo.jpg (1).enc » et « photo.jpg.enc (1) » redeviennent « photo (1).jpg ».
  return nom.replace(NOM_ENC, '').replace(NOM_COPIE, '$1$3$2') || t('nomFichier');
}

/** Coupe un nom trop long au milieu : la fin, avec l'extension, dit de quel type de fichier il s'agit. */
function raccourcir(nom) {
  const signes = [...nom];
  return signes.length > 50 ? signes.slice(0, 30).join('') + '…' + signes.slice(-18).join('') : nom;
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
    infos = await Promise.all((groupe ? fichiers.filter(f => NOM_ENC.test(f.chemin)) : fichiers).map(f => AllEncrypt.inspect(f.fichier)));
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
  const affiche = groupe ? t('fichiers', { n: fichiers.length }) : nomSur(nom);

  for (const el of document.querySelectorAll('[data-nom]')) el.textContent = affiche;
  $('taille').textContent = taille(octets);
  $('detecte').textContent = t(chiffrer ? 'aChiffrer' : 'aDechiffrer');
  const avis = dejaChiffres && groupe ? t('dejaDansLot', { n: dejaChiffres })
    : chiffrer && !groupe && NOM_ENC.test(nom) ? t('encInconnu') : '';
  $('avis').textContent = avis;
  $('avis').hidden = !avis;
  $('lancer').textContent = t(chiffrer ? 'chiffrer' : 'dechiffrer');
  $('force').hidden = $('rappel').hidden = $('options').hidden = !chiffrer;
  const indice = indiceSur(info?.indice);
  $('indice-texte').textContent = indice;
  $('indice-recu').hidden = !indice;
  mdp.setAttribute('aria-describedby', `detecte avis ${indice ? 'indice-recu ' : ''}alerte-mdp`);
  aller('mdp', { fichiers, groupe, nom, taille: octets, chiffrer, indice });
  mesurer();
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
  $('choisir-ou').onclick = null;
  // Safari copie peut-être encore le fichier réservé vers les téléchargements : on ne le lui retire pas tout de suite.
  // Une copie en clair part plus vite : l'écran a demandé d'attendre la fin du téléchargement.
  const delai = !reserve?.copie ? 0 : reserve.clair ? Math.max(0, reserve.copie + 60000 - Date.now()) : DELAI_COPIE;
  oublierEnvoi();
  jeterReserve(delai);
  if (url) setTimeout(URL.revokeObjectURL, delai, url);
  url = null;
  mdp.value = '';
  montrerMdp(false);
  mesurer();
  viderOptions();
  erreurMdp(null);
  boutonCopier('copier');
  $('copie-temporaire').hidden = $('programme').hidden = true;
  $('mdp-final').textContent = '';
  $('mdp-final').hidden = true;
  $('autre').textContent = t('autre');
  aller('accueil', VIDE);
  preparer();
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
// Le résultat n'est pas encore téléchargé : un premier clic prévient, le second l'abandonne.
$('autre').addEventListener('click', () => {
  if (etat.telecharge || $('autre').textContent === t('autreSur')) recommencer();
  else $('autre').textContent = t('autreSur');
});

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

// 64 signes, donc exactement 6 bits chacun. Sans I, l, 1, O ni 0, trop faciles à confondre en recopiant.
const SIGNES = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!#%+=?@';
const BITS_PAR_SIGNE = 6;

let genere = ''; // dernier mot de passe généré, oublié dès qu'il est modifié à la main

const bitsMdp = () => mdp.value === genere ? genere.length * BITS_PAR_SIGNE : Force.estimer(mdp.value);

function mesurer() {
  if (mdp.value !== genere) genere = '';
  const bits = bitsMdp();
  const score = Math.min(1, bits / Force.FORT);
  $('jauge').style.width = score * 100 + '%';
  const niveau = !mdp.value ? '' : bits < Force.MOYEN ? t('faible') : bits < Force.FORT ? t('moyen') : t('fort');
  if ($('niveau').textContent !== niveau) $('niveau').textContent = niveau; // annoncé seulement s'il change
  $('bits').textContent = !mdp.value ? '' : (genere ? '' : '≈ ') + t('bits', { n: bits });
  $('reglage').hidden = !etat.chiffrer || (!!mdp.value && !genere); // un mot de passe tapé à la main ne se règle pas
  $('lancer').disabled = !mdp.value;
}

function majCurseur() {
  const curseur = $('curseur'), n = curseur.valueAsNumber, longueur = t('caracteres', { n });
  $('longueur').textContent = longueur;
  curseur.setAttribute('aria-valuetext', `${longueur}, ${t('bits', { n: n * BITS_PAR_SIGNE })}`);
  curseur.style.setProperty('--plein', (n - curseur.min) / (curseur.max - curseur.min));
}

function generer() {
  // 64 divise 256 : tous les signes ont la même chance.
  genere = Array.from(crypto.getRandomValues(new Uint8Array($('curseur').valueAsNumber)), o => SIGNES[o % 64]).join('');
  if (!mdp.value) montrerMdp(true);
  mdp.value = genere;
  mesurer();
  erreurMdp(null);
}

mdp.addEventListener('input', () => { mesurer(); erreurMdp(null); });
$('voir').addEventListener('click', () => montrerMdp(!mdpVisible));
$('generer').addEventListener('click', () => { generer(); montrerMdp(true); });
$('curseur').addEventListener('input', () => { majCurseur(); generer(); });
majCurseur();

let minuteurCopier = 0, etatCopier = 'copier';
function boutonCopier(cle) {
  clearTimeout(minuteurCopier);
  etatCopier = cle;
  $('copier').textContent = t(cle);
}

// Une fois copié, le mot de passe reste dans le presse-papiers. Le vider tout seul pourrait le faire perdre avant
// qu'il soit collé, ou effacer autre chose : le bouton le propose.
$('copier').addEventListener('click', async () => {
  if (etatCopier === 'vide') return; // second clic d'un double-clic : ne pas recopier ce qu'on vient d'effacer
  if (etatCopier === 'vider') {
    etatCopier = 'vide';
    try { await navigator.clipboard.writeText(''); } catch { return boutonCopier('copier'); }
    if (etat.etape !== 'fini') return;
    boutonCopier('vide');
    minuteurCopier = setTimeout(boutonCopier, 2500, 'copier');
    return;
  }
  let ok = true, vidable = true;
  try { await navigator.clipboard.writeText(mdp.value); }
  catch { ok = copierAncien(mdp.value); vidable = false; }
  if (etat.etape !== 'fini') return;
  boutonCopier(ok ? 'copie' : 'copieImpossible');
  if (ok && vidable) minuteurCopier = setTimeout(boutonCopier, 2500, 'vider');
  // Sans copie possible, le mot de passe doit au moins pouvoir être lu.
  $('mdp-final').textContent = ok ? '' : mdp.value;
  $('mdp-final').hidden = ok;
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

let avance = null; // worker chargé d'avance

/**
 * Le worker manipule le fichier et le mot de passe. Créé depuis une adresse blob:, il hérite de la CSP de la page, donc de
 * l'interdiction d'accéder au réseau ; chargé par son adresse, il lui faudrait un en-tête que GitHub Pages ne permet pas.
 */
function adresseWorker() {
  const base = JSON.stringify(new URL('./', location.href).href), version = JSON.stringify('?v=' + VERSION_SITE);
  return URL.createObjectURL(new Blob([`self.BASE = ${base}; self.VERSION = ${version}; importScripts(BASE + 'js/worker.js' + VERSION);`], { type: 'text/javascript' }));
}

/** Charge un worker. pret vaut false si le navigateur le refuse ou si un fichier manque. */
function creerWorker() {
  if (!location.protocol.startsWith('http')) return null;
  let worker;
  const adresse = adresseWorker();
  try { worker = new Worker(adresse); } catch { return null; }
  const pret = new Promise(resolve => {
    worker.onmessage = () => resolve(true);
    worker.onerror = ev => { ev.preventDefault(); worker.terminate(); resolve(false); };
  });
  pret.then(() => URL.revokeObjectURL(adresse));
  return { worker, pret };
}

/** Prêt avant d'en avoir besoin : couper Internet une fois la page ouverte n'empêche pas de chiffrer. */
function preparer() {
  if (avance || !location.protocol.startsWith('http')) return;
  const nouveau = avance = creerWorker();
  nouveau?.pret.then(ok => { if (!ok && avance === nouveau) avance = null; });
}
addEventListener('load', () => setTimeout(preparer, 800));

/**
 * Lance le travail dans un worker, ou dans la page si le navigateur le refuse (ouverture en file://).
 * choisirSortie : appelée pour les gros résultats, une fois le mot de passe vérifié.
 */
function travailler(demande, choisirSortie) {
  const phases = { groupe: t('phaseGroupe'), cle: t('phaseCle'), cleLente: t('phaseLente'), contenu: demande.direct ? t('phaseDirect') : '' };
  let annule = false, commence = false;
  const pris = avance || creerWorker(), worker = pris?.worker;
  avance = null;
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
    if (!pris) return dansLaPage();
    pris.pret.then(ok => {
      if (annule) return;
      if (!ok) return dansLaPage();
      commence = true;
      worker.onerror = ev => { ev.preventDefault(); worker.terminate(); echouer('inconnu'); };
      worker.onmessage = recevoir;
      worker.postMessage(demande);
    });
    const recevoir = async ({ data }) => {
      if (annule && !data.resultat && !data.erreur) return;
      if ('progres' in data) suivi.progres(data.progres);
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
    const ecrit = demande.direct && commence;
    if (ecrit) worker.postMessage({ annuler: true });
    setTimeout(() => worker.terminate(), ecrit ? 3000 : 0);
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
    const envoi = await ouvrirEnvoi(nom, octets);
    if (envoi) return envoi;
  }
  return { nom: await reserver() };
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
      await new Promise(r => { bouton.onclick = r; }); // une seule demande à la fois : celle d'un calcul annulé est remplacée
      try { return await showSaveFilePicker({ suggestedName: nom }); }
      catch (e) { if (e.name !== 'AbortError') return null; }
    }
  } finally { bouton.hidden = true; }
}

let cadre = null, signal = 0;
/** Demande au service worker de servir le résultat comme un téléchargement. Renvoie la sortie « flux » de sortie.js. */
async function ouvrirEnvoi(nom, octets) {
  if (!navigator.serviceWorker) return null;
  const actif = (await Promise.race([navigator.serviceWorker.ready, attendre(4000)]))?.active;
  if (!actif) return null;
  const { port1, port2 } = new MessageChannel(), id = crypto.randomUUID();
  const pret = new Promise(r => { port1.onmessage = ({ data }) => r({ port: port1, ping: !!data.ping }); });
  actif.postMessage({ telechargement: id, nom, taille: octets }, [port2]);
  const envoi = await Promise.race([pret, attendre(2000)]);
  if (!envoi) return null; // ancienne version du service worker
  port1.onmessage = null;
  oublierEnvoi();
  cadre = document.createElement('iframe');
  cadre.hidden = true;
  cadre.src = 'telechargement/' + id;
  document.body.append(cadre);
  // Sans nouvelles de la page, le navigateur arrêterait le service worker, et le téléchargement avec lui.
  signal = setInterval(() => actif.postMessage('actif'), 8000);
  return envoi;
}

function oublierEnvoi() {
  clearInterval(signal);
  cadre?.remove();
  cadre = null;
}

/*
 * Safari : le résultat attend dans l'espace réservé au site, en clair après un déchiffrement. Il ne doit pas y rester.
 * On l'efface dès que la page se ferme ; le service worker prend le relais si elle n'en a pas eu le temps.
 * Un verrou au nom du fichier dit qu'un onglet s'en sert encore ; il tombe tout seul quand l'onglet se ferme.
 */
const PREFIXE_RESERVE = 'resultat-';
const DELAI_COPIE = 600000; // dix minutes, le temps que le navigateur finisse de copier un très gros fichier
// Page fermée : le temps que le navigateur ouvre le fichier. Il peut ensuite finir de le copier, même effacé.
// Pas plus : Safari arrête le service worker dix secondes après la fermeture du dernier onglet.
const COPIE_MIN = 8000;
let reserve = null, perdu = false;
const aJeter = new Set(); // réserves abandonnées, en attente d'effacement

async function reserver() {
  jeterReserve();
  const nom = PREFIXE_RESERVE + Date.now();
  let liberer;
  if (navigator.locks) await new Promise(pris => {
    navigator.locks.request(nom, () => new Promise(r => { liberer = r; pris(); })).catch(pris);
  });
  reserve = { nom, liberer, clair: !etat.chiffrer, copie: 0 }; // copie : heure du dernier clic sur « Télécharger »
  return nom;
}

function jeterReserve(delai = 0) {
  if (!reserve) return;
  const ancienne = reserve;
  reserve = null;
  aJeter.add(ancienne);
  setTimeout(effacerReserve, delai, ancienne);
}

function effacerReserve(r) {
  return navigator.storage.getDirectory().then(d => d.removeEntry(r.nom)).catch(() => {}).finally(() => { aJeter.delete(r); r.liberer?.(); });
}

addEventListener('pagehide', () => {
  for (const r of [reserve, ...aJeter]) {
    if (!r || r.copie && !r.clair) continue; // un résultat chiffré déjà téléchargé peut attendre la prochaine visite
    const delai = r.copie ? Math.max(0, r.copie + COPIE_MIN - Date.now()) : 0;
    navigator.serviceWorker?.controller?.postMessage({ effacer: r.nom, delai });
    if (delai) continue;
    effacerReserve(r);
    if (r === reserve) { reserve = null; perdu = true; }
  }
});
// Page retrouvée avec le bouton « Précédent » : le résultat est effacé ou va l'être, et Safari a rendu son verrou.
addEventListener('pageshow', ev => { if (ev.persisted && (perdu || reserve)) { perdu = false; recommencer(); } });

/** Efface ce qu'une page fermée a laissé. */
async function menage() {
  const dossier = await navigator.storage?.getDirectory?.();
  for await (const [nom, fichier] of dossier?.entries() ?? []) {
    if (!nom.startsWith(PREFIXE_RESERVE)) continue;
    const age = Date.now() - (await fichier.getFile()).lastModified;
    if (!navigator.locks) { if (age > 86400000) await dossier.removeEntry(nom); }
    else if (age > DELAI_COPIE) await navigator.locks.request(nom, { ifAvailable: true }, verrou => verrou && dossier.removeEntry(nom));
  }
}
menage().catch(() => {});
setTimeout(() => menage().catch(() => {}), DELAI_COPIE + 1000);

$('formulaire').addEventListener('submit', async ev => {
  ev.preventDefault();
  if (!mdp.value || etat.etape !== 'mdp') return;
  const { chiffrer, fichiers, groupe, nom } = etat;
  const indice = chiffrer ? $('indice').value.trim() : '';
  const compact = t => t.normalize('NFC').toLowerCase().replace(/[\s-]+/g, '');
  if (compact(mdp.value) && compact(indice).includes(compact(mdp.value))) return erreurMdp('indice');
  if (chiffrer && !genere && Force.tropFacile(mdp.value)) {
    deplierOptions(false); // sur téléphone, elles cacheraient le champ à corriger
    erreurMdp('faible');
    return viserMdp();
  }
  const cache = chiffrer && $('cacher-nom').checked;

  erreurMdp(null);
  avancer(0);
  $('phase').textContent = '';
  $('titre-calcul').textContent = t(chiffrer ? 'chiffrement' : 'dechiffrement');
  aller('calcul');
  $('titre-calcul').focus();

  const nomAleatoire = cache ? nomAuHasard() : '';
  const nomFinal = nomCache => nomAleatoire || (chiffrer ? nomDeSortie(nom, true) : nomSur(nomCache || nomDeSortie(nom, false)));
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
    const court = raccourcir(nomSortie);
    $('nom-sortie').textContent = blob ? court : t(sortie.fichier ? 'enregistre' : 'telecharge', { nom: court });
    $('telecharger').hidden = !blob;
    $('programme').hidden = chiffrer || !estProgramme(nomSortie);
    $('copie-temporaire').hidden = chiffrer || !(blob instanceof File); // un File vient de l'espace réservé
    aller('fini', { nomSortie, telecharge: !blob });
    $('titre-fini').focus();
  } catch (e) {
    if (tache !== celleCi) return;
    aller('mdp');
    // L'indice n'est vérifié qu'avec la bonne clé : s'il a été changé, le bon mot de passe échoue aussi.
    const code = e.code === 'motdepasse' && etat.indice ? 'indiceDouteux' : e.code;
    erreurMdp(t('erreurs')[code] ? code : 'inconnu');
    viserMdp();
  }
  tache = null;
});

function nomAuHasard() {
  return t('nomFichier') + '-' + Array.from(crypto.getRandomValues(new Uint8Array(3)), o => o.toString(16).padStart(2, '0')).join('') + '.enc';
}

/**
 * Le nom d'un fichier reçu peut tromper : on retire les chemins et les caractères invisibles, qui font passer un .exe pour un .jpg.
 * Deux sont gardés, utiles aux emojis composés et au persan.
 */
function nomSur(nom) {
  // Windows ignore les points et les espaces de la fin : « a.exe. » y devient « a.exe ».
  return sansInvisibles(nom.split(/[\\/]/).pop()).replace(/[\s.]+$/, '').trim() || t('nomFichier');
}

function sansInvisibles(texte) {
  return texte.replace(/(?![\u200c\u200d])[\p{Cc}\p{Cf}]/gu, '');
}

/** N'importe qui a pu réécrire l'indice d'un fichier reçu : on n'en montre pas plus que ce que le site laisse écrire. */
function indiceSur(indice = '') {
  return sansInvisibles(indice).trim().slice(0, $('indice').maxLength);
}

// Types de fichiers qui lancent un programme quand on les ouvre, ou qui peuvent en contenir un.
const PROGRAMMES = /\.(?:exe|msi|msp|msc|msix|msixbundle|appx|appxbundle|chm|bat|cmd|com|scr|pif|cpl|ps1|vbs|vbe|js|jse|wsf|wsh|hta|lnk|url|reg|jar|iso|img|vhdx?|dmg|pkg|app|command|scpt|terminal|fileloc|inetloc|workflow|mobileconfig|py|pyw|sh|run|desktop|appimage|deb|rpm|apk|docm|dotm|xlsm|xlsb|xltm|xlam|xll|pptm|potm|ppsm|ppam)$/i;
const estProgramme = nom => PROGRAMMES.test(nom);

$('telecharger').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = url;
  a.download = etat.nomSortie;
  a.click();
  etat.telecharge = true;
  if (reserve) reserve.copie = Date.now();
  $('autre').textContent = t('autre');
});

// Quitter la page fait perdre le calcul en cours, ou un résultat pas encore téléchargé.
addEventListener('beforeunload', ev => {
  if (etat.etape === 'calcul' || (etat.etape === 'fini' && !etat.telecharge)) ev.preventDefault();
});

// Permet d'installer le site et de s'en servir hors ligne. Impossible en file://.
if (location.protocol.startsWith('http')) navigator.serviceWorker?.register('sw.js').catch(() => {});
