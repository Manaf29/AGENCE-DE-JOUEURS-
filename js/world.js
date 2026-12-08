// Génération du monde : ligues, clubs, joueurs, circuits individuels, agences rivales, staff.
import { NAMES, NAME_ALIAS, FEMALE, LEAGUES, POS, POS_WEIGHT, RIVAL_NAMES, CITIES, ROLES, GOALS, PERSONALITIES, DIFFICULTIES, COMMISSION_RULES, SPORTS, SPORT_IDS } from './data.js';
import { rand, randi, pick, chance, clamp, gauss, weightedPick, shuffle, weekOfYear } from './util.js';

export const leagueById = Object.fromEntries(LEAGUES.map((l) => [l.id, l]));
export const DEFAULT_LG = { foot: 'FRA2', bask: 'BEUR', nfl: 'NFL', mlb: 'MLB', auto: 'F2', tennis: 'ATP', boxe: 'BOX', mma: 'MMA' };

export function nextId(S, prefix) { S.seq = (S.seq || 0) + 1; return prefix + S.seq.toString(36); }

const AFR_NATS = ['TGO', 'CIV', 'SEN', 'NGA', 'GHA', 'CMR'];
function natFor(league, sport) {
  const n = league.nat;
  const r = Math.random();
  if (league.id === 'AFR' || league.id === 'BAFR') return pick(AFR_NATS);
  if (sport === 'nfl') return r < 0.94 ? 'USA' : pick(['CAN', 'NGA', 'AUS', 'GER', 'GBR', 'GHA']);
  if (sport === 'mlb') return r < 0.68 ? 'USA' : weightedPick(['DOM', 'VEN', 'CUB', 'PUR', 'JPN', 'MEX', 'CAN', 'COL', 'KOR', 'PAN'], (x) => ({ DOM: 10, VEN: 7, CUB: 2, PUR: 2, JPN: 2, MEX: 2 }[x] || 1));
  if (sport === 'auto') return pick(['GBR', 'FRA', 'ITA', 'GER', 'NED', 'ESP', 'BRA', 'USA', 'JPN', 'AUS', 'BEL', 'MEX', 'IND', 'SUI', 'ARG', 'NZL', 'CHN']);
  if (sport === 'tennis') return weightedPick(['ESP', 'FRA', 'ITA', 'USA', 'GER', 'RUS', 'CZE', 'ARG', 'AUS', 'GBR', 'SRB', 'CAN', 'POL', 'JPN', 'BRA', 'CHI', 'NED', 'BEL', 'UKR', 'CHN', 'KAZ', 'TUN', 'MAR'], (x) => ({ ESP: 4, FRA: 4, ITA: 4, USA: 5, RUS: 3, CZE: 3 }[x] || 1.5));
  if (sport === 'boxe') return weightedPick(['USA', 'MEX', 'GBR', 'JPN', 'CUB', 'PUR', 'UKR', 'KAZ', 'RUS', 'PHI', 'ARG', 'FRA', 'GHA', 'NGA', 'CMR', 'AUS', 'DOM', 'UZB', 'COL'], (x) => ({ USA: 5, MEX: 5, GBR: 4, JPN: 2 }[x] || 1.2));
  if (sport === 'mma') return weightedPick(['USA', 'BRA', 'RUS', 'GBR', 'FRA', 'POL', 'AUS', 'GEO', 'KAZ', 'NGA', 'CMR', 'MEX', 'IRL', 'NZL', 'JPN', 'CHN', 'KOR', 'SWE', 'NED'], (x) => ({ USA: 5, BRA: 4, RUS: 4, GBR: 2, FRA: 2 }[x] || 1));
  if (sport === 'bask') {
    if (league.id === 'LPA') return weightedPick(['USA', 'FRA', 'SRB', 'NGA', 'CMR', 'ESP', 'SEN', 'GER'], (x) => (x === 'USA' ? 22 : 1));
    if (league.id === 'BEUR') return pick(['SRB', 'ESP', 'FRA', 'ITA', 'GER', 'USA', 'USA', 'SEN', 'NGA']);
    return weightedPick(['FRA', 'USA', 'SEN', 'CIV', 'CMR', 'TGO'], (x) => (x === 'FRA' ? 6 : 1));
  }
  // Football : majorité locale, beaucoup d'Africains et de Brésiliens en Europe
  if (n === 'KSA') return r < 0.6 ? 'KSA' : pick(['BRA', 'SEN', 'NGA', 'FRA', 'POR', 'ESP', 'CIV']);
  if (n === 'USA') return r < 0.6 ? 'USA' : pick(['BRA', 'ENG', 'GHA', 'NGA', 'ESP', 'FRA']);
  if (r < 0.55) return n;
  if (r < 0.78) return pick(AFR_NATS);
  if (r < 0.88) return 'BRA';
  return pick(['FRA', 'ESP', 'ENG', 'ITA', 'GER', 'POR']);
}

