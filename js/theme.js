'use strict';
// Chargé dans <head> pour poser le thème avant le premier affichage.
(() => {
  const root = document.documentElement;
  const appliquer = () => {
    let saved = null;
    try { saved = localStorage.getItem('theme'); } catch { /* stockage bloqué : on suit le système */ }
    root.classList.toggle('dark', saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
  };
  appliquer();
  // Retour en arrière : la page revient telle quelle, avec le thème d'avant.
  addEventListener('pageshow', ev => { if (ev.persisted) appliquer(); });
  addEventListener('DOMContentLoaded', () => {
    document.getElementById('theme').addEventListener('click', () => {
      const dark = root.classList.toggle('dark');
      try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* tant pis */ }
    });
  });
})();
