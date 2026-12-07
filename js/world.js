// Génération du monde : ligues, clubs, joueurs, agences rivales, staff.
import { NAMES, LEAGUES, CLUB_SUFFIX_FOOT, CLUB_SUFFIX_BASK, POS, RIVAL_NAMES, CITIES, ROLES, GOALS, PERSONALITIES, DIFFICULTIES, COMMISSION_RULES } from './data.js';
import { rand, randi, pick, chance, clamp, gauss, weightedPick, shuffle } from './util.js';

export const leagueById = Object.fromEntries(LEAGUES.map((l) => [l.id, l]));

export function nextId(S, prefix) { S.seq = (S.seq || 0) + 1; return prefix + S.seq.toString(36); }

const AFR_NATS = ['TGO', 'CIV', 'SEN', 'NGA', 'GHA', 'CMR'];
function natFor(league) {
  const n = league.nat;
  if (league.id === 'AFR' || league.id === 'BAFR') return pick(AFR_NATS);
  if (league.sport === 'bask') {
    if (league.id === 'LPA') return weightedPick(['USA', 'FRA', 'SRB', 'NGA', 'CMR', 'ESP', 'SEN', 'GER'], (x) => (x === 'USA' ? 22 : 1));
    if (league.id === 'BEUR') return pick(['SRB', 'ESP', 'FRA', 'ITA', 'GER', 'USA', 'USA', 'SEN', 'NGA']);
    return weightedPick(['FRA', 'USA', 'SEN', 'CIV', 'CMR', 'TGO'], (x) => (x === 'FRA' ? 6 : 1));
  }
  // Football : majorité locale, beaucoup d'Africains et de Brésiliens en Europe
  const r = Math.random();
  if (n === 'KSA') return r < 0.6 ? 'KSA' : pick(['BRA', 'SEN', 'NGA', 'FRA', 'POR', 'ESP', 'CIV']);
  if (n === 'USA') return r < 0.6 ? 'USA' : pick(['BRA', 'ENG', 'GHA', 'NGA', 'ESP', 'FRA']);
  if (r < 0.55) return n;
  if (r < 0.78) return pick(AFR_NATS);
  if (r < 0.88) return 'BRA';
  return pick(['FRA', 'ESP', 'ENG', 'ITA', 'GER', 'POR']);
}

export function makeName(nat) {
  const pool = NAMES[nat] || NAMES.FRA;
  return `${pick(pool.f)} ${pick(pool.l)}`;
}

// --- Valeurs économiques ---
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
  // Basket : la "valeur" correspond au salaire qu'il peut obtenir sur le marché sur 3 ans
  return Math.max(15000, Math.round(expectedSalary(p, lg?.id || 'BEUR') * 3 * ageF * formF / 1000) * 1000);
}

// Salaire annuel attendu d'un joueur dans une ligue donnée
export function expectedSalary(p, lgId) {
  const lg = leagueById[lgId];
  if (p.sp === 'foot') {
    const base = 60000 * Math.exp((p.ab - 50) / 9.5);
    return Math.round(base * (lg ? lg.wealth : 0.3) / 1000) * 1000;
  }
  // Basket
  const base = lgId === 'LPA' ? 1150000 * Math.exp((p.ab - 55) / 11) : 900000 * Math.exp((p.ab - 55) / 11);
  return Math.round(Math.min(lgId === 'LPA' ? 55000000 : 6000000, base * (lg ? (lgId === 'LPA' ? 1 : lg.wealth * 6) : 0.3)) / 1000) * 1000;
}