export function makeName(nat, female = false) {
  const key = NAMES[nat] ? nat : NAME_ALIAS[nat] || 'FRA';
  const pool = NAMES[key] || NAMES.FRA;
  const first = female ? pick(FEMALE[key] || FEMALE[NAME_ALIAS[key]] || FEMALE.def) : pick(pool.f);
  return `${first} ${pick(pool.l)}`;
}

// --- Valeurs économiques ---
// Bourse d'un combat (sans prime) selon le niveau du combattant
export function fightPurse(p) {
  if (p.sp === 'boxe') return Math.round(12000 * Math.exp((p.ab - 55) / 5.3) / 1000) * 1000;
  return Math.round(12000 * Math.exp((p.ab - 55) / 9) / 1000) * 1000;
}
// Gains annuels attendus d'un sportif individuel (tournois ou combats)
export function expectedEarnings(p) {
  if (p.sp === 'tennis') return Math.round(30000 * Math.exp((p.ab - 55) / 6));
  if (p.sp === 'boxe') return fightPurse(p) * 2;
  if (p.sp === 'mma') return Math.round(fightPurse(p) * 2.5 * 1.4);
  return 0;
}
export function marketValue(p, S) {
  const lg = p.club ? leagueById[S.clubs[p.club]?.lg] : null;
  const ageF = p.age <= 21 ? 1.25 + (p.pot - p.ab) / 40 : p.age <= 27 ? 1.1 : p.age <= 30 ? 0.85 : p.age <= 32 ? 0.55 : 0.3;
  const formF = 1 + p.form / 40;
  if (p.sp === 'foot') {
    const lgF = lg ? 0.7 + lg.wealth * 0.25 : 0.6;
    let v = 250000 * Math.exp((p.ab - 50) / 6.5) * ageF * formF * lgF;
    if (p.inj > 8) v *= 0.8;
    return Math.max(10000, Math.round(v / 1000) * 1000);
  }
  // Autres sports : la "valeur" correspond aux revenus qu'il peut obtenir sur 3 ans
  const base = SPORTS[p.sp]?.ind ? expectedEarnings(p) : expectedSalary(p, lg?.id || (p.sp === 'auto' && p.ab >= 76 ? 'F1' : DEFAULT_LG[p.sp]));
  return Math.max(15000, Math.round(base * 3 * ageF * formF / 1000) * 1000);
}

const NFL_POS_F = { QB: 1.7, RB: 0.7, WR: 1.05, TE: 0.85, OL: 1, DL: 1.05, LB: 0.9, CB: 1, S: 0.85, K: 0.35 };
// Salaire annuel attendu d'un joueur dans une ligue donnée
export function expectedSalary(p, lgId) {
  const lg = leagueById[lgId];
  const k = (v) => Math.round(v / 1000) * 1000;
  switch (p.sp) {
    case 'foot': return k(60000 * Math.exp((p.ab - 50) / 9.5) * (lg ? lg.wealth : 0.3));
    case 'nfl': return k(clamp(0.95e6 * Math.exp((p.ab - 55) / 9) * (NFL_POS_F[p.pos] || 1), 840000, 60e6) * (lg ? 1 : 0.3));
    case 'mlb': return k(clamp(0.76e6 * Math.exp((p.ab - 55) / 8.5), 760000, 70e6) * (lg ? 1 : 0.3));
    case 'auto': return lgId === 'F1' ? k(clamp(0.8e6 * Math.exp((p.ab - 75) / 5), 800000, 55e6)) : k(clamp(40000 * Math.exp((p.ab - 60) / 10), 20000, 300000));
    case 'bask': {
      const base = lgId === 'LPA' ? 1150000 * Math.exp((p.ab - 55) / 11) : 900000 * Math.exp((p.ab - 55) / 11);
      return k(Math.min(lgId === 'LPA' ? 55000000 : 6000000, base * (lg ? (lgId === 'LPA' ? 1 : lg.wealth * 6) : 0.3)));
    }
    default: return 0;
  }
}

