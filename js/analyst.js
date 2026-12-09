// Cellule d'analyse : données de performance des clients, analyse des offres, détection statistique
// et préparation des négociations. Le meilleur analyste donne la qualité des analyses ;
// chaque analyste en plus ajoute une piste de détection par mois (3 au maximum).
import { SPORTS } from './data.js';
import { money, pct, clamp, monthKey, fmtMonthKey, fmtDate, weightedPick } from './util.js';
import { staffSkill, expectedSalary } from './world.js';
import * as E from './engine.js';
import * as ORG from './org.js';

export const analysts = (S) => E.staffList(S, 'analyst').filter((s) => !s.training);
export function best(S) {
  const l = analysts(S);
  return l.length ? l.reduce((a, b) => (staffSkill(b) > staffSkill(a) ? b : a)) : null;
}
export const skill = (S) => { const b = best(S); return b ? staffSkill(b) : 0; };

// Bruit stable (même valeur à chaque affichage pendant une semaine) : moins l'analyste est bon, plus l'estimation s'écarte
function noise(S, key) {
  let h = S.week * 2654435761;
  for (const ch of String(key)) h = Math.imul(h ^ ch.charCodeAt(0), 2246822519);
  return ((h >>> 0) % 2001) / 1000 - 1; // -1..1
}
export function estValue(S, p) {
  const err = (20 - skill(S)) / 70;
  return Math.round(p.val * (1 + noise(S, p.id) * err) / 10000) * 10000;
}
const avgRating = (p) => (p.st?.m ? p.st.r / p.st.m : null);
const trend = (p) => (p.valM ? p.val / p.valM - 1 : 0);

// ---------- Analyse d'un dossier (affichée dans la carte) ----------
export function offerAnalysis(S, a) {
  const an = best(S);
  if (!an || !['transfer', 'contract', 'renewal', 'sponsor'].includes(a.type)) return null;
  const p = S.players[a.data.pid]; if (!p) return null;
  const L = []; let verdict = '';
  const v = estValue(S, p);
  const club = S.clubs[a.data.buyer || a.data.club || p.club];
  if (a.type === 'transfer' && SPORTS[p.sp].fees) {
    const r = a.data.fee / Math.max(1, v);
    L.push(`Valeur estimée de ${p.n} : ~${money(v)}. L'offre (${money(a.data.fee)}) en représente ${Math.round(r * 100)} %.`);
    verdict = r < 0.85 ? 'offre basse : négocier' : r > 1.15 ? 'très bonne offre' : 'offre correcte';
  }
  if (['transfer', 'contract', 'renewal'].includes(a.type) && club) {
    const ms = expectedSalary(p, club.lg);
    const r = a.data.sal / Math.max(1, ms);
    L.push(`Salaire proposé ${money(a.data.sal)}/an${a.type !== 'contract' && p.sal ? ` (actuel ${money(p.sal)})` : ''}, marché pour son profil dans ce championnat ~${money(ms)}/an (${r > 2 ? 'bien au-dessus' : `${r >= 1 ? '+' : ''}${Math.round((r - 1) * 100)} %`}).`);
    if (!verdict) verdict = r < 0.9 ? 'salaire sous le marché : négocier' : r > 1.1 ? 'bon contrat' : 'contrat correct';
  }
  if (a.type === 'contract' && a.data.bonus != null) {
    const typ = p.sp === 'foot' ? v * 0.18 : a.data.sal * 0.6;
    L.push(`Prime de signature ${money(a.data.bonus)} ; habituel pour ce profil ~${money(typ)}.`);
    if (a.data.bonus < typ * 0.75) verdict = 'prime trop basse : négocier';
  }
  if (a.type === 'transfer' || a.type === 'renewal') {
    if (p.age <= 23 && p.pot - p.ab >= 6) L.push(`${p.age} ans, potentiel nettement au-dessus de son niveau : sa valeur devrait encore monter${a.type === 'transfer' ? ', attendre peut rapporter plus' : ', un contrat court laisse la porte ouverte'}.`);
    else if (p.age >= 29) L.push(`${p.age} ans : sa valeur va baisser dans les prochaines saisons${a.type === 'transfer' ? ', c\'est le bon moment pour vendre' : ', sécuriser un contrat long est intéressant'}.`);
    const t = trend(p);
    if (Math.abs(t) >= 0.08) L.push(`Valeur ${t > 0 ? 'en hausse' : 'en baisse'} de ${Math.abs(Math.round(t * 100))} % depuis le mois dernier.`);
  }
  if (a.type === 'sponsor') {
    const f = E.fameOf(S, p);
    const typ = Math.round((f <= 64 ? 4000 + Math.max(0, f - 52) * 1000 : 15000 * Math.exp((f - 64) / 6.5)) / 1000) * 1000; // montant médian du marché
    L.push(`Notoriété ${Math.round(f)} : un contrat de ce niveau rapporte d'habitude ~${money(typ)}/an.`);
    verdict = a.data.amt < typ * 0.8 ? 'montant bas : négocier' : 'montant correct';
  }
  const ar = avgRating(p);
  if (ar) L.push(`Saison : ${p.st.m} match(s), note moyenne ${ar.toFixed(2)}, forme ${p.form >= 3 ? 'excellente' : p.form >= 0 ? 'correcte' : p.form > -3 ? 'moyenne' : 'mauvaise'}.`);
  return { who: an.n, lines: L, verdict };
}

