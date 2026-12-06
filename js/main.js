import { init } from './ui.js';

init();

// Mode hors ligne (PWA) : uniquement quand la page est servie en http(s) sur son propre domaine
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && window.top === window.self) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