// Fin de contrat : en sport auto, les contrats se terminent après le dernier Grand Prix (semaine 23)
export function seasonEndWeek(S, years) {
  const w = S.week || 0;
  let end = w - weekOfYear(w) + 23;
  if (end <= w) end += 52;
  return end + (years - 1) * 52;
}

function genPlayer(S, sport, lg, clubId, levelCenter, opts = {}) {
  const nat = opts.nat || natFor(lg, sport);
  const age = opts.age || clamp(Math.round(17 + Math.abs(gauss()) * 6 + rand(0, 6) + (sport === 'auto' ? 2 : sport === 'boxe' || sport === 'mma' ? 4 : 0)), 17, 37);
  let ab = clamp(Math.round(levelCenter + gauss() * 6 + (age < 21 ? -(21 - age) * 2.2 : 0) + (age > 31 ? -(age - 31) * 1.2 : 0)), 25, 96);
  const growth = age < 24 ? Math.max(0, Math.round(Math.abs(gauss()) * 12 + (24 - age) * 1.3)) : 0;
  const pot = clamp(ab + growth, ab, 99);
  const pos = opts.pos || (POS_WEIGHT[sport] ? weightedPick(POS[sport], (x) => POS_WEIGHT[sport][x]) : pick(POS[sport]));
  const p = {
    id: nextId(S, 'p'), n: makeName(nat, opts.female), nat, age, sp: sport, pos,
    club: clubId, ab, pot, form: 0, inj: 0, val: 0, sal: 0, cEnd: 0,
    ag: null, mand: null, sat: randi(55, 75), st: { m: 0, g: 0, a: 0, r: 0, pts: 0 },
    pers: weightedPick(Object.keys(PERSONALITIES), (k) => (k === 'pro' ? 4 : k === 'flambeur' || k === 'caractériel' ? 1 : 2)),
    goal: pick(Object.keys(GOALS)), spons: [], fame: 0,
  };
  if (sport === 'foot' && p.pos === 'GB' && chance(0.5)) p.pos = pick(['DEF', 'MIL', 'ATT']); // moins de gardiens
  if (SPORTS[sport].ind) {
    p.ind = true; p.lg = lg.id; p.st.e = 0;
    if (opts.female) p.fem = true;
    if (SPORTS[sport].combat) {
      p.org = opts.org || (sport === 'mma' ? weightedPick(lg.orgs, (o) => (o === 'UFC' ? (ab >= 72 ? 3 : 0.6) : 1)) : pick(lg.orgs.filter((o) => o !== 'Riyadh Season')));
      const fights = clamp(Math.round((age - 19) * rand(1.6, 2.6)), 2, 45);
      const wr = clamp(0.72 + (ab - 70) / 28, 0.5, 0.99);
      const w = Math.round(fights * wr);
      p.rec = { w, l: fights - w, d: sport === 'boxe' && chance(0.3) ? randi(1, 2) : 0, ko: Math.round(w * rand(0.4, 0.75)) };
      p.belts = []; p.lastFight = -randi(2, 20);
    } else p.tr = [];
    p.val = marketValue(p, S);
    return p;
  }
  p.sal = clubId ? Math.round(expectedSalary(p, lg.id) * rand(0.75, 1.2) / 1000) * 1000 : 0;
  p.cEnd = clubId ? (sport === 'auto' ? seasonEndWeek(S, randi(1, 3)) : randi(4, 52 * 4)) : 0;
  p.val = marketValue(p, S);
  return p;
}

function parseReal(str) {
  const [main, org] = str.split('@');
  const [n, pos, by, nat, abS] = main.split('|').map((x) => x.trim());
  return { n, pos, by: Number(by), nat, ab: Number(abS), org: org?.trim() };
}
function realPlayer(S, str, lg, clubId) {
  const r = parseReal(str);
  if (!r.n || !r.ab) return null; // niveau 0 = joueur parti ailleurs (doublon ignoré)
  const age = clamp(2026 - r.by, 16, 44);
  const growth = age < 24 ? Math.round((24 - age) * rand(0.8, 1.8) + rand(0, 4)) : age < 27 ? randi(0, 2) : 0;
  const p = genPlayer(S, lg.sport, lg, clubId, r.ab, { nat: r.nat, age, pos: r.pos, org: r.org, female: lg.female });
  Object.assign(p, { n: r.n, pos: r.pos, ab: r.ab, pot: clamp(r.ab + growth, r.ab, 99), real: true });
  if (p.ind) { p.val = marketValue(p, S); return p; }
  p.sal = Math.round(expectedSalary(p, lg.id) * rand(0.85, 1.2) / 1000) * 1000;
  p.val = marketValue(p, S);
  return p;
}

