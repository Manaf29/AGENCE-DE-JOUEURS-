// Saison sportive : calendrier par sport, championnats (classements), coupes et playoffs, trêves internationales.
// Semaine de l'année (wy) : 0 = lundi 6 juillet. Chaque saison dure 52 semaines.
import { NAT_LABEL } from './data.js';
import { rand, randi, chance, clamp, gauss, shuffle, sum, weekOfYear, seasonOf, weekDate } from './util.js';
import { leagueById } from './world.js';

// ---------- Calendrier ----------
// type : mercato | season | cup | final | intl | break | rest | prep | draft
export const CALENDAR = {
  foot: [
    { k: 'mercato_ete', ic: '🔁', name: 'Mercato d\'été', from: 0, to: 8, type: 'mercato', desc: 'Fenêtre des transferts. Fermeture le 1er septembre.' },
    { k: 'prepa', ic: '🏃', name: 'Reprise et matchs amicaux', from: 0, to: 5, type: 'prep', desc: 'Stages de préparation, tournées d\'été.' },
    { k: 'champ', ic: '⚽', name: 'Championnats', from: 6, to: 45, type: 'season', desc: 'Premier League, LaLiga, Serie A, Bundesliga, Ligue 1, Ligue 2, Liga Portugal, Saudi Pro League, MLS, Ligue des clubs africains.' },
    { k: 'intl_sep', ic: '🌍', name: 'Trêve internationale', from: 9, to: 9, type: 'intl', desc: 'Matchs des sélections nationales. Pas de championnat.' },
    { k: 'ldc_ligue', ic: '⭐', name: 'Ligue des champions : phase de ligue', from: 10, to: 29, type: 'cup', desc: '36 clubs, 8 matchs chacun.' },
    { k: 'intl_oct', ic: '🌍', name: 'Trêve internationale', from: 14, to: 14, type: 'intl', desc: 'Matchs des sélections nationales.' },
    { k: 'intl_nov', ic: '🌍', name: 'Trêve internationale', from: 19, to: 19, type: 'intl', desc: 'Matchs des sélections nationales.' },
    { k: 'noel', ic: '🎄', name: 'Trêve hivernale', from: 25, to: 25, type: 'break', desc: 'Pause des fêtes partout sauf en Premier League (Boxing Day).' },
    { k: 'mercato_hiver', ic: '🔁', name: 'Mercato d\'hiver', from: 26, to: 30, type: 'mercato', desc: 'Fenêtre des transferts de janvier. Fermeture début février.' },
    { k: 'ldc_ko', ic: '⭐', name: 'Ligue des champions : phase finale', from: 33, to: 46, type: 'cup', desc: 'Huitièmes, quarts, demi-finales.' },
    { k: 'intl_mar', ic: '🌍', name: 'Trêve internationale', from: 37, to: 37, type: 'intl', desc: 'Matchs des sélections nationales.' },
    { k: 'fin', ic: '🏆', name: 'Dernière journée, sacre des champions', from: 45, to: 45, type: 'final', desc: 'Fin des championnats.' },
    { k: 'ldc_finale', ic: '🏆', name: 'Finale de la Ligue des champions', from: 46, to: 46, type: 'final', desc: 'Fin mai.' },
    { k: 'conges', ic: '🌴', name: 'Congés des joueurs', from: 47, to: 51, type: 'rest', desc: 'Vacances d\'été, sauf internationaux.' },
    { k: 'intl_juin', ic: '🌍', name: 'Matchs internationaux de juin', from: 48, to: 49, type: 'intl', desc: 'Qualifications et Ligue des nations.' },
  ],
  bask: [
    { k: 'fa', ic: '🔁', name: 'Agence libre NBA et marché européen', from: 0, to: 8, type: 'mercato', desc: 'Les joueurs libres signent leurs contrats.' },
    { k: 'summer', ic: '☀️', name: 'NBA Summer League', from: 1, to: 2, type: 'prep', desc: 'Las Vegas : rookies et jeunes joueurs.' },
    { k: 'prep_eu', ic: '🏃', name: 'Préparation (Europe et NBA)', from: 8, to: 13, type: 'prep', desc: 'Camps d\'entraînement et matchs amicaux.' },
    { k: 'bfra', ic: '🇫🇷', name: 'Betclic Élite : saison régulière', from: 12, to: 40, type: 'season', desc: 'Championnat de France.' },
    { k: 'eur', ic: '🏀', name: 'EuroLeague : saison régulière', from: 13, to: 40, type: 'season', desc: '20 clubs, 38 journées.' },
    { k: 'nba', ic: '🏀', name: 'NBA : saison régulière', from: 15, to: 40, type: 'season', desc: '82 matchs par franchise.' },
    { k: 'fiba_nov', ic: '🌍', name: 'Fenêtre FIBA', from: 20, to: 20, type: 'intl', desc: 'Qualifications internationales (sans les joueurs NBA).' },
    { k: 'deadline', ic: '⏰', name: 'Date limite des échanges NBA', from: 30, to: 30, type: 'mercato', desc: 'Dernière semaine pour les échanges entre franchises.' },
    { k: 'allstar', ic: '⭐', name: 'NBA All-Star Game', from: 32, to: 32, type: 'break', desc: 'Pause de la mi-saison.' },
    { k: 'fiba_feb', ic: '🌍', name: 'Fenêtre FIBA', from: 33, to: 33, type: 'intl', desc: 'Qualifications internationales.' },
    { k: 'bal', ic: '🌍', name: 'Basketball Africa League', from: 36, to: 47, type: 'season', desc: 'Phase de groupes puis finale à Kigali.' },
    { k: 'po_eu', ic: '🏆', name: 'Playoffs EuroLeague et Betclic Élite', from: 41, to: 45, type: 'cup', desc: 'Séries éliminatoires.' },
    { k: 'po_nba', ic: '🏆', name: 'Play-in et playoffs NBA', from: 41, to: 47, type: 'cup', desc: 'Les 16 meilleures franchises.' },
    { k: 'ff', ic: '🏆', name: 'Final Four EuroLeague', from: 46, to: 46, type: 'final', desc: 'Demi-finales et finale sur un week-end.' },
    { k: 'finals', ic: '🏆', name: 'Finales NBA', from: 48, to: 49, type: 'final', desc: 'Au meilleur des 7 matchs.' },
    { k: 'draft', ic: '🎓', name: 'Draft NBA', from: 50, to: 50, type: 'draft', desc: '2 tours, 60 choix. Les universitaires deviennent pros.' },
    { k: 'conges', ic: '🌴', name: 'Congés des joueurs', from: 48, to: 51, type: 'rest', desc: 'Vacances (sauf finalistes NBA).' },
  ],
};

