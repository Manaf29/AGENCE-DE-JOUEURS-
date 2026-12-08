// Sports individuels : tournois de tennis (classement sur 52 semaines) et combats (boxe, MMA).
import { SPORTS, POS_LABEL, LEAGUES } from './data.js';
import { rand, randi, pick, chance, clamp, gauss, shuffle, sum, weightedPick } from './util.js';
import { fightPurse, BELTS } from './world.js';
import { TENNIS_EVENTS, cyYear } from './season.js';

// ---------- Tennis ----------
export const T_LVL = {
  GS: { pts: 2000, prize: 3.5e6, draw: 64, scale: 3.8, label: 'Grand Chelem' },
  M: { pts: 1000, prize: 1.0e6, draw: 32, scale: 4.4, label: 'Masters 1000' },
  500: { pts: 500, prize: 450000, draw: 32, scale: 4.6, label: 'ATP / WTA 500' },
  250: { pts: 250, prize: 110000, draw: 32, scale: 4.8, label: 'ATP / WTA 250' },
  F: { pts: 1300, prize: 4.5e6, draw: 8, scale: 4.2, label: 'Masters de fin d\'année' },
};
// Index de tour : 0 vainqueur, 1 finaliste, 2 demi, 3 quart, 4 huitième, 5 deuxième tour, 6 premier tour
const R_PRIZE = [1, 0.53, 0.28, 0.15, 0.085, 0.05, 0.03];
const R_PTS = [1, 0.6, 0.36, 0.18, 0.09, 0.045, 0.02];
export const ROUND_NAME = ['vainqueur', 'finaliste', 'demi-finaliste', 'quart de finaliste', 'huitième de finaliste', 'battu au 2e tour', 'battu au 1er tour'];
export const roundName = (p, i) => (p.fem && i >= 5 ? ROUND_NAME[i].replace('battu', 'battue') : ROUND_NAME[i]);

export const rankPts = (p, w) => sum((p.tr || []).filter(([x]) => w - x < 52), ([, v]) => v);
export function updateRankings(S, lgId) {
  const list = Object.values(S.players).filter((p) => p.lg === lgId);
  for (const p of list) { p.tr = (p.tr || []).filter(([x]) => S.week - x < 52); p.rp = rankPts(p, S.week); }
  list.sort((a, b) => b.rp - a.rp || b.ab - a.ab).forEach((p, i) => { p.rank = i + 1; });
  return list;
}
function entrants(list, lvl) {
  const ok = list.filter((p) => !p.inj);
  if (lvl === 'F') return ok.slice(0, 8);
  if (lvl === 'GS') return ok.slice(0, 64);
  if (lvl === 'M') return ok.slice(0, 40).filter((p, i) => i < 6 || chance(0.82)).slice(0, 32);
  if (lvl === '500') return ok.slice(0, 70).filter((p, i) => chance(i < 8 ? 0.45 : 0.6)).slice(0, 32);
  return ok.slice(10, 140).filter(() => chance(0.45)).slice(0, 32);
}
const tScore = (p) => p.ab + p.form * 0.4;