// Crée les clubs et joueurs des ligues données (utilisé pour une nouvelle partie et pour ajouter des sports aux anciennes sauvegardes)
export function buildLeagues(S, leagues) {
  const created = [];
  for (const lg of leagues) {
    if (lg.ind) { created.push(...buildCircuit(S, lg)); continue; }
    for (const [name, rep, roster, conf] of lg.clubs) {
      const id = nextId(S, 'c');
      S.clubs[id] = { id, name, lg: lg.id, rep, rel: 0, ...(conf ? { conf } : {}) };
      let count = 0;
      for (const str of (roster || '').split(';').filter(Boolean)) {
        const p = realPlayer(S, str, lg, id);
        if (p) { S.players[p.id] = p; created.push(p); count++; }
      }
      // Compléter l'effectif avec des joueurs générés (remplaçants, jeunes)
      const level = lg.level + (rep - lg.level) * 0.6 - 4;
      for (let k = count; k < (lg.squad || SPORTS[lg.sport].squad); k++) {
        const p = genPlayer(S, lg.sport, lg, id, lg.sport === 'auto' ? rep - 6 : level);
        S.players[p.id] = p; created.push(p);
      }
    }
    for (const str of (lg.free || '').split(';').filter(Boolean)) {
      const p = realPlayer(S, str, lg, null);
      if (p) { p.sal = 0; S.players[p.id] = p; created.push(p); }
    }
  }
  return created;
}

// Circuit individuel : joueurs réels + joueurs générés, classement initial, ceintures
function buildCircuit(S, lg) {
  const out = [];
  for (const str of lg.players.split(';').filter(Boolean)) { const p = realPlayer(S, str, lg, null); if (p) { S.players[p.id] = p; out.push(p); } }
  if (lg.classes) {
    for (const cls of lg.classes) {
      const have = out.filter((p) => p.pos === cls).length;
      for (let k = have; k < lg.size; k++) { const p = genPlayer(S, lg.sport, lg, null, lg.level - 2 - k * 0.6, { pos: cls }); S.players[p.id] = p; out.push(p); }
    }
    awardInitialBelts(S, lg, out);
  } else {
    for (let k = out.length; k < lg.size; k++) { const p = genPlayer(S, lg.sport, lg, null, 74 - k * 0.12, { pos: lg.pos, female: lg.female }); S.players[p.id] = p; out.push(p); }
    seedTennisRanking(S, out);
  }
  return out;
}
export function seedTennisRanking(S, list) {
  const w = S.week || 0;
  list.sort((a, b) => b.ab - a.ab).forEach((p, r) => {
    const pts = 9500 * Math.exp(-r / 6) + 2600 * Math.exp(-r / 45) + 350 + gauss() * 40;
    p.tr = Array.from({ length: 16 }, (_, i) => [w - 1 - i * 3, Math.round(pts / 16)]);
    p.rank = r + 1;
  });
}
export const BELTS = { boxe: ['WBC', 'WBA', 'IBF', 'WBO'], mma: ['UFC', 'PFL'] };
function awardInitialBelts(S, lg, list) {
  for (const cls of lg.classes) {
    const sorted = list.filter((p) => p.pos === cls).sort((a, b) => b.ab - a.ab);
    if (lg.sport === 'boxe') {
      const [a, b, c] = sorted;
      if (a) a.belts.push('WBC', 'WBA');
      if (b && b.ab >= 82) b.belts.push('IBF'); else if (a) a.belts.push('IBF');
      if (c && c.ab >= 82) c.belts.push('WBO'); else if (a) a.belts.push('WBO');
    } else {
      const ufc = sorted.find((p) => p.org === 'UFC'); if (ufc) ufc.belts.push('UFC');
      const pfl = sorted.find((p) => p.org === 'PFL'); if (pfl) pfl.belts.push('PFL');
    }
  }
}