export const INTL_WEEKS = { foot: [9, 14, 19, 37, 48], bask: [20, 33] };
const WINTER_BREAK = { ENG: [], GER: [24, 25, 26] };

// Semaines de championnat (saison régulière) par ligue
const SEASON_RANGE = { LPA: [15, 40], BEUR: [13, 40], BFRA: [12, 40], BAFR: [36, 47] };
export function leagueWeeks(lgId) {
  const lg = leagueById[lgId];
  const [a, b] = SEASON_RANGE[lgId] || (lg.sport === 'foot' ? [6, 45] : [12, 40]);
  const off = new Set(lg.sport === 'foot' ? [...INTL_WEEKS.foot, ...(WINTER_BREAK[lgId] || [25])] : (lgId === 'LPA' ? [32] : lgId === 'BAFR' ? [] : INTL_WEEKS.bask));
  const out = [];
  for (let w = a; w <= b; w++) if (!off.has(w)) out.push(w);
  return out;
}
const WEEKS_CACHE = {};
const lgWeeks = (id) => (WEEKS_CACHE[id] = WEEKS_CACHE[id] || leagueWeeks(id));
export const isLeagueWeek = (lgId, w) => lgWeeks(lgId).includes(weekOfYear(w));

export function isWindowOpen(sport, w) {
  const wy = weekOfYear(w);
  if (sport === 'foot') return wy <= 8 || (wy >= 26 && wy <= 30);
  return wy <= 8;
}