// Joue les tournois de la semaine. Renvoie les résultats { p, ev, idx, prize, pts }
export function playTennisWeek(S, wy) {
  const out = [];
  for (const ev of TENNIS_EVENTS.filter((e) => e.wy === wy)) {
    for (const lgId of ev.c === 'B' ? ['ATP', 'WTA'] : ev.c === 'A' ? ['ATP'] : ['WTA']) {
      if (!LEAGUES.find((l) => l.id === lgId)) continue;
      const L = T_LVL[ev.lvl];
      const ranked = Object.values(S.players).filter((p) => p.lg === lgId).sort((a, b) => (a.rank || 999) - (b.rank || 999));
      let draw = entrants(ranked, ev.lvl);
      if (draw.length < 4) continue;
      const size = draw.length >= 64 ? 64 : draw.length >= 32 ? 32 : draw.length >= 16 ? 16 : 8;
      draw = draw.slice(0, size);
      // Tableau : tête de série 1 contre la dernière place, etc.
      let alive = [];
      for (let i = 0; i < size / 2; i++) alive.push(draw[i], draw[size - 1 - i]);
      const reach = new Map(); // joueur -> index du tour atteint
      const firstIdx = size === 64 ? 6 : size === 32 ? 5 : size === 16 ? 4 : 3;
      let idx = firstIdx;
      while (alive.length > 1) {
        const next = [];
        for (let i = 0; i < alive.length; i += 2) {
          const a = alive[i], b = alive[i + 1];
          const pa = 1 / (1 + Math.exp(-(tScore(a) - tScore(b)) / L.scale));
          const [w, l] = chance(pa) ? [a, b] : [b, a];
          a.st.m++; b.st.m++; w.st.g++;
          reach.set(l, idx);
          w.form = clamp(w.form + 0.25, -10, 10); l.form = clamp(l.form - 0.1, -10, 10);
          if (chance(0.0025)) l.inj = randi(1, 6);
          next.push(w);
        }
        alive = next; idx--;
      }
      reach.set(alive[0], 0);
      alive[0].st.a++;
      const year = cyYear('tennis', S.week);
      if (ev.lvl === 'GS' || ev.lvl === 'F') {
        const champ = alive[0];
        (S.honours = S.honours || []).unshift({ s: year, cy: true, comp: `${ev.name} (${lgId === 'ATP' ? 'messieurs' : 'dames'})`, pid: champ.id, who: champ.n, sport: 'tennis' });
        (champ.titles = champ.titles || []).push(`${ev.name} ${year}`);
      } else if (alive[0].ag === 'P') (alive[0].titles = alive[0].titles || []).push(`${ev.name} ${year}`);
      for (const [p, i] of reach) {
        const prize = Math.round(L.prize * R_PRIZE[i] * (lgId === 'WTA' && ev.lvl !== 'GS' ? 0.9 : 1));
        const pts = Math.round(L.pts * R_PTS[i]);
        p.st.e = (p.st.e || 0) + prize;
        p.tr = p.tr || []; p.tr.push([S.week, pts]);
        out.push({ p, ev, lgId, idx: i, prize, pts, winner: alive[0] });
      }
    }
  }
  for (const lgId of ['ATP', 'WTA']) updateRankings(S, lgId);
  return out;
}