export function generateWorld(S) {
  S.clubs = {}; S.players = {};
  buildLeagues(S, LEAGUES);
  genFreePool(S, SPORT_IDS);
}
// Agents libres et jeunes sans club (vivier pour la détection) + prospects universitaires
export function genFreePool(S, sports) {
  const team = LEAGUES.filter((l) => !l.ind && sports.includes(l.sport) && l.id !== 'F1');
  for (let k = 0; k < (sports.includes('foot') ? 90 : 25 * sports.length); k++) {
    const lg = weightedPick(team, (l) => (l.sport === 'foot' ? 2 : l.sport === 'auto' ? 0.3 : 1));
    if (!lg) break;
    const p = genPlayer(S, lg.sport, lg, null, lg.level - 8, { age: randi(17, 23) });
    S.players[p.id] = p;
  }
  for (const sp of sports) if (SPORTS[sp].draft) for (let k = 0; k < SPORTS[sp].draft.n; k++) genCollegeProspect(S, sp);
}

export function genCollegeProspect(S, sport = 'bask') {
  const lg = leagueById[SPORTS[sport].draft.lg];
  const cfg = { bask: [19, 22, 52, ['USA', 'FRA', 'SEN', 'NGA', 'CMR', 'SRB']], nfl: [21, 23, 56, ['USA', 'CAN', 'NGA', 'AUS', 'GER']], mlb: [18, 22, 50, ['USA', 'DOM', 'VEN', 'CUB', 'PUR', 'JPN']] }[sport];
  const p = genPlayer(S, sport, lg, null, cfg[2], { age: randi(cfg[0], cfg[1]), nat: weightedPick(cfg[3], (x) => (x === 'USA' ? 10 : 1)) });
  p.pot = clamp(p.ab + randi(6, 28), p.ab, 97);
  p.college = true;
  p.val = marketValue(p, S);
  S.players[p.id] = p;
  return p;
}

export function genYouth(S, lgId, clubId, pos) {
  const lg = leagueById[lgId];
  if (lg.ind) {
    const p = genPlayer(S, lg.sport, lg, null, lg.level - 12, { age: randi(17, 20), pos: pos || lg.pos || pick(lg.classes), female: lg.female });
    p.pot = clamp(p.ab + randi(8, 30), p.ab, 97);
    if (p.rec) p.rec = { w: randi(0, 6), l: randi(0, 1), d: 0, ko: 0 };
    S.players[p.id] = p;
    return p;
  }
  const p = genPlayer(S, lg.sport, lg, clubId, lg.sport === 'auto' ? lg.level - 4 : lg.level - 6, { age: lg.sport === 'auto' ? randi(18, 22) : randi(17, 19) });
  S.players[p.id] = p;
  return p;
}

// --- Agences rivales ---
const RIVAL_FOCUS = [[/Hoops|Court|Westside|Diamond Court/, 'bask'], [/Gridiron|Touchdown/, 'nfl'], [/Bullpen|Home Run/, 'mlb'], [/Paddock|Pole Position/, 'auto'], [/Baseline|Chelem/, 'tennis'], [/Knockout|Ringside/, 'boxe'], [/Cage|Fight Capital/, 'mma']];
export function rivalFocus(name) {
  for (const [re, sp] of RIVAL_FOCUS) if (re.test(name)) return sp;
  return null;
}
export function generateRivals(S) {
  S.rivals = {};
  RIVAL_NAMES.forEach((name, i) => {
    const id = 'r' + i;
    const big = i < 6;
    const city = pick(CITIES);
    const focus = rivalFocus(name) || weightedPick(SPORT_IDS, (s) => ({ foot: 8, bask: 3, nfl: 2, mlb: 2, tennis: 1.5, auto: 1, boxe: 1, mma: 1 }[s]));
    const base = big ? randi(70, 92) : clamp(Math.round(30 + Math.abs(gauss()) * 22), 15, 80);
    const rep = {};
    for (const sp of SPORT_IDS) rep[sp] = sp === focus ? base : Math.round(base * rand(big ? 0.3 : 0.1, 0.7));
    S.rivals[id] = { id, name, city: city.id, rep, rev: 0, cash: base * 50000, alive: true, aggr: rand(0.3, 1) };
  });
  assignRivalAgents(S, Object.values(S.players));
}
// Répartition des joueurs entre les agences rivales
export function assignRivalAgents(S, players) {
  const rivals = Object.values(S.rivals);
  for (const p of players) {
    if (p.ag) continue;
    const pAgent = clamp((p.ab - 38) / 38, 0.05, 0.97);
    if (!chance(pAgent)) continue;
    const r = weightedPick(rivals, (a) => Math.pow((a.rep[p.sp] || 5) / 50, p.ab > 75 ? 4 : 2) + 0.02);
    p.ag = r.id;
  }
}
// Ajout des nouvelles agences rivales (anciennes sauvegardes)
export function addMissingRivals(S) {
  RIVAL_NAMES.forEach((name, i) => {
    const id = 'r' + i;
    if (S.rivals[id]) { for (const sp of SPORT_IDS) if (S.rivals[id].rep[sp] == null) S.rivals[id].rep[sp] = Math.round(((S.rivals[id].rep.foot || 30) + (S.rivals[id].rep.bask || 30)) / 2 * rand(0.15, 0.6)); return; }
    const focus = rivalFocus(name) || 'foot';
    const base = clamp(Math.round(40 + Math.abs(gauss()) * 22), 25, 85);
    const rep = {};
    for (const sp of SPORT_IDS) rep[sp] = sp === focus ? base : Math.round(base * rand(0.1, 0.5));
    S.rivals[id] = { id, name, city: pick(CITIES).id, rep, rev: 0, cash: base * 50000, alive: true, aggr: rand(0.3, 1) };
  });
}