function genPlayer(S, sport, lg, clubId, levelCenter, opts = {}) {
  const nat = opts.nat || natFor(lg);
  const age = opts.age || clamp(Math.round(17 + Math.abs(gauss()) * 6 + rand(0, 6)), 17, 36);
  let ab = clamp(Math.round(levelCenter + gauss() * 6 + (age < 21 ? -(21 - age) * 2.2 : 0) + (age > 31 ? -(age - 31) * 1.2 : 0)), 25, 96);
  const growth = age < 24 ? Math.max(0, Math.round(Math.abs(gauss()) * 12 + (24 - age) * 1.3)) : 0;
  const pot = clamp(ab + growth, ab, 99);
  const p = {
    id: nextId(S, 'p'), n: makeName(nat), nat, age, sp: sport, pos: pick(POS[sport]),
    club: clubId, ab, pot, form: 0, inj: 0, val: 0, sal: 0, cEnd: 0,
    ag: null, mand: null, sat: randi(55, 75), st: { m: 0, g: 0, a: 0, r: 0, pts: 0 },
    pers: weightedPick(Object.keys(PERSONALITIES), (k) => (k === 'pro' ? 4 : k === 'flambeur' || k === 'caractériel' ? 1 : 2)),
    goal: pick(Object.keys(GOALS)), spons: [], fame: 0,
  };
  if (sport === 'foot' && p.pos === 'GB' && chance(0.5)) p.pos = pick(['DEF', 'MIL', 'ATT']); // moins de gardiens
  p.sal = clubId ? Math.round(expectedSalary(p, lg.id) * rand(0.75, 1.2) / 1000) * 1000 : 0;
  p.cEnd = clubId ? randi(4, 52 * 4) : 0;
  p.val = marketValue(p, S);
  return p;
}

function realPlayer(S, str, lg, clubId) {
  const [n, pos, by, nat, abS] = str.split('|').map((x) => x.trim());
  const ab = Number(abS);
  if (!n || !ab) return null; // niveau 0 = joueur parti ailleurs (doublon ignoré)
  const age = clamp(2026 - Number(by), 16, 42);
  const growth = age < 24 ? Math.round((24 - age) * rand(0.8, 1.8) + rand(0, 4)) : age < 27 ? randi(0, 2) : 0;
  const p = genPlayer(S, lg.sport, lg, clubId, ab, { nat, age });
  Object.assign(p, { n, pos, ab, pot: clamp(ab + growth, ab, 99), real: true });
  p.sal = Math.round(expectedSalary(p, lg.id) * rand(0.85, 1.2) / 1000) * 1000;
  p.val = marketValue(p, S);
  return p;
}

export function generateWorld(S) {
  S.clubs = {}; S.players = {};
  for (const lg of LEAGUES) {
    for (const [name, rep, roster] of lg.clubs) {
      const id = nextId(S, 'c');
      S.clubs[id] = { id, name, lg: lg.id, rep, rel: 0 };
      let count = 0;
      for (const str of (roster || '').split(';').filter(Boolean)) {
        const p = realPlayer(S, str, lg, id);
        if (p) { S.players[p.id] = p; count++; }
      }
      // Compléter l'effectif avec des joueurs générés (remplaçants, jeunes)
      const level = lg.level + (rep - lg.level) * 0.6 - 4;
      for (let k = count; k < (lg.squad || (lg.sport === 'foot' ? 18 : 12)); k++) {
        const p = genPlayer(S, lg.sport, lg, id, level);
        S.players[p.id] = p;
      }
    }
  }
  // Agents libres et jeunes sans club (vivier pour la détection)
  for (let k = 0; k < 90; k++) {
    const lg = weightedPick(LEAGUES, (l) => (l.sport === 'foot' ? 2 : 1));
    const p = genPlayer(S, lg.sport, lg, null, lg.level - 8, { age: randi(17, 23) });
    S.players[p.id] = p;
  }
  // Prospects universitaires (draft basket)
  for (let k = 0; k < 30; k++) genCollegeProspect(S);
}

