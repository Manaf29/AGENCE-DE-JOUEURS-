import { CURRENCIES } from './data.js';

export const rand = (a, b) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const chance = (p) => Math.random() < p;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
export const sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + f(x), 0);

export function weightedPick(items, weightFn) {
  const weights = items.map(weightFn);
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return pick(items);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) { r -= weights[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
}

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Calendrier : la semaine 0 est le lundi 6 juillet 2026.
const START = Date.UTC(2026, 6, 6);
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MONTHS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const weekDate = (w) => new Date(START + w * 7 * 86400000);
export const weekOfYear = (w) => ((w % 52) + 52) % 52;
export const seasonOf = (w) => 2026 + Math.floor(w / 52);
export const fmtDate = (w) => { const d = weekDate(w); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
export const monthKey = (w) => { const d = weekDate(w); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
export const fmtMonthKey = (k) => `${MONTHS_LONG[k % 12]} ${Math.floor(k / 12)}`;
export const fmtMonthShort = (k) => `${MONTHS[k % 12]} ${String(Math.floor(k / 12)).slice(2)}`;
export const seasonLabel = (w) => { const s = seasonOf(w); return `${s}-${String(s + 1).slice(2)}`; };

let currency = 'EUR';
export const setCurrency = (c) => { currency = CURRENCIES[c] ? c : 'EUR'; };

export function money(eur, opts = {}) {
  const c = CURRENCIES[currency];
  const v = eur * c.rate;
  const sign = v < 0 ? '-' : (opts.plus && v > 0 ? '+' : '');
  const a = Math.abs(v);
  let s;
  if (a >= 1e9) s = (a / 1e9).toFixed(a >= 1e10 ? 1 : 2).replace('.', ',') + ' Md';
  else if (a >= 1e6) s = (a / 1e6).toFixed(a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2).replace('.', ',') + ' M';
  else if (a >= 1e4) s = Math.round(a / 1e3) + ' k';
  else s = Math.round(a).toLocaleString('fr-FR');
  return `${sign}${s} ${c.symbol}`;
}

export const pct = (x, d = 0) => `${(x * 100).toFixed(d).replace('.', ',')} %`;

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
