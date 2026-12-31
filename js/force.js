'use strict';
/*
 * Estime la force d'un mot de passe tapé à la main. Volontairement pessimiste : un humain choisit rarement au hasard,
 * et rien ne permet de savoir si une phrase vient d'un livre ou d'une chanson.
 */
const Force = (() => {
  const MOYEN = 60, FORT = 100;

  const COURANTS = ['motdepasse', 'password', 'azerty', 'qwerty', 'qwertz', 'bonjour', 'soleil', 'chocolat', 'doudou', 'loulou', 'jetaime', 'iloveyou', 'marseille', 'passwort', 'hallo', 'letmein', 'welcome', 'dragon', 'ciao', 'privet', 'привет', 'пароль', 'admin', 'allencrypt', '密码', 'パスワード'];
  // Les phrases que tout dictionnaire d'attaque contient, reconnues quels que soient les espaces, la ponctuation et les accents.
  const PHRASES = [
    'thequickbrownfox', 'jumpsoverthelazydog', 'tobeornottobe', 'thatisthequestion', 'correcthorsebatterystaple', 'maytheforcebewithyou',
    'onceuponatime', 'loremipsum', 'dolorsitamet', 'consecteturadipiscingelit', 'cogitoergosum', 'carpediem', 'ithinkthereforeiam',
    'libertéégalitéfraternité', 'vivelarépublique', 'vivelafrance', 'allonsenfantsdelapatrie', 'lejourdegloireestarrivé', 'êtreounepasêtre',
    'telleestlaquestion', 'jepensedoncjesuis', 'quelaforcesoitavectoi', 'ilétaitunefois', 'portezcevieuxwhisky', 'aujugeblondquifume',
    'seinodernichtsein', 'dasisthierdiefrage', 'eswareinmal', 'einigkeitundrechtundfreiheit', 'essereononessere', 'ceraunavolta',
    'nelmezzodelcammindinostravita', 'fratelliditalia', 'бытьилинебыть', 'вотвчемвопрос', 'жилибыли'
  ].map(p => new RegExp([...sansAccents(p)].join('[^\\p{L}]*'), 'gu'));
  // Petits mots qui trahissent une vraie phrase, bien plus prévisible que des mots tirés au hasard.
  const LIAISONS = new Set(('le la les un une des du de et est sont dans pour pas que qui sur avec mon ma mes ton je tu il elle nous vous '
    + 'the and of to in is are was for that with you my your it we be this not '
    + 'der die das und ist ein eine nicht mit ich du wir auf von zu mein '
    + 'il lo gli che di non per con sono una mio nel della '
    + 'и в не на что это как я ты мы он она мой по за').split(' '));
  const RANGEES = 'azertyuiop qsdfghjklm wxcvbn qwertyuiop asdfghjkl zxcvbnm abcdefghijklmnopqrstuvwxyz 01234567890 йцукенгшщзхъ фывапролджэ ячсмитьбю абвгдеёжзийклмнопрстуфхцчшщъыьэюя 1qaz 2wsx 3edc 4rfv 5tgb 6yhn 7ujm';
  const SUITES = RANGEES + ' ' + [...RANGEES].reverse().join('');

  /** Minuscules, et lettres latines sans accents : en cyrillique, « й » et « и » restent deux lettres. */
  function sansAccents(texte) {
    return texte.toLowerCase().normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC');
  }

  const JOUR = '(?:0?[1-9]|[12]\\d|3[01])', MOIS = '(?:0?[1-9]|1[0-2])', AN = '(?:1[5-9]|20)\\d\\d', SEP = '[ ./-]?';
  const DATES = new RegExp(`${JOUR}${SEP}${MOIS}${SEP}${AN}|${AN}${SEP}${MOIS}${SEP}${JOUR}|${AN}`, 'g');
  const DEGUISEMENTS = { '@': 'a', 4: 'a', 0: 'o', 1: 'i', '!': 'i', 3: 'e', 5: 's', $: 's', 7: 't' };

  /** Le même mot de passe sans ses astuces les plus connues : dates réduites à un signe, « P@ssw0rd » redevenu « password ». */
  const variantes = mot => {
    const sansDates = mot.replace(DATES, '~');
    return [mot, sansDates, ...[mot, sansDates].map(m => m.replace(/[@401!35$7]/g, c => DEGUISEMENTS[c]))];
  };

  /** Longueur utile du mot de passe : ce qui se devine tout seul (suites, répétitions, mots courants) ne compte pas. */
  function longueurUtile(mot) {
    let s = sansAccents(mot);
    for (const p of PHRASES) s = s.replace(p, m => m[0]);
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

  function utileMinimale(mot) {
    const unSurDeux = r => [...mot].filter((_, i) => i % 2 === r).join('');
    return Math.min(
      ...variantes(mot).map(longueurUtile),
      longueurUtile(mot.replace(/(.)\1+/g, '$1')), // 112233
      longueurUtile(unSurDeux(0)) + longueurUtile(unSurDeux(1)) // 010203
    );
  }

  /**
   * Vrai si le mot de passe est à refuser. Plus indulgent que estimer() : un tirage au hasard de huit signes doit passer,
   * même s'il aligne quelques lettres. Seules les suites prononçables d'au moins cinq lettres (un prénom, une ville) comptent moins.
   */
  function tropFacile(mot) {
    const prononcables = (mot.match(/\p{L}{5,}/gu) ?? []).filter(m => {
      const lettres = sansAccents(m), voyelles = lettres.match(/[aeiouyаеёиоуыэюя]/g)?.length ?? 0;
      return voyelles / m.length >= .33 && voyelles / m.length <= .7 && !/[^aeiouyаеёиоуыэюя]{3}/.test(lettres.replace(/[hrl]/g, ''))
        && !/\p{Ll}\p{Lu}{2}|\p{Lu}\p{Ll}\p{Lu}/u.test(m);
    });
    return utileMinimale(mot) - prononcables.join('').length * .6 < 6;
  }

  /** Bits d'un mot de passe tapé à la main. Fait de mots, il n'atteint jamais FORT. */
  function estimer(mot) {
    const utile = utileMinimale(mot);
    // Chinois et japonais : un signe vaut à peu près deux lettres, et un texte assez long pour être « Fort » est une phrase.
    const signes = (mot.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu) ?? []).length;
    if (signes >= mot.length / 2 && signes) return Math.min(FORT - 1, utile * 4);
    const morceaux = mot.normalize('NFC').match(/\p{Lu}?\p{Ll}+|\p{Lu}+/gu) ?? [];
    const lettres = morceaux.filter(m => m.length > 3 || m.length === 3 && LIAISONS.has(m.toLowerCase())).join('').length;
    // Rien que des lettres, sans les majuscules éparpillées d'un tirage au hasard : ce sont sans doute des mots aussi.
    const queDesLettres = /^[\p{L}\p{M}\s_.'-]*$/u.test(mot) && morceaux.join('').length >= morceaux.length * 3;
    const enMots = lettres >= mot.replace(/\s/g, '').length * .6 || queDesLettres;
    if (!enMots) return utile * 3;
    const phrase = morceaux.length > 3 && morceaux.some(m => LIAISONS.has(m.toLowerCase()));
    return Math.min(FORT - 1, Math.floor(utile * (phrase ? 1.5 : 2)));
  }

  return { MOYEN, FORT, estimer, tropFacile };
})();

if (typeof module === 'object') module.exports = Force;