// --- Staff ---
const attr = (q) => clamp(Math.round(q + gauss() * 3), 1, 20);
export function genStaff(S, role, quality = 9, opts = {}) {
  const nat = opts.nat || pick(Object.keys(NAMES).filter((k) => !['LAT', 'JPN', 'RUS', 'EEU'].includes(k)));
  const city = CITIES.find((c) => c.id === S.agency?.city) || CITIES[0];
  const q = quality;
  const s = {
    id: nextId(S, 's'), n: makeName(nat), nat, role, age: randi(24, 58),
    a: { neg: attr(q), net: attr(q), det: attr(q), rig: attr(q), rel: attr(q), lead: attr(q - 2), amb: attr(10), loy: attr(11) },
    mor: 70, lic: [], hired: S.week || 0, perf: 0, raiseAsked: -99,
    level: q >= 13 ? 'senior' : q >= 8 ? 'confirmé' : 'junior',
  };
  // Spécialisation selon le rôle
  if (role === 'scout') s.a.det = clamp(s.a.det + 3, 1, 20);
  if (role === 'agent') { s.a.neg = clamp(s.a.neg + 2, 1, 20); s.a.rel = clamp(s.a.rel + 1, 1, 20); }
  if (role === 'analyst') { s.a.det = clamp(s.a.det + 2, 1, 20); s.a.rig = clamp(s.a.rig + 2, 1, 20); }
  if (role === 'secretary') s.a.rig = clamp(s.a.rig + 3, 1, 20);
  if (role === 'director') { s.a.rig = clamp(s.a.rig + 2, 1, 20); s.a.net = clamp(s.a.net + 2, 1, 20); }
  const boost = (k, n) => { s.a[k] = clamp(s.a[k] + n, 1, 20); };
  if (ROLES[role]?.exec) boost('lead', 4);
  if (role === 'coo') { boost('rig', 2); boost('net', 1); }
  if (role === 'cmo') { boost('net', 3); boost('rel', 2); }
  if (role === 'cfo') { boost('rig', 4); }
  if (role === 'drh') { boost('rel', 3); boost('rig', 1); }
  if (role === 'manager') { boost('net', 2); boost('rel', 1); }
  s.lic = opts.lic || (role === 'agent' || role === 'scout' || role === 'director' ? [opts.sport || weightedPick(SPORT_IDS, (x) => (x === 'foot' ? 4 : x === 'bask' ? 2 : 1))] : []);
  if (opts.intern) { s.level = 'junior'; s.age = randi(20, 24); }
  if (role === 'agent' && q >= 12 && chance(0.25)) s.lic = [...new Set([s.lic[0], pick(SPORT_IDS)])];
  const skill = (s.a.neg + s.a.net + s.a.det + s.a.rig + s.a.rel) / 5;
  s.sal = staffSalary(s, city); // salaire mensuel fixe (0 pour les agents : commission uniquement)
  s.share = role === 'agent' ? agentShareFor(s) : 0;
  s.sport = s.lic[0] || null;
  // Contrat : CDD de 2 à 4 ans pour les agents, CDI pour les autres, stage de 6 mois pour les stagiaires
  if (opts.intern) { s.sal = Math.round(rand(700, 1100) / 50) * 50; s.share = role === 'agent' ? 0.1 : 0; s.ct = { t: 'stage', len: 26 }; }
  else s.ct = role === 'agent' ? { t: 'cdd', len: 52 * randi(2, 4) } : { t: 'cdi' };
  return s;
}