// Date réelle d'une semaine de la saison en cours (jour = décalage dans la semaine)
export const seasonBase = (w) => w - weekOfYear(w);
const DAY = 86400000;
export function dayLabel(w, day = 0) {
  const d = new Date(weekDate(w).getTime() + day * DAY);
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}
export function eventDates(S, ev) {
  const base = seasonBase(S.week);
  return { from: base + ev.from, to: base + ev.to, label: ev.from === ev.to ? `sem. du ${dayLabel(base + ev.from)}` : `${dayLabel(base + ev.from)} → ${dayLabel(base + ev.to, ev.type === 'mercato' ? 1 : 6)}` };
}
export function currentEvents(S, sport) {
  const wy = weekOfYear(S.week);
  return CALENDAR[sport].filter((e) => wy >= e.from && wy <= e.to);
}
export function nextEvents(S, sport, n = 3) {
  const wy = weekOfYear(S.week);
  return CALENDAR[sport].filter((e) => e.from > wy).sort((a, b) => a.from - b.from).slice(0, n);
}

// ---------- Forces des équipes ----------
function squads(S) {
  const sq = {};
  for (const p of Object.values(S.players)) if (p.club) (sq[p.club] = sq[p.club] || []).push(p);
  return sq;
}
function strength(list, sport) {
  const n = sport === 'foot' ? 11 : 8;
  const top = list.filter((p) => !p.inj).sort((a, b) => b.ab - a.ab).slice(0, n);
  if (!top.length) return 40;
  return sum(top, (p) => p.ab + p.form * 0.3) / top.length;
}
export function clubStrengths(S) {
  const sq = squads(S);
  const out = {};
  for (const c of Object.values(S.clubs)) out[c.id] = strength(sq[c.id] || [], leagueById[c.lg].sport);
  return out;
}

// ---------- Championnats ----------
// Calendrier aller-retour (méthode du cercle)
function roundRobin(ids) {
  const t = ids.slice();
  if (t.length % 2) t.push(null);
  const n = t.length; const rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs = [];
    for (let i = 0; i < n / 2; i++) { const a = t[i], b = t[n - 1 - i]; if (a && b) pairs.push(r % 2 ? [b, a] : [a, b]); }
    rounds.push(pairs);
    t.splice(1, 0, t.pop());
  }
  return rounds;
}
const ROUNDS_PER_TEAM = { LPA: 82 };
export function resetTables(S) {
  S.tables = {};
  for (const lg of Object.values(leagueById)) {
    const ids = shuffle(Object.values(S.clubs).filter((c) => c.lg === lg.id).map((c) => c.id));
    const rr = roundRobin(ids);
    S.tables[lg.id] = { s: seasonOf(S.week), sched: ids, total: ROUNDS_PER_TEAM[lg.id] || rr.length * 2, played: 0, rows: Object.fromEntries(ids.map((id) => [id, [0, 0, 0, 0, 0, 0, 0]])) };
  }
}
function roundPairs(T, r) {
  const rr = roundRobin(T.sched);
  const cyc = Math.floor(r / rr.length);
  return rr[r % rr.length].map(([a, b]) => (cyc % 2 ? [b, a] : [a, b]));
}
const poisson = (l) => { let k = 0, p = 1; const L = Math.exp(-l); do { k++; p *= Math.random(); } while (p > L); return k - 1; };