// ---------- Combats ----------
export const VENUES = {
  boxe: ['Las Vegas (T-Mobile Arena)', 'Londres (Wembley)', 'Riyad (Kingdom Arena)', 'New York (Madison Square Garden)', 'Tokyo (Ariake Arena)', 'Paris (Accor Arena)', 'Manchester (AO Arena)', 'Los Angeles (Crypto.com Arena)', 'Cardiff (Principality Stadium)', 'Monterrey (Arena Monterrey)'],
  mma: ['Las Vegas (UFC Apex)', 'Las Vegas (T-Mobile Arena)', 'Abu Dhabi (Etihad Arena)', 'Paris (Accor Arena)', 'Londres (O2 Arena)', 'Rio de Janeiro (Farmasi Arena)', 'Perth (RAC Arena)', 'New York (Madison Square Garden)', 'Riyad (ANB Arena)', 'Toronto (Scotiabank Arena)'],
};
const REST = { boxe: 16, mma: 12 };
export const fightScore = (p) => p.ab + p.form * 0.5 + (p.belts?.length ? 3 : 0) + clamp(((p.rec?.w || 0) - (p.rec?.l || 0)) / 10, -2, 3);
export function classRanking(S, sport, cls) {
  return Object.values(S.players).filter((p) => p.sp === sport && p.pos === cls).sort((a, b) => fightScore(b) - fightScore(a));
}
export function updateFightRankings(S, sport) {
  for (const cls of LEAGUES.find((l) => l.sport === sport)?.classes || []) classRanking(S, sport, cls).forEach((p, i) => { p.rank = i + 1; });
}
const free = (S, p) => !p.fight && !p.inj && S.week - (p.lastFight ?? -99) >= REST[p.sp] && !p.retiring;
// Adversaire proche au classement, libre
export function findOpponent(S, p, opts = {}) {
  const list = classRanking(S, p.sp, p.pos);
  const i = list.indexOf(p);
  const cands = list.filter((o, j) => o !== p && free(S, o) && Math.abs(j - i) <= (opts.wide ? 6 : 4) && !(opts.notClient && o.ag === 'P') && (p.sp !== 'mma' || o.org === p.org || chance(0.15)));
  if (!cands.length) return null;
  // Le champion défend contre le meilleur prétendant libre
  if (p.belts?.length) return cands.sort((a, b) => fightScore(b) - fightScore(a))[0];
  return weightedPick(cands, (o) => 1 / (1 + Math.abs(list.indexOf(o) - i)));
}
// Conditions d'un combat proposé à notre client
export function fightTerms(S, p, opp) {
  const title = (p.belts?.length && opp.rank <= 5) || (opp.belts?.length && (p.rank || 99) <= 4);
  const belts = title ? [...(p.belts || []), ...(opp.belts || [])].filter((b, i, a) => a.indexOf(b) === i) : [];
  const riyadh = p.sp === 'boxe' && (p.ab >= 82 || opp.ab >= 84) && chance(0.25);
  const promoter = p.sp === 'mma' ? p.org : riyadh ? 'Riyadh Season' : pick([p.org, opp.org, p.org].filter(Boolean));
  const star = Math.max(p.ab, opp.ab) >= 88 ? 1.25 : 1;
  const purse = Math.round(fightPurse(p) * (title ? 1.8 : 1) * (opp.ab > p.ab ? 1.15 : 0.95) * (riyadh ? 1.6 : 1) * star * rand(0.85, 1.15) / 1000) * 1000;
  const bonus = p.sp === 'mma' ? Math.round(purse * (p.org === 'UFC' ? 1 : 0.5) / 1000) * 1000 : 0;
  const ev = p.sp === 'mma' ? (p.org === 'UFC' ? (title || p.ab >= 84 ? `UFC ${325 + Math.floor(S.week / 3)}` : 'UFC Fight Night') : `${p.org} ${randi(10, 99)}`) : `${promoter} : ${p.n.split(' ').pop()} vs ${opp.n.split(' ').pop()}`;
  return { purse, bonus, title: !!title, belts, promoter, ev, venue: pick(riyadh ? ['Riyad (Kingdom Arena)'] : VENUES[p.sp]), w: S.week + randi(6, 10) };
}
export function scheduleFight(S, p, opp, t) {
  p.fight = { w: t.w, opp: opp.id, purse: t.purse, bonus: t.bonus, title: t.title, belts: t.belts, ev: t.ev, venue: t.venue, home: true };
  opp.fight = { w: t.w, opp: p.id, purse: Math.round(fightPurse(opp) * (t.title ? 1.8 : 1)), bonus: 0, title: t.title, belts: t.belts, ev: t.ev, venue: t.venue, home: false };
}

// Semaine de combats : matchmaking des autres combattants et résultats. Renvoie { results, wantOffer }
export function playCombatWeek(S, sport) {
  const all = Object.values(S.players).filter((p) => p.sp === sport);
  const results = [];
  // 1. Combats programmés cette semaine
  for (const p of all) {
    if (!p.fight || !p.fight.home || p.fight.w > S.week) continue;
    const o = S.players[p.fight.opp];
    if (!o || o.inj || p.inj) { // combat annulé (blessure)
      results.push({ cancelled: true, a: p, b: o, f: p.fight });
      if (o) o.fight = null;
      p.fight = null; continue;
    }
    results.push(resolveFight(S, p, o));
  }
  // 2. Matchmaking (hors clients de l'agence : leurs combats passent par vos dossiers)
  const wantOffer = [];
  for (const p of shuffle(all)) {
    if (!free(S, p)) continue;
    if (p.ag === 'P') { if (chance(0.12)) wantOffer.push(p); continue; }
    if (!chance(p.belts?.length ? 0.14 : 0.07)) continue;
    const o = findOpponent(S, p, { notClient: true });
    if (!o) continue;
    scheduleFight(S, p, o, fightTerms(S, p, o));
  }
  if (S.week % 4 === 0) updateFightRankings(S, sport);
  return { results, wantOffer };
}