// Part des commissions d'un agent : 35 à 50 % pour la plupart, 55 à 60 % pour les tout meilleurs
export const isTopAgent = (s) => s.level === 'senior' && staffSkill(s) >= 14;
export const agentShareRange = (s) => (isTopAgent(s) ? [0.55, 0.6] : [0.35, 0.5]);
export const clampShare = (s, v) => { const [lo, hi] = agentShareRange(s); return Math.round(clamp(v, lo, hi) * 100) / 100; };
function agentShareFor(s) {
  const [lo, hi] = agentShareRange(s);
  const t = isTopAgent(s) ? (staffSkill(s) - 14) / 4 + (s.a.amb - 10) / 40 : (staffSkill(s) - 5) / 9 + (s.a.amb - 10) / 30;
  return clampShare(s, lo + (hi - lo) * clamp(t + gauss() * 0.1, 0, 1));
}
// Salaire fixe mensuel selon le rôle, le niveau (junior / confirmé / senior) et la compétence.
// Les agents n'ont pas de fixe (barème gardé pour référence) : ils vivent de leur part des commissions. Le coût de la vie de la ville joue un peu, sans descendre sous le plancher.
const SAL_RANGE = {
  agent: { junior: [2000, 2500], 'confirmé': [2700, 3600], senior: [3800, 5000] },
  scout: { junior: [1900, 2300], 'confirmé': [2400, 3000], senior: [3100, 3800] },
  analyst: { junior: [2200, 2600], 'confirmé': [2700, 3400], senior: [3500, 4300] },
  secretary: { junior: [1700, 1900], 'confirmé': [1900, 2200], senior: [2200, 2500] },
  director: { junior: [4500, 5500], 'confirmé': [5500, 7000], senior: [7000, 9000] },
  coo: { junior: [7000, 8500], 'confirmé': [8500, 11000], senior: [11000, 15000] },
  cmo: { junior: [4500, 5500], 'confirmé': [5500, 7000], senior: [7000, 9500] },
  cfo: { junior: [5000, 6000], 'confirmé': [6000, 8000], senior: [8000, 10500] },
  drh: { junior: [4200, 5000], 'confirmé': [5000, 6500], senior: [6500, 8500] },
  manager: { junior: [3600, 4300], 'confirmé': [4300, 5300], senior: [5300, 6800] },
};
const SKILL_SPAN = { junior: [5, 10], 'confirmé': [8, 14], senior: [12, 18] };
export function staffSalary(s, city) {
  if (s.role === 'agent') return 0; // les agents sont payés uniquement à la commission
  const R = SAL_RANGE[s.role] || SAL_RANGE.scout;
  const [lo, hi] = R[s.level] || R['confirmé'];
  const [a, b] = SKILL_SPAN[s.level] || SKILL_SPAN['confirmé'];
  const t = clamp((staffSkill(s) - a) / (b - a), 0, 1);
  const cm = 1 + ((city?.salary ?? 1) - 1) * 0.4;
  return Math.round(Math.max(R.junior[0], (lo + (hi - lo) * t) * cm * rand(0.97, 1.03)) / 50) * 50;
}

export function staffSkill(s) {
  const a = s.a;
  switch (s.role) {
    case 'agent': return (a.neg * 2 + a.rel * 1.5 + a.net + a.rig * 0.5) / 5;
    case 'scout': return (a.det * 2.5 + a.net + a.rig * 0.5 + a.rel * 0.0) / 4;
    case 'analyst': return (a.det * 2 + a.rig * 2) / 4;
    case 'secretary': return (a.rig * 2.5 + a.rel) / 3.5;
    case 'director': return (a.rig + a.net + a.neg + a.rel + (a.lead ?? 8) * 1.5) / 5.5;
    case 'coo': return ((a.lead ?? 8) * 2 + a.rig + a.net + a.neg) / 5;
    case 'cmo': return ((a.lead ?? 8) + a.net * 1.5 + a.rel * 1.5) / 4;
    case 'cfo': return ((a.lead ?? 8) + a.rig * 2.5 + a.neg * 0.5) / 4;
    case 'drh': return ((a.lead ?? 8) + a.rel * 2 + a.rig) / 4;
    case 'manager': return ((a.lead ?? 8) + a.net + a.rel + a.rig) / 4;
    default: return 10;
  }
}