// Joue les journées de la semaine. rows : [J, G, N, P, bp, bc, pts]
export function playLeagueWeek(S, str) {
  if (!S.tables) resetTables(S);
  const wy = weekOfYear(S.week);
  for (const [lgId, T] of Object.entries(S.tables)) {
    const W = lgWeeks(lgId);
    const i = W.indexOf(wy);
    if (i < 0) continue;
    const nRounds = Math.floor((i + 1) * T.total / W.length) - Math.floor(i * T.total / W.length);
    const sport = leagueById[lgId].sport;
    for (let k = 0; k < nRounds; k++) {
      for (const [h, a] of roundPairs(T, T.played)) {
        const d = (str[h] || 50) + 1.5 - (str[a] || 50);
        let gh, ga;
        if (sport === 'foot') { gh = poisson(clamp(1.35 * Math.exp(d / 18), 0.2, 4)); ga = poisson(clamp(1.1 * Math.exp(-d / 18), 0.2, 4)); }
        else { gh = Math.round(98 + d * 0.9 + gauss() * 11); ga = Math.round(98 - d * 0.9 + gauss() * 11); if (gh === ga) gh += chance(0.5 + d / 40) ? 3 : -3; }
        const H = T.rows[h], A = T.rows[a];
        if (!H || !A) continue;
        H[0]++; A[0]++; H[4] += gh; H[5] += ga; A[4] += ga; A[5] += gh;
        if (gh > ga) { H[1]++; A[3]++; H[6] += sport === 'foot' ? 3 : 1; }
        else if (gh < ga) { A[1]++; H[3]++; A[6] += sport === 'foot' ? 3 : 1; }
        else { H[2]++; A[2]++; H[6]++; A[6]++; }
      }
      T.played++;
    }
  }
}
export function standings(S, lgId) {
  const T = S.tables?.[lgId];
  if (!T) return [];
  return Object.entries(T.rows).map(([id, r]) => ({ id, r }))
    .sort((x, y) => (leagueById[lgId].sport === 'foot' ? y.r[6] - x.r[6] || (y.r[4] - y.r[5]) - (x.r[4] - x.r[5]) || y.r[4] - x.r[4] : (y.r[1] / Math.max(1, y.r[0])) - (x.r[1] / Math.max(1, x.r[0])) || (y.r[4] - y.r[5]) - (x.r[4] - x.r[5])));
}
export const leaguePos = (S, cid) => { const c = S.clubs[cid]; return standings(S, c.lg).findIndex((x) => x.id === cid) + 1; };

// ---------- Coupes et playoffs ----------
// Chaque compétition : semaine du tirage (seed), puis tours à des semaines données.
const NBA_EAST = ['Atlanta Hawks', 'Boston Celtics', 'Brooklyn Nets', 'Charlotte Hornets', 'Chicago Bulls', 'Cleveland Cavaliers', 'Detroit Pistons', 'Indiana Pacers', 'Miami Heat', 'Milwaukee Bucks', 'New York Knicks', 'Orlando Magic', 'Philadelphia 76ers', 'Toronto Raptors', 'Washington Wizards'];
const top = (S, lgId, n) => standings(S, lgId).slice(0, n).map((x) => x.id);
export const CUPS = [
  { id: 'ucl', title: 'Ligue des champions', sport: 'foot', name: 'Ligue des champions', seed: 32, rounds: [[36, 'Huitièmes de finale'], [41, 'Quarts de finale'], [44, 'Demi-finales'], [46, 'Finale']], bestOf: 2,
    pick: (S, str) => [...top(S, 'ENG', 4), ...top(S, 'ESP', 4), ...top(S, 'ITA', 3), ...top(S, 'GER', 3), ...top(S, 'FRA', 2)].sort((a, b) => str[b] - str[a]).slice(0, 16) },
  { id: 'nba', title: 'Titre NBA', sport: 'bask', name: 'Playoffs NBA', seed: 41, rounds: [[43, 'Premier tour'], [45, 'Demi-finales de conférence'], [47, 'Finales de conférence'], [49, 'Finales NBA']], bestOf: 7,
    pick: (S) => { const st = standings(S, 'LPA').map((x) => x.id); const east = st.filter((id) => NBA_EAST.includes(S.clubs[id].name)).slice(0, 8); const west = st.filter((id) => !NBA_EAST.includes(S.clubs[id].name)).slice(0, 8); return [...east, ...west]; } },
  { id: 'eur', title: 'EuroLeague', sport: 'bask', name: 'EuroLeague', seed: 41, rounds: [[43, 'Playoffs'], [46, 'Final Four : demi-finales'], [46, 'Finale']], bestOf: 5, pick: (S) => top(S, 'BEUR', 8) },
  { id: 'bfra', title: 'Betclic Élite', sport: 'bask', name: 'Betclic Élite (playoffs)', seed: 41, rounds: [[43, 'Quarts de finale'], [44, 'Demi-finales'], [46, 'Finale']], bestOf: 3, pick: (S) => top(S, 'BFRA', 8) },
  { id: 'bal', title: 'Basketball Africa League', sport: 'bask', name: 'Basketball Africa League', seed: 47, rounds: [[48, 'Demi-finales'], [48, 'Finale']], bestOf: 1, pick: (S) => top(S, 'BAFR', 4) },
];

