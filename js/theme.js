'use strict';
// Chargé dans <head> pour poser le thème avant le premier affichage.
// Le thème suit le système. Le bouton ne mémorise un choix que s'il s'en écarte :
// dès que le système rejoint ce choix, le suivi automatique reprend.
(() => {
  const root = document.documentElement;
  const systeme = matchMedia('(prefers-color-scheme: dark)');
  const nom = sombre => sombre ? 'dark' : 'light';
  const memoire = { // le stockage peut être bloqué : on se contente alors du système
    lire() { try { return localStorage.getItem('theme'); } catch { return null; } },
    ecrire(choix) { try { choix ? localStorage.setItem('theme', choix) : localStorage.removeItem('theme'); } catch { /* tant pis */ } }
  };

  function poser(sombre) {
    root.classList.toggle('dark', sombre);
    document.querySelector('meta[name="theme-color"]').content = sombre ? '#0a0f0a' : '#f7fcf7';
    memoire.ecrire(sombre === systeme.matches ? null : nom(sombre));
  }
  const appliquer = () => poser((memoire.lire() ?? nom(systeme.matches)) === 'dark');

  appliquer();
  systeme.addEventListener('change', appliquer);
  addEventListener('pageshow', ev => { if (ev.persisted) appliquer(); }); // retour en arrière
  addEventListener('DOMContentLoaded', () => {
    document.getElementById('theme').addEventListener('click', ev => {
      const basculer = () => poser(!root.classList.contains('dark'));
      if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return basculer();
      const r = ev.currentTarget.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      const rayon = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.classList.add('bascule');
      const vue = document.startViewTransition(basculer);
      vue.ready.then(() => root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${rayon}px at ${x}px ${y}px)`] },
        { duration: 550, easing: 'cubic-bezier(.3, 0, .1, 1)', pseudoElement: '::view-transition-new(root)' }
      )).catch(() => {}); // transition sautée : le thème est posé quand même
      vue.finished.finally(() => root.classList.remove('bascule'));
    });
  });
})();