export function genCollegeProspect(S) {
  const lg = leagueById.LPA;
  const p = genPlayer(S, 'bask', lg, null, 52, { age: randi(19, 22), nat: weightedPick(['USA', 'FRA', 'SEN', 'NGA', 'CMR', 'SRB'], (x) => (x === 'USA' ? 10 : 1)) });
  p.pot = clamp(p.ab + randi(6, 28), p.ab, 97);
  p.college = true;
  p.val = marketValue(p, S);
  S.players[p.id] = p;
  return p;
}

export function genYouth(S, lgId, clubId) {
  const lg = leagueById[lgId];
  const p = genPlayer(S, lg.sport, lg, clubId, lg.level - 6, { age: randi(17, 19) });
  S.players[p.id] = p;
  return p;
}

// --- Agences rivales ---
export function generateRivals(S) {
  S.rivals = {};
  RIVAL_NAMES.forEach((name, i) => {
    const id = 'r' + i;
    const big = i < 6;
    const city = pick(CITIES);
    const focus = /Hoops|Court|Westside|Diamond/.test(name) ? 'bask' : (chance(0.25) ? 'bask' : 'foot');
    const base = big ? randi(70, 92) : clamp(Math.round(30 + Math.abs(gauss()) * 22), 15, 80);
    S.rivals[id] = {
      id, name, city: city.id,
      rep: { foot: focus === 'foot' ? base : Math.round(base * rand(0.2, 0.7)), bask: focus === 'bask' ? base : Math.round(base * rand(0.2, 0.7)) },
      rev: 0, cash: base * 50000, alive: true, aggr: rand(0.3, 1),
    };
  });
  // Répartition des joueurs existants entre les agences
  const rivals = Object.values(S.rivals);
  for (const p of Object.values(S.players)) {
    const pAgent = clamp((p.ab - 38) / 38, 0.05, 0.97);
    if (!chance(pAgent)) continue;
    const r = weightedPick(rivals, (a) => Math.pow(a.rep[p.sp] / 50, p.ab > 75 ? 4 : 2) + 0.02);
    p.ag = r.id;
  }
}

// --- Staff ---
const attr = (q) => clamp(Math.round(q + gauss() * 3), 1, 20);
export function genStaff(S, role, quality = 9, opts = {}) {
  const nat = opts.nat || pick(Object.keys(NAMES));
  const city = CITIES.find((c) => c.id === S.agency?.city) || CITIES[0];
  const q = quality;
  const s = {
    id: nextId(S, 's'), n: makeName(nat), nat, role, age: randi(24, 58),
    a: { neg: attr(q), net: attr(q), det: attr(q), rig: attr(q), rel: attr(q), amb: attr(10), loy: attr(11) },
    mor: 70, lic: [], hired: S.week || 0, perf: 0, raiseAsked: -99,
    level: q >= 13 ? 'senior' : q >= 8 ? 'confirmé' : 'junior',
  };
  // Spécialisation selon le rôle
  if (role === 'scout') s.a.det = clamp(s.a.det + 3, 1, 20);
  if (role === 'agent') { s.a.neg = clamp(s.a.neg + 2, 1, 20); s.a.rel = clamp(s.a.rel + 1, 1, 20); }
  if (role === 'analyst') { s.a.det = clamp(s.a.det + 2, 1, 20); s.a.rig = clamp(s.a.rig + 2, 1, 20); }
  if (role === 'secretary') s.a.rig = clamp(s.a.rig + 3, 1, 20);
  if (role === 'director') { s.a.rig = clamp(s.a.rig + 2, 1, 20); s.a.net = clamp(s.a.net + 2, 1, 20); }
  s.lic = opts.lic || (role === 'agent' || role === 'scout' || role === 'director' ? [opts.sport || pick(['foot', 'bask'])] : []);
  if (role === 'agent' && q >= 12 && chance(0.25)) s.lic = ['foot', 'bask'];
  const skill = (s.a.neg + s.a.net + s.a.det + s.a.rig + s.a.rel) / 5;
  s.sal = staffSalary(s, city); // salaire mensuel fixe
  s.share = role === 'agent' ? clamp(Math.round((0.25 + skill / 60 + (s.a.amb - 10) / 100) * 100) / 100, 0.2, 0.55) : 0;
  s.sport = s.lic[0] || null;
  return s;
}