function winTie(a, b, str, bestOf) {
  const d = (str[a] || 50) - (str[b] || 50);
  const p = 1 / (1 + Math.exp(-d / 4));
  const need = Math.ceil(bestOf / 2);
  let wa = 0, wb = 0;
  if (bestOf === 2) { // aller-retour : un vainqueur
    return chance(1 / (1 + Math.exp(-d / 3.2))) ? a : b;
  }
  while (wa < need && wb < need) { if (chance(p)) wa++; else wb++; }
  return wa > wb ? a : b;
}

// Renvoie la liste des événements (texte) à publier
export function runCups(S, str) {
  const wy = weekOfYear(S.week);
  const out = [];
  S.cups = S.cups || {};
  for (const cup of CUPS) {
    if (wy === cup.seed) {
      const alive = cup.pick(S, str);
      // tableau : 1er contre dernier
      S.cups[cup.id] = { s: seasonOf(S.week), alive, stage: 0, out: [] };
      if (cup.id === 'ucl') out.push({ cup, text: `⭐ Tirage de la Ligue des champions : ${alive.length} clubs qualifiés pour les huitièmes, dont ${alive.slice(0, 4).map((id) => S.clubs[id].name).join(', ')}.` });
      if (cup.id === 'nba') out.push({ cup, text: '🏀 Début des playoffs NBA : 8 franchises par conférence.' });
    }
    const C = S.cups[cup.id];
    if (!C || C.s !== seasonOf(S.week)) continue;
    cup.rounds.forEach(([w, label], idx) => {
      if (w !== wy || C.stage !== idx || C.alive.length < 2) return;
      const al = C.alive;
      const next = [];
      if (cup.id === 'nba' && al.length > 2) {
        // par conférence
        const half = al.length / 2;
        for (const conf of [al.slice(0, half), al.slice(half)]) for (let i = 0; i < conf.length / 2; i++) next.push(winTie(conf[i], conf[conf.length - 1 - i], str, cup.bestOf));
      } else for (let i = 0; i < al.length / 2; i++) next.push(winTie(al[i], al[al.length - 1 - i], str, cup.bestOf));
      C.out.push(...al.filter((id) => !next.includes(id)));
      C.alive = next; C.stage = idx + 1;
      if (next.length === 1) {
        const loser = al.find((id) => id !== next[0]);
        C.winner = next[0];
        (S.honours = S.honours || []).unshift({ s: C.s, comp: cup.title, club: next[0], sport: cup.sport });
        out.push({ cup, winner: next[0], text: `🏆 ${S.clubs[next[0]].name} remporte ${cup.id === 'nba' ? 'les Finales NBA' : cup.id === 'ucl' ? 'la Ligue des champions' : cup.name.replace(' (playoffs)', '')} ${seasonLabelS(C.s)} face à ${S.clubs[loser].name} !` });
      } else if (next.length <= 4) out.push({ cup, text: `${cup.id === 'ucl' ? '⭐' : '🏀'} ${cup.name} · ${cup.rounds[idx + 1]?.[1] || 'suite'} : ${next.map((id) => S.clubs[id].name).join(', ')}.` });
    });
  }
  return out;
}
const seasonLabelS = (s) => `${s}-${String(s + 1).slice(2)}`;