// ---------- Préparation des négociations ----------
// Bonus de marge obtenue auprès du club ou de la marque, et bonus de talent du négociateur
export const negoRoom = (S) => Math.min(0.05, skill(S) / 400);
export const negoSkill = (S) => Math.min(4, skill(S) / 5);

// ---------- Rapport mensuel de performance (interne) ----------
export function monthly(S, k) {
  const an = best(S);
  const cl = E.clients(S);
  if (an && cl.length) {
    const L = [];
    const line = (p, t) => `• ${p.n} (${SPORTS[p.sp].icon} ${E.clubOf(S, p)?.name || (p.ind ? 'circuit' : 'sans club')}) : ${t}`;
    const hot = cl.filter((p) => p.form >= 3).sort((a, b) => b.form - a.form).slice(0, 5);
    const cold = cl.filter((p) => p.form <= -3).sort((a, b) => a.form - b.form).slice(0, 5);
    const inj = cl.filter((p) => p.inj > 0);
    const up = cl.filter((p) => trend(p) >= 0.08).sort((a, b) => trend(b) - trend(a)).slice(0, 5);
    const down = cl.filter((p) => trend(p) <= -0.08).sort((a, b) => trend(a) - trend(b)).slice(0, 5);
    const sell = cl.filter((p) => SPORTS[p.sp].fees && p.club && !E.transferLocked(S, p) && (p.age >= 28 || (p.cEnd && p.cEnd - S.week < 52)) && p.val >= 500000).sort((a, b) => b.val - a.val).slice(0, 4);
    const ends = cl.filter((p) => p.club && p.cEnd && p.cEnd - S.week <= 26 && p.cEnd > S.week).slice(0, 5);
    const sad = cl.filter((p) => p.sat < 45).slice(0, 5);
    const total = cl.reduce((t, p) => t + estValue(S, p), 0);
    L.push(`Portefeuille : ${cl.length} client(s), valeur estimée ${money(total)}.`);
    if (hot.length) L.push('En grande forme :', ...hot.map((p) => line(p, `forme +${p.form.toFixed(0)}${avgRating(p) ? `, note ${avgRating(p).toFixed(2)}` : ''}`)));
    if (cold.length) L.push('En difficulté :', ...cold.map((p) => line(p, `forme ${p.form.toFixed(0)}${avgRating(p) ? `, note ${avgRating(p).toFixed(2)}` : ''} : à rassurer (un repas avec lui aide)`)));
    if (inj.length) L.push('Blessés :', ...inj.map((p) => line(p, `absent encore ${p.inj} semaine(s)`)));
    if (up.length) L.push('Valeur en hausse :', ...up.map((p) => line(p, `${money(p.valM)} → ${money(p.val)} (+${Math.round(trend(p) * 100)} %)`)));
    if (down.length) L.push('Valeur en baisse :', ...down.map((p) => line(p, `${money(p.valM)} → ${money(p.val)} (${Math.round(trend(p) * 100)} %)`)));
    if (sell.length) L.push('Bon moment pour un transfert :', ...sell.map((p) => line(p, `${p.age} ans, valeur ~${money(estValue(S, p))}${p.cEnd - S.week < 52 ? `, contrat jusqu'au ${fmtDate(p.cEnd)} : sa valeur fondra s'il part libre` : ', au sommet de sa valeur'}`)));
    if (ends.length) L.push('Contrats à prolonger bientôt :', ...ends.map((p) => line(p, `fin le ${fmtDate(p.cEnd)}`)));
    if (sad.length) L.push('Clients mécontents :', ...sad.map((p) => line(p, `satisfaction ${Math.round(p.sat)}/100`)));
    const o = ORG.ensure(S);
    o.reports.unshift({ id: `r${S.week}_an`, w: S.week, read: false, by: an.id, post: 'an', title: `📊 Données de performance · ${fmtMonthKey(k)}`, lines: L });
    if (o.reports.length > 60) o.reports.length = 60;
    E.addNews(S, `📊 ${an.n} a publié le rapport de performance du mois (Entreprise › Organisation › Rapports).`, 'info');
  }
  for (const p of cl) p.valM = p.val;
  detect(S);
}

// ---------- Détection statistique : joueurs sous-cotés ----------
function detect(S) {
  const list = analysts(S);
  if (!list.length) return;
  const n = Math.min(3, list.length);
  const an = best(S);
  for (let i = 0; i < n; i++) {
    const sport = S.agency.divisions[(monthKey(S.week) + i) % S.agency.divisions.length];
    const rep = E.agencyRep(S, sport);
    const pool = Object.values(S.players).filter((p) => p.sp === sport && p.ag !== 'P' && !S.pitches.some((x) => x.pid === p.id)
      && !S.approvals.some((x) => x.data?.pid === p.id) && (!S.known[p.id] || S.week - S.known[p.id].w > 26) && p.ab <= rep + 45 && p.pot >= 50);
    if (!pool.length) continue;
    // Sous-coté : bon potentiel, bonne forme, peu cher, souvent sans agent
    const p = weightedPick(pool, (x) => Math.max(1, x.pot - 48 + (x.form || 0) * 1.5 + (x.st?.m ? (x.st.r / x.st.m - 6.5) * 6 : 0)) * (x.ag ? 1 : 2) * (x.val < 2e6 ? 1.5 : 1) * (1 + staffSkill(an) / 40));
    E.makeReport(S, p, an);
    E.pushReport(S, p, an, false, 'data');
  }
}
