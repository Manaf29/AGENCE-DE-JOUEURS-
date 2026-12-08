import { init } from './ui.js';

init();

// Mode hors ligne (PWA) : uniquement quand la page est servie en http(s) sur son propre domaine.
// À chaque ouverture, on vérifie s'il existe une nouvelle version ; si oui, on recharge une fois.
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && window.top === window.self) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}