// Champions nationaux (fin de saison régulière)
export function crownChampions(S) {
  const wy = weekOfYear(S.week);
  const out = [];
  for (const lgId of Object.keys(S.tables || {})) {
    const W = lgWeeks(lgId);
    if (W[W.length - 1] + 1 !== wy) continue;
    const st = standings(S, lgId);
    if (!st.length) continue;
    const lg = leagueById[lgId];
    const champ = st[0].id;
    // En basket, le titre se joue en playoffs (sauf NBA qui a ses playoffs aussi) : on annonce le 1er de la saison régulière
    if (lg.sport === 'foot') {
      (S.honours = S.honours || []).unshift({ s: S.tables[lgId].s, comp: lg.name, club: champ, sport: lg.sport });
      out.push({ lgId, winner: champ, text: `🏆 ${S.clubs[champ].name} est sacré champion ${lg.name === 'Ligue des clubs africains' ? 'de la Ligue des clubs africains' : `de ${lg.name}`} ${seasonLabelS(S.tables[lgId].s)} (${st[0].r[6]} pts).` });
    } else out.push({ lgId, text: `🏀 Fin de la saison régulière en ${lg.name} : ${S.clubs[champ].name} termine 1er (${st[0].r[1]}-${st[0].r[3]}).` });
  }
  if (S.honours && S.honours.length > 80) S.honours.length = 80;
  return out;
}

// ---------- Sélections nationales ----------
export function isIntlWeek(sport, w) { return INTL_WEEKS[sport].includes(weekOfYear(w)); }
export function callUps(S, sport) {
  const byNat = {};
  for (const p of Object.values(S.players)) {
    if (p.sp !== sport || p.college || p.inj > 0 || !NAT_LABEL[p.nat]) continue;
    if (sport === 'bask' && p.club && S.clubs[p.club].lg === 'LPA' && weekOfYear(S.week) !== 48) continue; // pas de joueurs NBA dans les fenêtres FIBA
    (byNat[p.nat] = byNat[p.nat] || []).push(p);
  }
  const called = [];
  for (const [nat, list] of Object.entries(byNat)) {
    const n = sport === 'foot' ? 23 : 12;
    const sel = list.sort((a, b) => (b.ab + b.form * 0.5) - (a.ab + a.form * 0.5)).slice(0, n);
    const starters = sport === 'foot' ? 11 : 8;
    sel.forEach((p, i) => {
      const games = sport === 'foot' ? 2 : 1;
      let played = 0;
      for (let g = 0; g < games; g++) if (chance(i < starters ? 0.9 : 0.35)) played++;
      const first = !p.intl?.caps;
      p.intl = p.intl || { caps: 0, g: 0, last: 0 };
      p.intl.caps += played; p.intl.last = S.week; p.capsS = (p.capsS || 0) + played;
      if (sport === 'foot' && played) for (let g = 0; g < played; g++) if (chance({ ATT: 0.3, MIL: 0.12, DEF: 0.04, GB: 0 }[p.pos] * p.ab / 75)) p.intl.g++;
      if (chance(0.015)) p.inj = randi(1, 4);
      called.push({ p, first, nat });
    });
  }
  return called;
}

// ---------- Historique des joueurs ----------
// Ligne d'historique : { s: saison, c: club, m, g, a, r, pts, cap }
export function closeStint(S, p, season) {
  const st = p.st || {};
  if (!p.club && !st.m && !p.capsS) return;
  p.hist = p.hist || [];
  p.hist.push({ s: season, c: p.club, m: st.m || 0, g: st.g || 0, a: st.a || 0, r: Math.round((st.r || 0) * 10) / 10, pts: st.pts || 0, cap: p.capsS || 0 });
  if (p.hist.length > 20) p.hist.shift();
  p.st = { m: 0, g: 0, a: 0, r: 0, pts: 0 };
  p.capsS = 0;
}

// Nombre de journées jouées cette semaine par une ligue (0 si pas de match)
export function roundsThisWeek(S, lgId) {
  const T = S.tables?.[lgId];
  const W = lgWeeks(lgId);
  const i = W.indexOf(weekOfYear(S.week));
  if (i < 0 || !T) return 0;
  return Math.floor((i + 1) * T.total / W.length) - Math.floor(i * T.total / W.length);
}