// --- Nouvelle partie ---
export const leagueIdOf = (S, p) => (p.club ? S.clubs[p.club]?.lg : p.lg || null);
export function newGame(cfg) {
  const diff = DIFFICULTIES[cfg.difficulty];
  const comm = { footTransfer: COMMISSION_RULES.foot.transferDefault, sponsor: COMMISSION_RULES.sponsor.default };
  for (const sp of SPORT_IDS) comm[sp] = COMMISSION_RULES[sp].salaryDefault;
  const S = {
    v: 3, seq: 0, week: 0, created: Date.now(),
    agency: {
      name: cfg.name, slogan: cfg.slogan, icon: cfg.icon, color: cfg.color, city: cfg.city,
      cash: diff.cash, office: 1, divisions: [cfg.sport], difficulty: cfg.difficulty,
      rep: Object.fromEntries(SPORT_IDS.map((s) => [s, 8])), owner: 1 - diff.investor,
      holders: diff.investor ? [{ id: 'h0', name: 'Kintampo Capital', type: 'fonds', share: diff.investor, invested: Math.round(diff.cash * 0.6), seats: 1, since: 0, recv: 0 }] : [],
      thresholds: { reportAuto: 0, sponsorAuto: 50000, renewAuto: false, transferAuto: 0 },
      comm, branches: [], owned: false,
    },
    boss: { name: cfg.boss || 'Le Patron', cash: 20000, salary: 2500, energy: 100, ap: 5, image: 0, items: [], vacation: 0, dividends: 0 },
    staff: {}, known: {}, pitches: [], approvals: [], news: [], ledger: {}, settings: { currency: cfg.currency || 'EUR', theme: 'dark' },
    rankings: null, history: [], stats: { signed: 0, transfers: 0, lost: 0 }, market: [], marketWeek: -99, gameOver: false, tutorial: true,
    loans: [], board: { conf: 65, log: [] },
  };
  const city = CITIES.find((c) => c.id === cfg.city);
  for (const m of city.markets) {
    const lg = leagueById[m]; if (lg) S.agency.rep[lg.sport] = Math.max(S.agency.rep[lg.sport], 12);
  }
  generateWorld(S);
  generateRivals(S);
  // Staff initial
  for (const [role, n] of Object.entries(diff.staff)) {
    for (let i = 0; i < n; i++) {
      const s = genStaff(S, role, randi(7, 10), { sport: cfg.sport, lic: role === 'agent' || role === 'scout' ? [cfg.sport] : [] , nat: pick(['FRA', 'TGO', 'CIV', 'SEN', 'NGA', 'USA', 'ESP']) });
      s.hired = 0;
      S.staff[s.id] = s;
    }
  }
  // Premiers clients : un jeune prometteur du marché local + des sportifs modestes
  const ind = SPORTS[cfg.sport].ind;
  const nearLeagues = city.markets.filter((m) => leagueById[m]?.sport === cfg.sport);
  const base = Object.values(S.players).filter((p) => p.sp === cfg.sport && !p.college && (p.club || p.ind) && !p.ag);
  const [lo, hi] = ind ? [62, 74] : cfg.sport === 'auto' ? [60, 72] : [50, 64];
  const youth = shuffle(base.filter((p) => p.age <= 21 && p.pot >= 62 && p.ab >= lo - 8 && p.ab <= hi - 4 && nearLeagues.includes(leagueIdOf(S, p)))).slice(0, 1);
  let modest = shuffle(base.filter((p) => p.ab >= lo && p.ab <= hi && (ind || cfg.sport === 'auto' || leagueById[S.clubs[p.club].lg].wealth >= 0.2) && !youth.includes(p))).slice(0, diff.clients - youth.length);
  if (youth.length + modest.length < diff.clients) { // petit vivier (sport auto) : on reprend des pilotes à d'autres agences ou sans volant
    const more = shuffle(Object.values(S.players).filter((p) => p.sp === cfg.sport && !p.college && p.ab >= lo - 6 && p.ab <= hi && !youth.includes(p) && !modest.includes(p)));
    modest = modest.concat(more.slice(0, diff.clients - youth.length - modest.length));
  }
  const agents = Object.values(S.staff).filter((s) => s.role === 'agent');
  const chosen = youth.concat(modest);
  chosen.forEach((p, i) => {
    p.ag = 'P';
    p.mand = { end: randi(30, 100), pct: S.agency.comm[cfg.sport], agent: agents[i % agents.length].id, since: 0 };
    p.sat = randi(60, 75);
    S.known[p.id] = { lo: p.ab, hi: p.ab, plo: p.pot - 2, phi: p.pot + 2, w: 0, exact: true };
  });
  return S;
}