// Salaire fixe mensuel selon le rôle, le niveau (junior / confirmé / senior) et la compétence.
// Agents : 2 000-2 500 pour un débutant peu connu, 2 700-3 600 pour un confirmé, 3 800-5 000 pour une pointure,
// plus leur part des commissions. Le coût de la vie de la ville joue un peu, sans descendre sous le plancher.
const SAL_RANGE = {
  agent: { junior: [2000, 2500], 'confirmé': [2700, 3600], senior: [3800, 5000] },
  scout: { junior: [1900, 2300], 'confirmé': [2400, 3000], senior: [3100, 3800] },
  analyst: { junior: [2200, 2600], 'confirmé': [2700, 3400], senior: [3500, 4300] },
  secretary: { junior: [1700, 1900], 'confirmé': [1900, 2200], senior: [2200, 2500] },
  director: { junior: [4500, 5500], 'confirmé': [5500, 7000], senior: [7000, 9000] },
};
const SKILL_SPAN = { junior: [5, 10], 'confirmé': [8, 14], senior: [12, 18] };
export function staffSalary(s, city) {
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
    case 'director': return (a.rig + a.net + a.neg + a.rel) / 4;
    default: return 10;
  }
}

// --- Nouvelle partie ---
export function newGame(cfg) {
  const diff = DIFFICULTIES[cfg.difficulty];
  const S = {
    v: 1, seq: 0, week: 0, created: Date.now(),
    agency: {
      name: cfg.name, slogan: cfg.slogan, icon: cfg.icon, color: cfg.color, city: cfg.city,
      cash: diff.cash, office: 1, divisions: [cfg.sport], difficulty: cfg.difficulty,
      rep: { foot: 8, bask: 8 }, owner: 1 - diff.investor,
      investor: diff.investor ? { name: 'Kintampo Capital', share: diff.investor } : null,
      thresholds: { reportAuto: 0, sponsorAuto: 50000, renewAuto: false, transferAuto: 0 },
      comm: { foot: COMMISSION_RULES.foot.salaryDefault, footTransfer: COMMISSION_RULES.foot.transferDefault, bask: COMMISSION_RULES.bask.salaryDefault, sponsor: COMMISSION_RULES.sponsor.default },
    },
    boss: { name: cfg.boss || 'Le Patron', cash: 20000, salary: 2500, energy: 100, ap: 5, image: 0, items: [], vacation: 0, dividends: 0 },
    staff: {}, known: {}, pitches: [], approvals: [], news: [], ledger: {}, settings: { currency: cfg.currency || 'EUR', theme: 'dark' },
    rankings: null, history: [], stats: { signed: 0, transfers: 0, lost: 0 }, market: [], marketWeek: -99, gameOver: false, tutorial: true,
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
  // Premiers clients : joueurs modestes ou jeunes prometteurs, proches du marché du siège
  // Un jeune prometteur du marché local + des joueurs modestes des championnats européens / américains
  const nearLeagues = city.markets.filter((m) => leagueById[m]?.sport === cfg.sport);
  const base = Object.values(S.players).filter((p) => p.sp === cfg.sport && !p.college && p.club && !p.ag);
  const youth = shuffle(base.filter((p) => p.age <= 21 && p.pot >= 62 && p.ab >= 42 && p.ab <= 58 && nearLeagues.includes(S.clubs[p.club].lg))).slice(0, 1);
  const modest = shuffle(base.filter((p) => p.ab >= 50 && p.ab <= 64 && leagueById[S.clubs[p.club].lg].wealth >= 0.2 && !youth.includes(p))).slice(0, diff.clients - youth.length);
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