function resolveFight(S, a, b) {
  const f = a.fight;
  const sa = fightScore(a) + gauss() * 1.5, sb = fightScore(b) + gauss() * 1.5;
  const pa = 1 / (1 + Math.exp(-(sa - sb) / 4.5));
  const draw = a.sp === 'boxe' && chance(0.03);
  const [w, l] = chance(pa) ? [a, b] : [b, a];
  const ko = !draw && chance(a.sp === 'boxe' ? 0.45 : 0.55);
  const method = draw ? 'match nul' : ko ? (a.sp === 'mma' && chance(0.4) ? 'soumission' : 'KO') : 'décision';
  for (const p of [a, b]) { p.rec = p.rec || { w: 0, l: 0, d: 0, ko: 0 }; p.st.m++; p.lastFight = S.week; }
  let beltsWon = [];
  if (draw) { a.rec.d++; b.rec.d++; }
  else {
    w.rec.w++; l.rec.l++; w.st.g++; if (ko) { w.rec.ko++; w.st.a++; }
    w.form = clamp(w.form + 3, -10, 10); l.form = clamp(l.form - 3, -10, 10);
    if (f.title) {
      beltsWon = (l.belts || []).filter((x) => f.belts.includes(x));
      l.belts = (l.belts || []).filter((x) => !beltsWon.includes(x));
      // Ceinture vacante en jeu : le vainqueur la prend
      const held = new Set(Object.values(S.players).filter((p) => p.sp === a.sp && p.pos === a.pos).flatMap((p) => p.belts || []));
      for (const x of f.belts) if (!held.has(x) && !beltsWon.includes(x) && !(w.belts || []).includes(x)) beltsWon.push(x);
      w.belts = [...new Set([...(w.belts || []), ...beltsWon])];
    }
    if (ko) l.inj = randi(4, 10); else if (chance(0.25)) l.inj = randi(1, 4);
    if (chance(0.15)) w.inj = randi(1, 3);
  }
  // Bourses
  const ea = a.fight.purse + (w === a && !draw ? a.fight.bonus : 0);
  const eb = b.fight.purse + (w === b && !draw ? b.fight.bonus : 0);
  a.st.e = (a.st.e || 0) + ea; b.st.e = (b.st.e || 0) + eb;
  const res = { a, b, w: draw ? null : w, l: draw ? null : l, method, f, beltsWon, earn: { [a.id]: ea, [b.id]: eb } };
  if (beltsWon.length) {
    const year = cyYear(a.sp, S.week);
    (S.honours = S.honours || []).unshift({ s: year, cy: true, comp: `Ceinture ${beltsWon.join(' / ')} · ${POS_LABEL[a.pos]}`, pid: w.id, who: w.n, sport: a.sp });
    (w.titles = w.titles || []).push(`Champion ${beltsWon.join('/')} ${POS_LABEL[a.pos].toLowerCase()} (${year})`);
  }
  a.fight = null; b.fight = null;
  return res;
}

// Entretien hebdomadaire des sportifs individuels : blessures, forme
export function weeklyIndividuals(S) {
  for (const p of Object.values(S.players)) {
    if (p.club) continue;
    if (p.inj > 0) p.inj--;
    p.form = clamp(p.form * 0.9 + gauss() * 0.8, -10, 10);
  }
}
export const recText = (p) => (p.rec ? `${p.rec.w}-${p.rec.l}${p.rec.d ? `-${p.rec.d}` : ''} (${p.rec.ko} KO)` : '');
export const isCombat = (sp) => !!SPORTS[sp]?.combat;
export { BELTS };
