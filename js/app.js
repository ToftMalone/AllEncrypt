'use strict';

const $ = id => document.getElementById(id);
const mdp = $('mdp');

const VIDE = {
  etape: 'accueil', fichier: null, chiffrer: true, telecharge: false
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
  mdp.setAttribute('aria-invalid', String(code === 'motdepasse'));
  $('alerte-mdp').hidden = !code;
  $('alerte-mdp').querySelector('strong').textContent = titre;
  $('alerte-mdp').querySelector('span').textContent = conseil;
}

function survoler(actif) {
  document.body.classList.toggle('survol', actif);
  $('titre-depot').textContent = actif ? 'Lâche-le ici' : 'Dépose un fichier';
}

function avancer(p) {
  const pct = Math.floor(p * 100);
  $('pct').textContent = pct + '%';
  $('pct').setAttribute('aria-valuenow', pct);
}

function montrerMdp(visible) {
  mdp.type = visible ? 'text' : 'password';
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
  const CLE = 'annonce-nsa-2026-12'; // à changer pour une nouvelle annonce, sinon elle resterait masquée
  try { if (localStorage.getItem(CLE)) annonce.remove(); } catch { /* stockage bloqué : on l'affiche */ }
  $('fermer-annonce')?.addEventListener('click', () => {
    try { localStorage.setItem(CLE, 'vue'); } catch { /* elle reviendra à la prochaine visite */ }
    annonce.remove();
    $('choisir').focus();
  });
}

/* ---------- Fenêtre « Comment ça marche » ---------- */

const guide = $('guide');
$('ouvrir-guide').addEventListener('click', () => { guide.showModal(); guide.scrollTop = 0; });
guide.addEventListener('click', ev => {
  // Le contenu remplit la fenêtre : un clic reçu par <dialog> lui-même vient donc du fond.
  if (ev.target === guide || ev.target.closest('[data-fermer-guide]')) guide.close();
});

/* ---------- Choix du fichier ---------- */

let lecture = 0;
async function charger(fichier) {
  const numero = ++lecture;
  let dejaChiffre;
  try { dejaChiffre = await AllEncrypt.isEncrypted(fichier); }
  catch {
    if (numero === lecture) erreurAccueil('Impossible de lire ce fichier. Vérifie que ce n\'est pas un dossier, puis réessaie.');
    return;
  }
  if (numero !== lecture || etat.etape !== 'accueil') return;

  const chiffrer = !dejaChiffre;
  for (const el of document.querySelectorAll('[data-nom]')) el.textContent = fichier.name;
  $('taille').textContent = taille(fichier.size);
  $('detecte').textContent = chiffrer ? 'À chiffrer' : 'Déjà chiffré, à déchiffrer';
  $('avis').hidden = !chiffrer || !/\.enc([ -]?\(?\d+\)?)?$/i.test(fichier.name);
  $('lancer').textContent = chiffrer ? 'Chiffrer' : 'Déchiffrer';
  $('force').hidden = $('rappel').hidden = !chiffrer;
  aller('mdp', { fichier, chiffrer });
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
  erreurMdp(null);
  $('copier').textContent = 'Copier le mot de passe';
  aller('accueil', VIDE);
  $('choisir').focus();
}

$('choisir').addEventListener('click', () => $('selecteur').click());
$('selecteur').addEventListener('change', ev => {
  const fichier = ev.target.files[0];
  if (fichier) charger(fichier);
  ev.target.value = ''; // pour pouvoir rechoisir le même fichier
});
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
  if (files.length > 1) return erreurAccueil('Un seul fichier à la fois. Pour en chiffrer plusieurs, regroupe-les dans un .zip.');
  if (items[0]?.webkitGetAsEntry?.()?.isDirectory) return erreurAccueil('Un dossier ne peut pas être chiffré tel quel. Compresse-le en .zip d\'abord.');
  if (files[0]) charger(files[0]);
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
$('voir').addEventListener('click', () => montrerMdp(mdp.type === 'password'));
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

/* ---------- Calcul ---------- */

/** Lance le travail dans un worker, ou dans la page si le navigateur le refuse (ouverture en file://). */
function travailler(mode, fichier, motDePasse) {
  let annule = false, worker = null;
  const promesse = new Promise((resolve, reject) => {
    const echouer = code => reject(Object.assign(new Error(code), { code }));
    const progres = p => {
      if (annule) throw new Error('annulé'); // interrompt aussi le calcul fait dans la page
      avancer(p);
    };
    const dansLaPage = async () => {
      try {
        await charge('vendor/libsodium/libsodium-sumo.js');
        await charge('vendor/libsodium/libsodium-wrappers.js');
        await sodium.ready;
        await new Promise(r => setTimeout(r, 100)); // laisse l'écran s'afficher avant Argon2id, qui bloque
        resolve(await AllEncrypt[mode](sodium, fichier, motDePasse, progres));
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
      if (data.ready) {
        pret = true;
        worker.postMessage({ mode, file: fichier, password: motDePasse });
      } else if ('progress' in data) progres(data.progress);
      else {
        worker.terminate();
        if (data.blob) resolve(data.blob); else echouer(data.error);
      }
    };
  });
  return { promesse, annuler() { annule = true; worker?.terminate(); } };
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

$('formulaire').addEventListener('submit', async ev => {
  ev.preventDefault();
  if (!mdp.value || etat.etape !== 'mdp') return;
  const { chiffrer, fichier } = etat;
  erreurMdp(null);
  avancer(0);
  $('titre-calcul').textContent = chiffrer ? 'Chiffrement en cours' : 'Déchiffrement en cours';
  aller('calcul');
  $('titre-calcul').focus();

  const celleCi = tache = travailler(chiffrer ? 'encrypt' : 'decrypt', fichier, mdp.value);
  try {
    const sortie = await celleCi.promesse;
    if (tache !== celleCi) return; // annulé entre-temps
    url = URL.createObjectURL(sortie);
    $('titre-fini').textContent = chiffrer ? 'Fichier chiffré' : 'Fichier déchiffré';
    $('nom-sortie').textContent = nomDeSortie(fichier.name, chiffrer);
    aller('fini');
    $('titre-fini').focus();
  } catch (e) {
    if (tache !== celleCi) return;
    aller('mdp');
    erreurMdp(ERREURS[e.code] ? e.code : 'inconnu');
    viserMdp();
  }
  tache = null;
});

$('telecharger').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = url;
  a.download = $('nom-sortie').textContent;
  a.click();
  etat.telecharge = true;
});

// Quitter la page fait perdre le calcul en cours, ou un résultat pas encore téléchargé.
addEventListener('beforeunload', ev => {
  if (etat.etape === 'calcul' || (etat.etape === 'fini' && !etat.telecharge)) ev.preventDefault();
});

// Permet d'installer le site et de s'en servir hors ligne. Impossible en file://.
if (location.protocol.startsWith('http')) navigator.serviceWorker?.register('sw.js').catch(() => {});
