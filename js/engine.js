// Moteur de simulation hebdomadaire : matchs, détection, démarchage, marché, finances, événements.
import { CITIES, OFFICES, COMMISSION_RULES, BRANDS, LOCAL_BRANDS, PERSONALITIES, ROLES, GOALS, PURCHASES, VACATIONS, SPORTS, NAT_LABEL, INVESTMENTS, SPORT_IDS, TEAM_SPORTS, LEAGUES, POS_LABEL } from './data.js';
import { rand, randi, pick, chance, clamp, gauss, weightedPick, shuffle, sum, weekOfYear, seasonOf, monthKey, money, pct, fmtMonthKey, fmtDate } from './util.js';
import { clampShare, agentShareRange, isTopAgent, leagueById, marketValue, expectedSalary, expectedEarnings, genStaff, staffSkill, staffSalary, nextId, genYouth, genCollegeProspect, seasonEndWeek, buildLeagues, genFreePool, addMissingRivals, assignRivalAgents, DEFAULT_LG } from './world.js';
import * as SE from './season.js';
import * as IND from './individual.js';
import * as BZ from './business.js';
import * as ORG from './org.js';
import * as AN from './analyst.js';

// ---------- Accès rapides ----------
export const city = (S) => CITIES.find((c) => c.id === S.agency.city);
export const office = (S) => OFFICES[S.agency.office - 1];
export const clients = (S, sport) => Object.values(S.players).filter((p) => p.ag === 'P' && (!sport || p.sp === sport));
export const staffList = (S, role) => Object.values(S.staff).filter((s) => !role || s.role === role);
export const clubOf = (S, p) => (p.club ? S.clubs[p.club] : null);
export const leagueOf = (S, p) => (p.club ? leagueById[S.clubs[p.club].lg] : p.lg ? leagueById[p.lg] : null);
export const agentClients = (S, sid) => clients(S).filter((p) => p.mand?.agent === sid);
// Portefeuille d'un agent : 10 clients par défaut ; les agents confirmés et rigoureux montent
// jusqu'à 13, les meilleurs (seniors au sommet) jusqu'à 15. Stagiaires : 4.
export const agentCapacity = (s) => (s.ct?.t === 'stage' ? 4
  : 10 + (s.level === 'senior' ? 2 : s.level === 'confirmé' ? 1 : 0) + clamp(Math.round((s.a.rig - 10) / 4), 0, 2) + (isTopAgent(s) ? 1 : 0));
export const ownerName = (S, ag) => (ag === 'P' ? S.agency.name : ag ? S.rivals[ag]?.name : null);

export function agencyRep(S, sport) {
  const mk = BZ.allMarkets(S);
  const branch = Math.max(0, ...(S.agency.branches || []).filter((b) => CITIES.find((c) => c.id === b.city)?.markets.some((m) => leagueById[m]?.sport === sport)).map((b) => ORG.branchRep(S, b.city)));
  return clamp((S.agency.rep[sport] || 0) + office(S).prestige + Math.min(6, S.boss.image / 6) + branch + (mk.length > 6 ? 1 : 0), 0, 100);
}
// Contrat d'une durée en années : en sport auto, il se termine après le dernier Grand Prix
const contractEnd = (S, p, years) => (p.sp === 'auto' ? seasonEndWeek(S, years) : S.week + years * 52);

export function salaryCommissionRate(S, p, sal = p.sal) {
  const pctSet = p.mand?.pct ?? S.agency.comm[p.sp];
  if (p.sp === 'foot') {
    const r = COMMISSION_RULES.foot;
    return Math.min(pctSet, sal > r.richThreshold ? r.salaryCapRich : r.salaryCap);
  }
  return Math.min(pctSet, COMMISSION_RULES[p.sp].salaryCap);
}

// Commission sur l'indemnité de transfert (football) : 10 %. Le taux réglé au-delà (jusqu'à 15 %) ne s'applique
// que si le transfert a été négocié, que l'agence est réputée en football et que le joueur est satisfait.
let dealNegotiated = false;
export const premiumOK = (S, p, negotiated) => negotiated && (S.agency.rep.foot || 0) >= 45 && p.sat >= 65;
export function transferRate(S, p, negotiated = false) {
  const set = S.agency.comm.footTransfer ?? COMMISSION_RULES.foot.transferDefault;
  const base = COMMISSION_RULES.foot.transferBase;
  return set <= base || premiumOK(S, p, negotiated) ? set : base;
}

// ---------- Répartition des commissions (agence / agent) ----------
export function agentOf(S, p) { return p?.mand?.agent ? S.staff[p.mand.agent] || null : null; }
// Une ligne : montant total, part de l'agence, part de l'agent référent
export function split(S, p, amt, label, per = '') {
  const ag = agentOf(S, p);
  const share = ag ? ag.share : 0;
  const a = Math.round(amt * share);
  return { label, total: Math.round(amt), agency: Math.round(amt) - a, agent: a, agentName: ag?.n || null, share, per };
}
// Aperçu des commissions d'un dossier (transfert, contrat, prolongation, sponsor, mandat)
export function commPreview(S, type, p, d = {}) {
  if (!p) return [];
  const lines = [];
  if (type === 'transfer' && p.sp === 'foot' && d.fee) {
    const r = transferRate(S, p);
    lines.push(split(S, p, d.fee * r, `Commission sur l'indemnité (${pct(r, 1)}), versée une fois`));
    const set = S.agency.comm.footTransfer;
    if (set > r) lines.push(split(S, p, d.fee * set, `Si le transfert est négocié : ${pct(set, 1)}${premiumOK(S, p, true) ? '' : ` (conditions non réunies : ${(S.agency.rep.foot || 0) < 45 ? 'réputation foot 45 minimum' : 'joueur pas assez satisfait'})`}`));
  }
  if (['transfer', 'contract', 'renewal', 'mandate'].includes(type)) {
    const sal = d.sal ?? p.sal;
    if (sal) {
      const rate = salaryCommissionRate(S, p, sal);
      lines.push(split(S, p, sal * rate, `Commission sur le salaire (${pct(rate, 1)})`, '/an'));
      const years = d.years || (type === 'mandate' ? COMMISSION_RULES[p.sp].mandateMaxYears : 0);
      if (years > 1) lines.push(split(S, p, sal * rate * years, `Sur ${years} ans de ${type === 'mandate' ? 'mandat' : 'contrat'}`));
    }
  }
  if (type === 'mandate' && SPORTS[p.sp].ind) {
    const rate = salaryCommissionRate(S, p, 0);
    lines.push(split(S, p, expectedEarnings(p) * rate, `Commission estimée sur ${COMMISSION_RULES[p.sp].base} (${pct(rate, 1)})`, '/an'));
  }
  if (type === 'contract' && d.bonus) {
    const rate = bonusRate(S, p);
    lines.push(split(S, p, d.bonus * rate, `Commission sur la prime de signature de ${money(d.bonus)} (${pct(rate, 1)}), versée à la signature`));
  }
  if (type === 'fight' && d.purse) {
    const rate = salaryCommissionRate(S, p, 0);
    lines.push(split(S, p, d.purse * rate, `Commission sur la bourse (${pct(rate, 1)})`));
    if (d.bonus) lines.push(split(S, p, d.bonus * rate, 'Sur la prime de victoire (si victoire)'));
  }
  if (type === 'sponsor' && d.amt) {
    lines.push(split(S, p, d.amt * S.agency.comm.sponsor, `Commission sponsoring (${pct(S.agency.comm.sponsor)})`, '/an'));
    if (d.years > 1) lines.push(split(S, p, d.amt * S.agency.comm.sponsor * d.years, `Sur ${d.years} ans`));
  }
  return lines;
}
export const commText = (l) => `${l.label} : ${money(l.total)}${l.per} → agence ${money(l.agency)}${l.per}${l.agentName ? ` · ${l.agentName} ${money(l.agent)}${l.per} (${pct(l.share)})` : ''}`;

export function isWindowOpen(S, sport, w = S.week) { return SE.isWindowOpen(sport, w); }
export const inSeason = (lgId, w) => SE.isLeagueWeek(lgId, w);
// Un joueur qui vient de changer de club doit y finir la saison avant de repartir.
export const transferLocked = (S, p) => !!p.club && p.joined != null && seasonOf(p.joined) === seasonOf(S.week);
export const unlockLabel = (S, p) => fmtDate((seasonOf(S.week) - 2026 + 1) * 52);

// Mise à niveau des anciennes sauvegardes et initialisation des nouveaux systèmes
export function migrate(S) {
  if ((S.v || 1) < 2) {
    const c = city(S);
    for (const s of Object.values(S.staff)) s.sal = staffSalary(s, c);
    for (const s of S.market || []) s.sal = staffSalary(s, c);
    for (const p of Object.values(S.players)) { p.hist = p.hist || []; delete p.last; }
    S.v = 2;
  }
  if ((S.v || 1) < 3) {
    // Nouveaux sports : NFL, MLB, F1/F2, tennis, boxe, MMA
    const haveLg = new Set(Object.values(S.clubs).map((c) => c.lg));
    const missing = LEAGUES.filter((l) => !haveLg.has(l.id) && !(l.ind && Object.values(S.players).some((p) => p.lg === l.id)));
    const created = buildLeagues(S, missing);
    const newSports = [...new Set(missing.map((l) => l.sport))];
    genFreePool(S, newSports.filter((sp) => sp !== 'foot' && sp !== 'bask'));
    addMissingRivals(S);
    assignRivalAgents(S, created.concat(Object.values(S.players).filter((p) => newSports.includes(p.sp))));
    for (const sp of SPORT_IDS) {
      if (S.agency.rep[sp] == null) S.agency.rep[sp] = 8;
      if (S.agency.comm[sp] == null) S.agency.comm[sp] = COMMISSION_RULES[sp].salaryDefault;
    }
    if (S.tables) SE.resetTables(S, newSports); else SE.resetTables(S);
    const inv = S.agency.investor;
    S.agency.holders = inv ? [{ id: 'h0', name: inv.name || 'Kintampo Capital', type: 'fonds', share: inv.share || 1 - S.agency.owner, invested: inv.amount || 900000, seats: 1, since: 0, recv: 0 }] : [];
    delete S.agency.investor;
    S.v = 3;
  }
  if (!S.tables) SE.resetTables(S);
  S.agency.holders = S.agency.holders || [];
  S.agency.branches = S.agency.branches || [];
  if (S.agency.owned === undefined) S.agency.owned = null;
  S.loans = S.loans || [];
  S.board = S.board || { conf: 65, log: [] };
  S.offers = S.offers || [];
  S.cups = S.cups || {};
  S.honours = S.honours || [];
  S.inbox = S.inbox || [];
  S.boss.inv = S.boss.inv || [];
  S.mkt = S.mkt || Object.fromEntries(INVESTMENTS.map((x) => [x.id, 100]));
  for (const it of S.boss.items) { it.cost = it.cost ?? it.value; }
  ORG.migrate(S);
  return S;
}

// ---------- Journal ----------
// Toute nouvelle qui concerne un joueur (ou marquée msg) arrive aussi dans la messagerie.
export function addNews(S, text, type = 'info', ref = null, opts = {}) {
  S.news.unshift({ w: S.week, text, type, ref });
  if (S.news.length > 120) S.news.length = 120;
  S.weekLog?.push({ text, type, ref });
  if ((ref || opts.msg) && opts.msg !== false) addMsg(S, text, type, ref, opts.det);
}
export function addMsg(S, text, type = 'info', ref = null, det = null) {
  S.inbox = S.inbox || [];
  S.inbox.unshift({ id: nextId(S, 'm'), w: S.week, text, type, ref, det, read: false });
  if (S.inbox.length > 150) S.inbox.length = 150;
}
export const unreadCount = (S) => (S.inbox || []).filter((m) => !m.read).length;

function ledger(S) {
  const k = monthKey(S.week);
  if (!S.ledger[k]) S.ledger[k] = { in: {}, out: {} };
  return S.ledger[k];
}
export function earn(S, cat, amt) { if (!amt) return; const L = ledger(S); L.in[cat] = (L.in[cat] || 0) + amt; S.agency.cash += amt; }
export function spend(S, cat, amt) { if (!amt) return; const L = ledger(S); L.out[cat] = (L.out[cat] || 0) + amt; S.agency.cash -= amt; }

// Commission encaissée : on paie immédiatement la part de l'agent concerné.
function collectCommission(S, cat, amt, p) {
  if (amt <= 0) return;
  earn(S, cat, amt);
  ORG.bookDiv(S, p?.sp, 'in', cat, amt);
  const ag = p?.mand?.agent ? S.staff[p.mand.agent] : null;
  if (ag) {
    const share = Math.round(amt * ag.share);
    spend(S, 'Part des agents', share);
    ORG.bookDiv(S, p?.sp, 'out', 'Part des agents', share);
    ag.perf = (ag.perf || 0) + amt;
    ag.perfYear = (ag.perfYear || 0) + amt;
  }
}

// ---------- Approbations ----------
export function addApproval(S, a) {
  a.id = nextId(S, 'a');
  a.w = S.week;
  a.exp = a.exp ?? S.week + 3;
  S.approvals.push(a);
  return a;
}
const hasApproval = (S, type, pid) => S.approvals.some((a) => a.type === type && a.data.pid === pid);

export function spendAP(S, n = 1) {
  if (S.boss.ap < n) return false;
  S.boss.ap -= n;
  return true;
}

function bestAgentFor(S, sport, excludeBusy = true) {
  const agents = staffList(S, 'agent').filter((s) => s.lic.includes(sport) && !(s.training && s.training.sport === sport));
  if (!agents.length) return null;
  return agents.map((s) => {
    const load = agentClients(S, s.id).length + S.pitches.filter((x) => x.agent === s.id).length * 0.7;
    return { s, score: staffSkill(s) - (excludeBusy ? load * 1.2 : 0) };
  }).sort((a, b) => b.score - a.score)[0].s;
}

// Démarchage lancé (depuis la fiche, un message ou la délégation) : les rapports et conflits
// encore en attente sur ce joueur n'ont plus lieu d'être
export function clearPitchMail(S, pid) {
  S.approvals = S.approvals.filter((x) => !(x.data?.pid === pid && (x.type === 'report' || x.type === 'conflict')));
}
// Une offre acceptée pour un joueur : les autres offres en attente sur lui sont rejetées
function rejectOtherOffers(S, pid, club) {
  const others = S.approvals.filter((x) => (x.data?.buyer || x.data?.club) !== club && x.data?.pid === pid && ['transfer', 'contract', 'renewal'].includes(x.type));
  if (!others.length) return;
  S.approvals = S.approvals.filter((x) => !others.includes(x));
  const p = S.players[pid];
  const names = [...new Set(others.map((x) => negoParty(S, x)))].join(', ');
  addNews(S, `🗂️ ${p?.n || 'Joueur'} : ${others.length > 1 ? `${others.length} autres offres rejetées` : 'autre offre rejetée'} automatiquement (${names}).`, 'info', pid);
}
export function startPitch(S, pid, agentId, viaBoss = false) {
  const p = S.players[pid];
  if (!p || p.ag === 'P' || S.pitches.some((x) => x.pid === pid)) return { ok: false, msg: 'Déjà en cours ou déjà client.' };
  if (!S.agency.divisions.includes(p.sp)) return { ok: false, msg: `Ouvrez d'abord la division ${SPORTS[p.sp].name}.` };
  const agent = agentId ? S.staff[agentId] : bestAgentFor(S, p.sp);
  if (!agent) return { ok: false, msg: `Aucun agent licencié en ${SPORTS[p.sp].name}.` };
  if (S.pitches.filter((x) => x.agent === agent.id).length >= 3) return { ok: false, msg: `${agent.n} a déjà 3 démarchages en cours.` };
  S.pitches.push({ pid, agent: agent.id, weeks: randi(1, 3), boss: viaBoss, start: S.week });
  clearPitchMail(S, pid);
  return { ok: true, msg: `${agent.n} part rencontrer ${p.n} et sa famille.` };
}

export function pitchChance(S, x) {
  const p = S.players[x.pid];
  const agent = S.staff[x.agent];
  if (!p || !agent) return 0;
  const rep = agencyRep(S, p.sp);
  const rule = COMMISSION_RULES[p.sp];
  let c = 0.32;
  c += (rep + 25 - p.ab * 0.75) / 80;
  c += (agent.a.neg + agent.a.rel - 20) / 55;
  c += x.boss ? 0.15 : 0;
  // Taux au-dessus du barème : plus dur à convaincre (pénalité de base inchangée avec les nouveaux barèmes)
  c -= (S.agency.comm[p.sp] - rule.salaryDefault) * 5 + ({ foot: 0.1, bask: 0.08, nfl: 0.06 }[p.sp] ?? rule.salaryDefault * 2);
  if (p.sp === 'foot') c -= Math.max(0, (S.agency.comm.footTransfer ?? 0.1) - 0.1) * 2;
  if (p.ag && S.rivals[p.ag]) c -= 0.12 + S.rivals[p.ag].rep[p.sp] / 380;
  else if (p.ab > 62) c -= 0.08; // concurrence d'autres agences
  if (p.age <= 20) c += 0.05;
  c += ORG.pitchBonus(S, p);
  return clamp(c, 0.04, 0.92);
}

function signClient(S, p, agentId, viaRival) {
  const rule = COMMISSION_RULES[p.sp];
  const prev = p.ag;
  const scoutId = S.known[p.id]?.by; // le recruteur qui a repéré le joueur
  p.ag = 'P';
  p.mand = { end: S.week + rule.mandateMaxYears * 52, pct: S.agency.comm[p.sp], agent: agentId, since: S.week };
  if (['scout', 'analyst'].includes(S.staff[scoutId]?.role)) { p.mand.scout = scoutId; S.staff[scoutId].found = (S.staff[scoutId].found || 0) + 1; }
  p.sat = randi(66, 78);
  S.known[p.id] = { lo: p.ab, hi: p.ab, plo: Math.max(p.ab, p.pot - 2), phi: p.pot + 2, w: S.week, exact: true };
  S.stats.signed++;
  S.agency.rep[p.sp] = clamp(S.agency.rep[p.sp] + Math.max(0.05, (p.ab - 50) / 120), 0, 99);
  if (prev && S.rivals[prev]) S.rivals[prev].rep[p.sp] = clamp(S.rivals[prev].rep[p.sp] - 0.3, 5, 99);
  const ag = S.staff[agentId];
  addNews(S, `✍️ ${ag ? `Mission réussie pour ${ag.n} : ` : ''}${p.n} signe un mandat avec l'agence${prev && S.rivals[prev] ? ` (quitte ${S.rivals[prev].name})` : ''}.`, 'good', p.id,
    { det: commPreview(S, 'mandate', p).map(commText).concat(p.sal ? [] : ['Pas de salaire pour l\'instant (sans club) : les commissions viendront avec son prochain contrat.']) });
}

export function releaseClient(S, p, reason = '', toRival = null) {
  p.ag = toRival;
  p.mand = null;
  p.wantsMove = false;
  S.approvals = S.approvals.filter((a) => a.data.pid !== p.id);
  S.stats.lost++;
  addNews(S, `👋 ${p.n} quitte l'agence${toRival ? ` pour ${S.rivals[toRival].name}` : ''}. ${reason}`, 'bad', p.id);
}

// ---------- Négociations ----------
// Le club (ou la marque) a une limite cachée. On peut la chercher en plusieurs allers-retours ;
// trop demander ou trop insister fait claquer la porte.
const NEGO_KEYS = { transfer: ['fee', 'sal', 'years'], contract: ['sal', 'bonus', 'years'], renewal: ['sal', 'years'], sponsor: ['amt', 'years'], fight: ['purse'] };
// Champs négociables présents dans ce dossier (les anciens dossiers n'ont pas de prime de signature)
const nKeys = (a) => (NEGO_KEYS[a.type] || []).filter((k) => a.data[k] != null);
// Prime de signature d'un joueur libre : elle compense l'absence d'indemnité de transfert.
// Elle dépend du salaire et surtout de la valeur du joueur.
export function signingBonus(p, sal) {
  const byVal = (p.sp === 'foot' ? 0.18 : p.sp === 'auto' ? 0.04 : 0.1) * (p.val || 0);
  return Math.round(Math.max(sal * rand(0.35, 0.8), byVal * rand(0.7, 1.3)) / 1000) * 1000;
}
// Taux de commission de l'agence sur une prime de signature
export const bonusRate = (S, p) => (p.sp === 'foot' ? transferRate(S, p) : salaryCommissionRate(S, p, p.sal || 0) || COMMISSION_RULES[p.sp].salaryDefault);
const negoRound = (k, v) => (k === 'years' ? clamp(Math.round(v), 1, 5) : k === 'fee' ? Math.round(v / 10000) * 10000 : Math.round(v / 1000) * 1000);
export const negoParty = (S, a) => (a.type === 'sponsor' ? a.data.brand : a.type === 'fight' ? a.data.promoter : S.clubs[a.data.buyer || a.data.club || S.players[a.data.pid]?.club]?.name || 'Le club');
export const analystNego = (S) => AN.negoSkill(S) / 2;
const yrsText = (o) => (o.years ? ` · ${o.years} an${o.years > 1 ? 's' : ''}` : '');
export function negoText(a, o) {
  if (a.type === 'transfer') return `${money(o.fee)} d'indemnité · ${money(o.sal)}/an${yrsText(o)}`;
  if (a.type === 'sponsor') return `${money(o.amt)}/an${yrsText(o)}`;
  if (a.type === 'fight') return `${money(o.purse)} de bourse`;
  if (a.type === 'contract' && o.bonus != null) return `${money(o.sal)}/an · prime ${money(o.bonus)}${yrsText(o)}`;
  return `${money(o.sal)}/an${yrsText(o)}`;
}
function negoLimits(S, a) {
  // Après une pré-négociation par un directeur, la marge restante se calcule depuis l'offre d'origine
  const d = a.orig ? { ...a.data, ...a.orig } : a.data; const p = S.players[d.pid];
  const c = S.clubs[d.buyer || d.club || p?.club];
  const bonus = AN.negoRoom(S) + (c?.rel || 0) / 400 + S.boss.image / 500 + (p && p.form > 3 ? 0.04 : 0) + (a.type === 'fight' && a.data.title ? 0.08 : 0) + (p && a.type !== 'sponsor' && c ? Math.max(0, p.ab - avgSquad(S, c.id)) / 100 : 0);
  const room = () => 1 + rand(0.06, 0.3) + bonus;
  const lim = {};
  if (a.type === 'transfer') {
    lim.fee = negoRound('fee', Math.max(d.fee * room(), Math.min(p.val * rand(0.95, 1.25), d.fee * 1.7)));
    lim.sal = negoRound('sal', d.sal * room());
  } else if (a.type === 'sponsor') {
    lim.amt = negoRound('amt', d.amt * (room() + 0.1));
    // La marque accepte d'allonger un peu l'engagement, davantage pour un joueur très médiatique
    const yrs = d.years || 1;
    lim.years = clamp(yrs + randi(0, 2) + ((p ? fameOf(S, p) : 0) > 70 ? 1 : 0), yrs, 5);
  }
  else if (a.type === 'fight') lim.purse = negoRound('purse', d.purse * room());
  else lim.sal = negoRound('sal', d.sal * room());
  if (a.type === 'contract' && d.bonus != null) lim.bonus = negoRound('bonus', d.bonus * (room() + 0.15));
  // Durée d'un contrat de joueur : le club accepte une fourchette autour de son offre.
  // Il allonge volontiers pour un jeune talent, rechigne pour un joueur âgé ; après une
  // indemnité de transfert, il refuse un engagement trop court.
  if (a.type !== 'sponsor' && d.years != null && p) {
    const y = d.years;
    const up = randi(0, 2) + (p.age <= 24 ? 1 : 0) - (p.age >= 31 ? 1 : 0) - (p.age >= 34 ? 1 : 0);
    lim.years = clamp(y + up, y, p.age >= 34 ? Math.max(y, 2) : 5);
  }
  if (a.orig) for (const k of Object.keys(lim)) lim[k] = Math.max(lim[k], a.data[k]);
  // Durée minimale acceptée (on peut aussi demander plus court que leur offre)
  if (lim.years != null) {
    const y = d.years;
    lim.yearsLo = a.type === 'sponsor' ? Math.min(y, a.data.years) : Math.max(1, y - (a.type === 'transfer' ? 1 : 2) - (p && p.age >= 31 ? 1 : 0));
    lim.yearsLo = Math.min(lim.yearsLo, a.data.years, y);
  }
  return lim;
}
// Pré-négociation par un directeur avant de transmettre le dossier au PDG (sans risque de rupture :
// il reste prudent et laisse au PDG la marge restante)
export function preNego(S, a, skill) {
  if (!NEGO_KEYS[a.type] || a.neg || a.orig) return null;
  const lim = negoLimits(S, a);
  const share = clamp(0.15 + skill / 20 * 0.5 + gauss() * 0.08, 0.08, 0.75);
  const before = {}; const after = {};
  for (const k of nKeys(a)) { before[k] = a.data[k]; after[k] = Math.max(a.data[k], negoRound(k, a.data[k] + (lim[k] - a.data[k]) * share)); }
  if (nKeys(a).every((k) => after[k] === before[k])) return null;
  a.orig = before;
  Object.assign(a.data, after);
  return { before, after };
}
function negoClose(S, a, vals, msg) {
  Object.assign(a.data, vals);
  dealNegotiated = true;
  let r;
  try { r = HANDLERS[a.type](S, a, 'accept') || {}; } finally { dealNegotiated = false; }
  ORG.onResolved(S, a, 'accept');
  S.approvals = S.approvals.filter((x) => x !== a);
  return { done: true, msg: `${msg} ${r.msg || ''}`.trim() };
}
function negoWalk(S, a) {
  const p = S.players[a.data.pid];
  S.approvals = S.approvals.filter((x) => x !== a);
  const party = negoParty(S, a);
  if (!p) return;
  if (a.type === 'transfer' && playerWantsMove(S, p, S.clubs[a.data.buyer], a.data.sal) > 0.5) p.sat = clamp(p.sat - 10, 0, 100);
  if (a.type === 'renewal') p.noRenew = true;
  addNews(S, `❌ ${party} met fin aux discussions pour ${p.n}${a.type === 'renewal' ? ' : pas de prolongation, il partira libre en fin de contrat' : a.type === 'fight' ? ' : le combat ne se fera pas' : ''}.`, 'bad', p.id);
}
// « Faire négocier » : l'agent référent négocie seul, selon son talent.
function agentNego(S, a, boss = false) {
  const p = S.players[a.data.pid];
  const ag = p?.mand ? S.staff[p.mand.agent] : null;
  const skill = (ag ? ag.a.neg : 8) + (boss ? 4 + S.boss.image / 10 : 0) + AN.negoSkill(S); // préparé par l'analyste
  const lim = negoLimits(S, a);
  const party = negoParty(S, a);
  if (chance(clamp(0.16 - skill / 150, 0.02, 0.15))) { negoWalk(S, a); return { msg: `${ag?.n || 'Votre agent'} a trop tiré sur la corde : ${party} se retire.` }; }
  const share = clamp(0.15 + skill / 20 * 0.65 + gauss() * 0.1, 0.05, 0.95);
  const vals = {};
  for (const k of nKeys(a)) vals[k] = negoRound(k, a.data[k] + (lim[k] - a.data[k]) * share);
  const before = negoText(a, a.data);
  if (p && a.type !== 'sponsor') p.sat = clamp(p.sat + 4, 0, 100);
  return negoClose(S, a, vals, `${ag?.n || 'Votre agent'} obtient ${negoText(a, vals)} (offre initiale : ${before}).`);
}
// Négociation menée par le big boss, tour par tour
export function negoStart(S, aid) {
  const a = S.approvals.find((x) => x.id === aid);
  if (!a || !NEGO_KEYS[a.type]) return { msg: 'Dossier introuvable.' };
  if (a.neg) return { ok: true };
  if (S.boss.vacation > 0) return { msg: 'Vous êtes en vacances.' };
  if (!spendAP(S)) return { msg: 'Pas assez de points d\'action.' };
  const cur = Object.fromEntries(nKeys(a).map((k) => [k, a.data[k]]));
  a.neg = { cur, lim: negoLimits(S, a), round: 0, pat: randi(2, 4), last: false, log: [`${negoParty(S, a)} propose : ${negoText(a, cur)}.`] };
  return { ok: true };
}
export function negoPropose(S, aid, ask) {
  const a = S.approvals.find((x) => x.id === aid);
  const N = a?.neg;
  if (!N) return { msg: 'Négociation introuvable.', done: true };
  const keys = Object.keys(N.cur);
  const lo = N.lim.yearsLo ?? N.cur.years;
  for (const k of keys) ask[k] = k === 'years' ? negoRound(k, clamp(Number(ask[k]) || N.cur[k], 1, 5)) : negoRound(k, Math.max(Number(ask[k]) || 0, N.cur[k]));
  const fits = (k) => (k === 'years' ? ask[k] <= N.lim[k] && ask[k] >= lo : ask[k] <= N.lim[k]);
  const over = (k) => (k === 'years' ? (ask[k] > N.lim[k] ? ask[k] / N.lim[k] - 1 : ask[k] < lo ? lo / ask[k] - 1 : 0) * 0.5 : ask[k] / N.lim[k] - 1);
  N.log.push(`Vous demandez : ${negoText(a, ask)}.`);
  const party = negoParty(S, a);
  if (keys.every(fits)) return negoClose(S, a, ask, `✅ ${party} accepte vos conditions : ${negoText(a, ask)}.`);
  const excess = Math.max(...keys.map(over));
  const walkP = 0.04 + Math.max(0, excess) * 1.1 + N.round * 0.06 + (N.last ? 0.55 : 0);
  if (chance(walkP)) { negoWalk(S, a); return { done: true, msg: `❌ ${party} trouve vos exigences excessives et quitte la table.` }; }
  const nc = {};
  for (const k of keys) {
    if (fits(k)) nc[k] = ask[k];
    else if (k === 'years') { const b = ask[k] > N.lim[k] ? N.lim[k] : lo; nc[k] = negoRound(k, N.cur[k] + (b - N.cur[k]) * rand(0.5, 1)); }
    else nc[k] = negoRound(k, N.cur[k] + (N.lim[k] - N.cur[k]) * rand(0.45, 0.8));
  }
  N.cur = nc; N.round++;
  if (N.round >= N.pat) N.last = true;
  N.log.push(`${N.last ? '⚠️ Dernière offre' : 'Contre-proposition'} de ${party} : ${negoText(a, nc)}.`);
  return { msg: N.last ? `${party} fait sa dernière offre.` : `${party} fait une contre-proposition.` };
}
export function negoAccept(S, aid) {
  const a = S.approvals.find((x) => x.id === aid);
  if (!a) return { msg: 'Dossier introuvable.', done: true };
  return negoClose(S, a, a.neg ? a.neg.cur : {}, `Accord conclu : ${negoText(a, a.neg ? a.neg.cur : a.data)}.`);
}

export function resolveApproval(S, id, opt) {
  const a = S.approvals.find((x) => x.id === id);
  if (!a) return { msg: 'Dossier introuvable.' };
  if (a.data.pid && !S.players[a.data.pid]) { S.approvals = S.approvals.filter((x) => x.id !== id); return { msg: 'Ce joueur a quitté le circuit professionnel.' }; }
  const optDef = a.options.find((o) => o.k === opt);
  if (optDef?.ap && !spendAP(S, optDef.ap)) return { msg: 'Pas assez de points d\'action cette semaine.', keep: true };
  const res = HANDLERS[a.type]?.(S, a, opt) || {};
  if (opt !== 'nego' && opt !== 'boss') ORG.onResolved(S, a, opt);
  if (!res.keep) S.approvals = S.approvals.filter((x) => x.id !== id);
  return res;
}

export function playerWantsMove(S, p, buyerClub, newSal) {
  const cur = clubOf(S, p);
  const repDiff = buyerClub.rep - (cur?.rep || 0);
  let w = repDiff / 10 + (newSal - p.sal) / Math.max(p.sal, 50000) * 1.5;
  if (p.goal === 'bigclub') w += repDiff / 10;
  if (p.goal === 'money') w += (newSal - p.sal) / Math.max(p.sal, 50000);
  if (p.goal === 'family' && leagueById[buyerClub.lg].country !== leagueOf(S, p)?.country) w -= 1.2;
  if (p.goal === 'playtime') w += (p.ab - avgSquad(S, buyerClub.id)) / 8;
  return w;
}

// Ce que le joueur pense d'une offre (transfert, contrat de joueur libre, prolongation), recalculé à l'affichage
export function playerOpinion(S, a) {
  const p = S.players[a.data.pid]; if (!p) return null;
  const club = S.clubs[a.data.buyer || a.data.club || p.club];
  const sal = a.data.sal || p.sal;
  let w = 0; const why = [];
  if (a.type === 'transfer' && club) {
    w = playerWantsMove(S, p, club, sal);
    const cur = clubOf(S, p);
    const rd = club.rep - (cur?.rep || 0);
    if (Math.abs(rd) >= 4) why.push(rd > 0 ? 'club plus prestigieux' : 'club moins prestigieux');
    if (p.goal === 'family' && leagueById[club.lg].country !== leagueOf(S, p)?.country) why.push('ne veut pas quitter son pays');
    if (p.goal === 'playtime') why.push(p.ab >= avgSquad(S, club.id) ? 'il y jouera' : 'peur de ne pas jouer');
  } else if (a.type === 'contract' && club) {
    const exp = expectedSalary(p, club.lg);
    w = 0.6 + (club.rep - 55) / 20 + (sal - exp) / Math.max(exp, 50000) * 1.5 + (a.data.bonus ? Math.min(0.5, a.data.bonus / Math.max(exp, 50000) / 2) : 0);
    if (p.goal === 'bigclub') w += (club.rep - 60) / 15;
    if (p.goal === 'playtime') w += (p.ab - avgSquad(S, club.id)) / 8;
    why.push('libre, il veut retrouver un club');
    if (a.data.bonus) why.push(`prime de ${money(a.data.bonus)}`);
  } else if (a.type === 'renewal' && club) {
    w = (p.sat - 55) / 25 + (sal - p.sal) / Math.max(p.sal, 50000) * 1.5 - (p.wantsMove ? 0.9 : 0);
    if (p.goal === 'bigclub' && club.rep < 60) { w -= 0.5; why.push('rêve d\'un plus grand club'); }
    if (p.wantsMove) why.push('il pensait partir');
  } else return null;
  if (a.type !== 'contract' && sal !== p.sal) why.push(`salaire ${sal > p.sal ? '+' : ''}${Math.round((sal / Math.max(1, p.sal) - 1) * 100)} %`);
  const [icon, label, cls] = w > 0.5 ? ['😍', 'très emballé', 'pos'] : w > 0 ? ['🙂', 'plutôt intéressé', 'pos'] : w > -0.6 ? ['🤔', 'hésite', ''] : ['🙅', a.type === 'renewal' ? 'ne veut pas prolonger' : 'ne veut pas y aller', 'neg'];
  return { icon, label, cls, why, w };
}

function avgSquad(S, clubId) {
  const sq = Object.values(S.players).filter((x) => x.club === clubId);
  return sq.length ? sum(sq, (x) => x.ab) / sq.length : 50;
}

function doTransfer(S, p, buyerId, fee, sal, years) {
  const from = clubOf(S, p);
  const to = S.clubs[buyerId];
  if (p.club && (p.st?.m || p.capsS)) SE.closeStint(S, p, seasonOf(S.week));
  p.joined = S.week;
  if (p.ag === 'P') rejectOtherOffers(S, p.id, buyerId);
  // Montant du transfert affiché dans l'historique (0 = arrivé libre ; rien pour une draft)
  // (-1 = échange entre clubs sans indemnité, courant hors football)
  if (fee > 0) p.inFee = fee; else if (from) p.inFee = -1; else if (!p.college) p.inFee = 0; else delete p.inFee;
  p.club = buyerId; p.sal = Math.round(sal / 1000) * 1000; p.cEnd = contractEnd(S, p, years); p.wantsMove = false; p.college = false;
  p.val = marketValue(p, S);
  if (p.ag === 'P') {
    const det = commPreview(S, fee ? 'transfer' : 'contract', p, { fee, sal: p.sal, years }).map(commText);
    const tr = transferRate(S, p, dealNegotiated);
    const tc = p.sp === 'foot' ? Math.round(fee * tr) : 0;
    if (tc) collectCommission(S, 'Commissions transferts', tc, p);
    if (tc && tr > COMMISSION_RULES.foot.transferBase) p.sat = clamp(p.sat - 3, 0, 100);
    S.stats.transfers++;
    to.rel = clamp((to.rel || 0) + 4, -50, 100);
    if (from) from.rel = clamp((from.rel || 0) - 2, -50, 100);
    S.agency.rep[p.sp] = clamp(S.agency.rep[p.sp] + Math.min(0.8, fee / 8e7 + sal / 3e7), 0, 99);
    addNews(S, `🔁 ${p.n} ${from ? `quitte ${from.name} et ` : ''}rejoint ${to.name}${fee ? ` pour ${money(fee)}` : ''} (${money(p.sal)}/an, ${years} ans).${tc ? ` Commission : ${money(tc)}.` : ''}`, 'good', p.id, { det });
  }
}

const HANDLERS = {
  report(S, a, opt) {
    const p = S.players[a.data.pid];
    if (opt === 'pitch') {
      if (S.pitches.some((x) => x.pid === p.id)) return { msg: `Un démarchage est déjà en cours pour ${p.n} : dossier retiré.` };
      if (p.ag === 'P') return { msg: `${p.n} est déjà client : dossier retiré.` };
      const r = startPitch(S, p.id, a.data.agent); return { msg: r.msg, keep: !r.ok };
    }
    if (opt === 'follow') {
      S.scoutRequests = S.scoutRequests || [];
      S.scoutRequests.push({ pid: p.id, scout: a.data.scout, weeks: 1, follow: true });
      return { msg: 'Le recruteur va le revoir jouer. Rapport affiné la semaine prochaine.' };
    }
    return { msg: 'Dossier classé.' };
  },
  transfer(S, a, opt) {
    const { pid, buyer, fee, sal, years } = a.data;
    const p = S.players[pid];
    if (!p || p.ag !== 'P') return {};
    const wants = playerWantsMove(S, p, S.clubs[buyer], sal);
    if (opt === 'accept') {
      if (wants < -0.6) p.sat = clamp(p.sat - 12, 0, 100); else if (wants > 0.5) p.sat = clamp(p.sat + 10, 0, 100);
      const prev = dealNegotiated; if (a.orig) dealNegotiated = true; // pré-négocié par un directeur
      doTransfer(S, p, buyer, fee, sal, years);
      dealNegotiated = prev;
      return { msg: `Transfert validé. ${p.n} rejoint ${S.clubs[buyer].name}.` };
    }
    if (opt === 'nego' || opt === 'boss') return agentNego(S, a, opt === 'boss');
    if (wants > 0.5) { p.sat = clamp(p.sat - 15, 0, 100); addNews(S, `😠 ${p.n} est furieux que son transfert vers ${S.clubs[buyer].name} ait été refusé.`, 'bad', pid); }
    return { msg: 'Offre refusée.' };
  },
  contract(S, a, opt) { // contrat pour un joueur libre (ou agence libre basket / draft)
    const { pid, club, sal, years, bonus } = a.data;
    const p = S.players[pid];
    if (!p || p.ag !== 'P') return {};
    if (opt === 'accept') {
      const op = playerOpinion(S, a);
      if (op && op.w < -0.6) p.sat = clamp(p.sat - 10, 0, 100);
      doTransfer(S, p, club, 0, sal, years);
      let extra = '';
      if (bonus) {
        // Prime de signature versée par le club au joueur : l'agence touche sa commission dessus
        const c = Math.round(bonus * bonusRate(S, p));
        collectCommission(S, 'Commissions primes de signature', c, p);
        extra = ` Prime de signature : ${money(bonus)} (commission agence ${money(c)}).`;
      }
      p.sat = clamp(p.sat + (bonus ? 10 : 8), 0, 100);
      return { msg: `${p.n} signe à ${S.clubs[club].name}.${extra}` };
    }
    if (opt === 'nego' || opt === 'boss') return agentNego(S, a, opt === 'boss');
    return { msg: 'Proposition déclinée.' };
  },
  renewal(S, a, opt) {
    const { pid, sal, years } = a.data;
    const p = S.players[pid];
    if (!p || p.ag !== 'P' || !p.club) return {};
    const done = (s) => {
      p.sal = Math.round(s / 1000) * 1000; p.cEnd = contractEnd(S, p, years); p.sat = clamp(p.sat + 6, 0, 100);
      // Prime de signature : commission sur la hausse de salaire (pour le foot, payée par le club)
      addNews(S, `📝 ${p.n} prolonge avec ${clubOf(S, p).name} jusqu'en ${2026 + Math.floor(p.cEnd / 52) + 1} (${money(p.sal)}/an).`, 'good', pid, { det: commPreview(S, 'renewal', p, { sal: p.sal, years }).map(commText) });
    };
    if (opt === 'accept') { const op = playerOpinion(S, a); if (op && op.w < -0.6) p.sat = clamp(p.sat - 10, 0, 100); done(sal); return { msg: 'Prolongation signée.' }; }
    if (opt === 'nego' || opt === 'boss') return agentNego(S, a, opt === 'boss');
    p.noRenew = true;
    return { msg: 'Prolongation refusée. Le joueur sera libre en fin de contrat.' };
  },
  mandate(S, a, opt) {
    const p = S.players[a.data.pid];
    if (!p || p.ag !== 'P') return {};
    const rule = COMMISSION_RULES[p.sp];
    if (opt === 'renew') {
      if (a.data.refuses) { releaseClient(S, p, 'Il refuse de prolonger son mandat.'); return { msg: `${p.n} refuse et s'en va.` }; }
      p.mand.end = S.week + rule.mandateMaxYears * 52; p.mand.pct = a.data.pct;
      addNews(S, `🤝 ${p.n} renouvelle son mandat (${pct(a.data.pct, 1)}).`, 'good', p.id);
      return { msg: 'Mandat renouvelé.' };
    }
    if (opt === 'meet') {
      const ok = chance(0.45 + S.boss.image / 200 + agencyRep(S, p.sp) / 300);
      if (ok) { p.mand.end = S.week + rule.mandateMaxYears * 52; p.mand.pct = a.data.pct; p.sat = clamp(p.sat + 15, 0, 100); addNews(S, `🤝 Après un dîner avec le big boss, ${p.n} renouvelle son mandat.`, 'good', p.id); return { msg: 'Il a été convaincu par votre visite. Mandat renouvelé.' }; }
      releaseClient(S, p, 'Même le big boss n\'a pas pu le retenir.');
      return { msg: 'Il n\'a pas changé d\'avis.' };
    }
    releaseClient(S, p, 'Mandat non renouvelé.');
    return { msg: 'Mandat terminé.' };
  },
  poach(S, a, opt) {
    const p = S.players[a.data.pid];
    const rival = S.rivals[a.data.rival];
    if (!p || p.ag !== 'P') return {};
    if (opt === 'counter') {
      p.mand.pct = Math.max(0.01, p.mand.pct - 0.01); p.sat = clamp(p.sat + 18, 0, 100);
      return { msg: `Commission abaissée à ${pct(p.mand.pct, 1)}. ${p.n} reste.` };
    }
    if (opt === 'meet') {
      if (chance(0.6 + S.boss.image / 200)) { p.sat = clamp(p.sat + 20, 0, 100); return { msg: `${p.n} reste fidèle après votre rencontre.` }; }
      releaseClient(S, p, 'Débauché malgré votre intervention.', rival.id); return { msg: 'Il est parti quand même.' };
    }
    if (chance(0.55)) { releaseClient(S, p, `Débauché par ${rival.name}.`, rival.id); return { msg: 'Le joueur est parti.' }; }
    return { msg: 'Le joueur a finalement décliné l\'offre rivale.' };
  },
  raise(S, a, opt) {
    const s = S.staff[a.data.sid];
    if (!s) return {};
    s.raiseAsked = S.week;
    if (opt === 'share') { s.share = clampShare(s, s.share + 0.05); s.mor = clamp(s.mor + 20, 0, 100); return { msg: `${s.n} garde désormais ${pct(s.share)} des commissions.` }; }
    if (opt === 'salary') { s.sal = Math.round(s.sal * 1.15 / 50) * 50; s.mor = clamp(s.mor + 15, 0, 100); return { msg: `Salaire porté à ${money(s.sal)}/mois.` }; } // anciens dossiers
    if (opt === 'bonus') {
      const b = Math.round((s.perfYear || 0) * 0.05 / 500) * 500;
      spend(S, 'Primes exceptionnelles (agents)', b); ORG.bookDiv(S, ORG.homeDiv(S, s), 'out', 'Primes exceptionnelles (agents)', b);
      s.mor = clamp(s.mor + 14, 0, 100); return { msg: `${s.n} reçoit une prime de ${money(b)}.` };
    }
    if (opt === 'promo') { s.level = s.level === 'junior' ? 'confirmé' : 'senior'; if (s.role === 'agent') s.share = clampShare(s, s.share + 0.02); else s.sal = Math.round(s.sal * 1.08 / 50) * 50; s.mor = clamp(s.mor + 12, 0, 100); return { msg: `${s.n} est promu ${s.level}.` }; }
    s.mor = clamp(s.mor - 22, 0, 100);
    return { msg: `${s.n} est déçu. Son moral baisse.` };
  },
  sponsor(S, a, opt) {
    const p = S.players[a.data.pid];
    if (!p || p.ag !== 'P') return {};
    if (opt === 'accept') { addSponsor(S, p, a.data); return { msg: 'Contrat de sponsoring signé.' }; }
    if (opt === 'nego' || opt === 'boss') return agentNego(S, a, opt === 'boss');
    return { msg: 'Offre déclinée.' };
  },
  fight(S, a, opt) {
    const p = S.players[a.data.pid];
    const o = S.players[a.data.opp];
    if (!p || p.ag !== 'P') return {};
    if (opt === 'accept') {
      if (!o || o.fight || o.inj || p.fight || p.inj) return { msg: 'L\'adversaire n\'est plus disponible : combat annulé.' };
      IND.scheduleFight(S, p, o, a.data);
      p.sat = clamp(p.sat + (a.data.title ? 10 : 4), 0, 100);
      addNews(S, `${SPORTS[p.sp].icon} Combat signé : ${p.n} affrontera ${o.n}${a.data.title ? ` (titre ${a.data.belts.join(' / ')})` : ''} le ${fmtDate(a.data.w)} à ${a.data.venue}. Bourse : ${money(a.data.purse)}${a.data.bonus ? ` + ${money(a.data.bonus)} en cas de victoire` : ''}.`, 'good', p.id, { det: commPreview(S, 'fight', p, a.data).map(commText) });
      return { msg: `Combat contre ${o.n} signé.` };
    }
    if (opt === 'nego' || opt === 'boss') return agentNego(S, a, opt === 'boss');
    p.sat = clamp(p.sat - (a.data.title ? 14 : 4), 0, 100);
    if (a.data.title) addNews(S, `😠 ${p.n} ne comprend pas pourquoi vous avez refusé un combat pour le titre.`, 'bad', p.id);
    return { msg: 'Combat refusé.' };
  },
  scandal(S, a, opt) {
    const p = S.players[a.data.pid];
    if (!p) return {};
    if (opt === 'crisis') { spend(S, 'Communication de crise', a.data.cost); return { msg: 'La cellule de crise a limité les dégâts.' }; }
    if (opt === 'drop') { releaseClient(S, p, 'L\'agence se sépare de lui après le scandale.'); S.agency.rep[p.sp] = clamp(S.agency.rep[p.sp] + 0.5, 0, 99); return { msg: 'Vous avez coupé les ponts.' }; }
    // silence : risque pour les sponsors et la réputation
    if (chance(0.6)) {
      const lost = p.spons.length; p.spons = [];
      S.agency.rep[p.sp] = clamp(S.agency.rep[p.sp] - 2, 0, 99);
      addNews(S, `📰 L'affaire ${p.n} prend de l'ampleur. ${lost ? `${lost} sponsor(s) rompent leur contrat.` : 'L\'image de l\'agence en prend un coup.'}`, 'bad', p.id);
      return { msg: 'Le silence a mal tourné.' };
    }
    return { msg: 'L\'affaire s\'est tassée d\'elle-même.' };
  },
  conflict(S, a, opt) {
    const winner = S.staff[opt === 'a' ? a.data.s1 : a.data.s2];
    const loser = S.staff[opt === 'a' ? a.data.s2 : a.data.s1];
    if (!winner || !loser) return {};
    const r = startPitch(S, a.data.pid, winner.id);
    loser.mor = clamp(loser.mor - 12, 0, 100); winner.mor = clamp(winner.mor + 5, 0, 100);
    return { msg: `${winner.n} prend le dossier. ${r.msg}` };
  },
  inquiry(S, a, opt) {
    const legal = a.data.cost;
    if (opt === 'lawyer') { spend(S, 'Frais juridiques', legal); return { msg: 'Le cabinet d\'avocats a bouclé le dossier. Aucune sanction.' }; }
    if (chance(0.5)) { const fine = legal * 3; spend(S, 'Amendes', fine); for (const sp of S.agency.divisions) S.agency.rep[sp] = clamp(S.agency.rep[sp] - 2, 0, 99); addNews(S, `⚖️ La fédération inflige une amende de ${money(fine)} à l'agence.`, 'bad'); return { msg: 'Sanction prononcée.' }; }
    return { msg: 'L\'enquête est classée sans suite.' };
  },
  staffct(S, a, opt) { return ORG.resolveStaffCt(S, a, opt); },
  offer(S, a, opt) { // offre de rachat de l'agence par une agence géante
    if (opt === 'sell') {
      if (!BZ.bossControls(S) && S.board.conf < 50) return { msg: 'Le conseil d\'administration bloque la vente.' };
      S.gameOver = { reason: 'sold', amount: a.data.amount }; return { msg: 'Vous avez vendu l\'agence.' };
    }
    return { msg: 'Offre refusée. Vous restez seul maître à bord.' };
  },
};

// Notoriété d'un sportif (base des offres de sponsoring)
export function fameOf(S, p) {
  const lg = leagueOf(S, p);
  return p.ab + p.form * 0.8 + (lg ? lg.wealth * 4 : 0) + (p.sp === 'bask' && lg?.id === 'LPA' ? 6 : 0) + (FAME_BONUS[lg?.id] || 0) + (p.belts?.length ? 5 : 0) + (p.ind && p.rank <= 10 ? 4 : 0) + agencyRep(S, p.sp) / 12;
}
export const maxSponsors = (p) => (p.fame > 75 ? 4 : 3);
// Montant annuel qu'une marque propose selon la notoriété
export function sponsorAmount(fame) {
  if (fame <= 64) return Math.round((4000 + Math.max(0, fame - 52) * 1000) * rand(0.8, 1.25) / 500) * 500;
  return Math.round(15000 * Math.exp((fame - 64) / 6.5) * rand(0.7, 1.3) / 1000) * 1000;
}
// Crée une offre de sponsoring (spontanée, suite à une recherche de l'agent, ou renouvellement)
export function sponsorOffer(S, p, o = {}) {
  const fame = fameOf(S, p);
  const local = fame <= 64 && !o.brand;
  const pool = (local ? LOCAL_BRANDS : BRANDS).filter((b) => !p.spons.some((s) => s.brand === b));
  const brand = o.brand || pick(pool.length ? pool : BRANDS);
  const amt = o.amt || sponsorAmount(fame);
  const years = randi(1, 3);
  const com = amt * S.agency.comm.sponsor;
  if (!o.renew && !o.search && com <= S.agency.thresholds.sponsorAuto) { addSponsor(S, p, { brand, amt, years }); return; }
  const who = o.search ? `Suite aux démarches de ${agentOf(S, p)?.n || 'votre agent'}, ` : '';
  addApproval(S, {
    type: 'sponsor', title: `${o.renew ? 'Renouvellement sponsoring' : 'Sponsoring'} : ${p.n}`, icon: '💼', sub: `${brand}${local ? ' · partenaire local' : ''}`,
    body: o.renew ? `Le contrat de ${p.n} avec ${brand} arrive à son terme. La marque propose de prolonger : ${money(amt)}/an pendant ${years} an(s) (avant : ${money(o.prev)}/an). Votre commission : ${money(com)}/an (${pct(S.agency.comm.sponsor)}).`
      : `${who}${brand} veut faire de ${p.n} ${local ? 'son partenaire' : 'son ambassadeur'} : ${money(amt)}/an pendant ${years} an(s). Votre commission : ${money(com)}/an (${pct(S.agency.comm.sponsor)}).`,
    data: { pid: p.id, brand, amt, years }, exp: S.week + 3,
    options: [{ k: 'accept', label: 'Signer', style: 'primary' }, { k: 'nego', label: 'Faire négocier', style: '' }, { k: 'boss', label: 'Négocier moi-même (1 PA)', style: '', ap: 1 }, { k: 'refuse', label: 'Refuser', style: 'ghost' }],
    def: 'accept',
  });
}
// L'agent démarche des marques pour un client (une fois toutes les 8 semaines par joueur)
export const SPONSOR_COOLDOWN = 8;
export function sponsorSearch(S, pid) {
  const p = S.players[pid];
  if (!p || p.ag !== 'P') return 'Joueur introuvable.';
  if (p.spons.length >= maxSponsors(p)) return `${p.n} a déjà ${p.spons.length} sponsors : c'est le maximum pour son image.`;
  if (S.week - (p.sponsAsk ?? -99) < SPONSOR_COOLDOWN) return `Recherche déjà faite récemment. Prochaine possible le ${fmtDate(p.sponsAsk + SPONSOR_COOLDOWN)}.`;
  p.sponsAsk = S.week;
  S.sponsorSearch = S.sponsorSearch || [];
  S.sponsorSearch.push({ pid, due: S.week + randi(1, 3) });
  return `${agentOf(S, p)?.n || 'Votre agent'} démarche des marques pour ${p.n}. Réponse sous 1 à 3 semaines.`;
}
function runSponsorSearch(S) {
  S.sponsorSearch = (S.sponsorSearch || []).filter((r) => {
    if (r.due > S.week) return true;
    const p = S.players[r.pid];
    if (!p || p.ag !== 'P') return false;
    const ag = agentOf(S, p);
    const fame = fameOf(S, p);
    const c = clamp((fame - 44) / 40 + ((ag?.a.net || 8) - 10) / 40 + (ORG.sponsorFactor(S, p) - 1) * 0.3, 0.08, 0.9);
    if (chance(c) && !hasApproval(S, 'sponsor', p.id)) sponsorOffer(S, p, { search: true });
    else addNews(S, `💼 Aucune marque n'a donné suite pour ${p.n} cette fois-ci${fame < 55 ? ' : il doit encore se faire un nom' : ''}.`, 'info', p.id);
    return false;
  });
}

function addSponsor(S, p, d) {
  p.spons.push({ brand: d.brand, amt: d.amt, end: S.week + d.years * 52, pct: S.agency.comm.sponsor });
  S.agency.rep[p.sp] = clamp(S.agency.rep[p.sp] + Math.min(0.5, d.amt / 1e7), 0, 99);
  addNews(S, `💼 ${p.n} signe avec ${d.brand} : ${money(d.amt)}/an pendant ${d.years} an(s).`, 'good', p.id, { det: commPreview(S, 'sponsor', p, d).map(commText) });
}

// ---------- Actions du big boss ----------
export function bossMeetClient(S, pid) {
  const p = S.players[pid];
  if (!spendAP(S)) return 'Pas assez de points d\'action.';
  const gain = randi(8, 16) + Math.round(S.boss.image / 10);
  p.sat = clamp(p.sat + gain, 0, 100);
  p.metBoss = S.week;
  return `Déjeuner avec ${p.n} : satisfaction +${gain}.`;
}
export function bossJoinPitch(S, pid) {
  const x = S.pitches.find((y) => y.pid === pid);
  if (!x || x.boss) return 'Déjà accompagné.';
  if (!spendAP(S)) return 'Pas assez de points d\'action.';
  x.boss = true;
  return 'Vous accompagnerez l\'agent lors de la présentation de l\'agence.';
}
export function bossClubLunch(S, cid) {
  if (!spendAP(S)) return 'Pas assez de points d\'action.';
  const c = S.clubs[cid];
  const g = randi(6, 14);
  c.rel = clamp((c.rel || 0) + g, -50, 100);
  return `Déjeuner avec la direction de ${c.name} : relation +${g}.`;
}
export function bossTeamMeeting(S) {
  if (!spendAP(S, 2)) return 'Il faut 2 points d\'action.';
  for (const s of staffList(S)) s.mor = clamp(s.mor + randi(5, 10), 0, 100);
  return 'Réunion d\'équipe : le moral du staff remonte.';
}
export function bossInterview(S, cid) {
  const c = S.market.find((x) => x.id === cid);
  if (!c || c.interviewed) return 'Déjà reçu en entretien.';
  if (!spendAP(S)) return 'Pas assez de points d\'action.';
  c.interviewed = true;
  return `Entretien terminé avec ${c.n}. Ses vraies compétences sont maintenant connues.`;
}

// ---------- Gestion de l'entreprise ----------
// Rôles qui exigent une licence dans un sport
export const LICENSED_ROLES = ['agent', 'scout', 'director'];
export const HUNTER_COST = 5000; // par catégorie de poste recherchée
export const HUNTER_PER_ROLE = 4;
// Chasseur de têtes ciblé : 5 000 € par poste choisi, 4 profils par poste, répartis entre les sports choisis
export function hunterSearch(S, roles, sports) {
  roles = roles.filter((r) => ROLES[r]);
  if (!roles.length) return { msg: 'Choisissez au moins un poste.' };
  const cost = HUNTER_COST * roles.length;
  if (S.agency.cash < cost) return { msg: 'Trésorerie insuffisante.' };
  const sps = (sports || []).filter((x) => SPORT_IDS.includes(x));
  const pool = sps.length ? sps : S.agency.divisions;
  spend(S, 'Recrutement', cost);
  const out = [];
  for (const role of roles) {
    for (let i = 0; i < HUNTER_PER_ROLE; i++) {
      const sport = LICENSED_ROLES.includes(role) ? pool[i % pool.length] : null;
      out.push(makeCandidate(S, role, 'hunter', sport));
    }
  }
  S.market = out.concat(S.market.filter((c) => !out.includes(c))).slice(0, Math.max(14, out.length + 8));
  return { ok: true, out, cost, msg: `Le chasseur de têtes vous présente ${out.length} profils (${money(cost)}).` };
}
function makeCandidate(S, role, channel, sport, intern = false) {
  const repAvg = Math.max(...S.agency.divisions.map((sp) => S.agency.rep[sp] || 0)) + office(S).prestige * 2;
  const baseQ = clamp(6 + repAvg / 12, 6, 15);
  const q = (channel === 'hunter' ? baseQ + randi(3, 6) : baseQ + randi(-3, 2)) + ORG.candidateBonus(S) - (intern ? 4 : 0);
  const s = genStaff(S, role, q, { sport: sport || pick(S.agency.divisions.concat(S.agency.divisions, [pick(SPORT_IDS)])), intern });
  return finishCandidate(S, s, role, channel, intern);
}
export function refreshMarket(S, channel = 'free') {
  const cnt = channel === 'hunter' ? 5 : 9;
  const out = [];
  for (let i = 0; i < cnt; i++) {
    const big = S.agency.office >= 2 || Object.keys(S.staff).length >= 6;
    const role = weightedPick(Object.keys(ROLES), (r) => (r === 'director' ? (big ? 0.6 : 0.15) : r === 'coo' ? (S.agency.office >= 2 ? 0.25 : 0) : r === 'manager' ? (S.agency.branches.length ? 0.4 : 0)
      : ROLES[r].exec ? (big ? 0.25 : 0.08) : r === 'agent' ? 3 : r === 'secretary' ? 1.5 : 2));
    const intern = !ROLES[role].exec && channel !== 'hunter' && chance(0.22);
    out.push(makeCandidate(S, role, channel, null, intern));
  }
  if (channel === 'free') { S.market = out; S.marketWeek = S.week; } else S.market = out.concat(S.market).slice(0, 14);
  return out;
}
function finishCandidate(S, s, role, channel, intern) {
    if (channel === 'hunter') { s.sal = Math.round(s.sal * 1.1 / 50) * 50; }
    if (role === 'agent' && !intern) {
      // Agent à la commission : pas de fixe, mais une prime d'arrivée. Certains sont en poste chez un concurrent :
      // il faut alors payer une indemnité pour les libérer.
      const sk = staffSkill(s);
      s.prime = Math.round(clamp((sk - 6) * 1200 * rand(0.8, 1.3), 0, 30000) / 500) * 500;
      const rivals = Object.values(S.rivals || {}).filter((r) => r.alive);
      if (rivals.length && chance(channel === 'hunter' ? 0.45 : 0.15)) {
        s.from = pick(rivals).name;
        s.buyout = Math.round(sk * 1800 * rand(0.8, 1.4) / 500) * 500;
      }
    }
    s.fuzz = channel === 'hunter' ? 1 : 3;
    return s;
}

// Coût d'embauche : prime d'arrivée (+ indemnité au concurrent) pour un agent, un demi-mois de salaire sinon
export const hireCost = (c) => (c.role === 'agent' && c.ct?.t !== 'stage' ? (c.prime || 0) + (c.buyout || 0) : Math.round(c.sal * 0.5));
export function hireStaff(S, cid) {
  const c = S.market.find((x) => x.id === cid);
  if (!c) return 'Candidat introuvable.';
  if (Object.keys(S.staff).length >= BZ.staffCapacity(S)) return `Vos locaux sont pleins (${BZ.staffCapacity(S)} places). Déménagez ou ouvrez un bureau régional.`;
  if (ROLES[c.role].minOffice && S.agency.office < ROLES[c.role].minOffice) return `Un ${ROLES[c.role].name.toLowerCase()} demande au moins un bureau moyen.`;
  // Les bons profils hésitent à rejoindre une petite agence
  const repNeed = (staffSkill(c) - 10) * 4;
  const rep = Math.max(...SPORT_IDS.map((sp) => S.agency.rep[sp] || 0)) + office(S).prestige * 2;
  if (repNeed > rep + 12 && !chance(0.35)) { S.market = S.market.filter((x) => x.id !== cid); return `${c.n} a décliné : votre agence n'est pas encore assez prestigieuse pour lui.`; }
  const hire = { ...c }; delete hire.fuzz; delete hire.interviewed;
  hire.hired = S.week; hire.mor = 75;
  S.staff[hire.id] = hire;
  S.market = S.market.filter((x) => x.id !== cid);
  ORG.onHire(S, hire);
  const cost = hireCost(hire);
  spend(S, 'Recrutement', cost);
  ORG.bookDiv(S, ORG.homeDiv(S, hire), 'out', 'Recrutement', cost);
  if (hire.from) addNews(S, `🤝 Vous débauchez ${hire.n} de chez ${hire.from} : indemnité de ${money(hire.buyout)} versée.`, 'info');
  delete hire.from; delete hire.buyout; delete hire.prime;
  addNews(S, `🆕 ${hire.n} rejoint l'agence comme ${hire.ct?.t === 'stage' ? 'stagiaire ' + ROLES[hire.role].name.toLowerCase() : hire.post ? ORG.postLabel(hire.post).toLowerCase() : ROLES[hire.role].name.toLowerCase()}${hire.ct?.t === 'cdd' ? ` (CDD jusqu'au ${fmtDate(hire.ct.end)})` : hire.ct?.t === 'stage' ? ' (6 mois)' : ' (CDI)'}.`, 'good', null, { msg: true });
  return `${hire.n} est embauché·e.`;
}

export function fireStaff(S, sid) {
  const s = S.staff[sid];
  if (!s) return '';
  const indem = ORG.severance(S, s);
  spend(S, s.ct?.t === 'stage' ? 'Fin de stage' : 'Indemnités de licenciement', indem);
  removeStaff(S, sid);
  for (const o of staffList(S)) o.mor = clamp(o.mor - (s.ct?.t === 'stage' ? 1 : 3), 0, 100);
  addNews(S, `🚪 ${s.n} ${s.ct?.t === 'stage' ? 'termine son stage plus tôt' : 'est licencié·e'}${indem ? ` (indemnités : ${money(indem)})` : ''}.`, 'info');
  return `${s.n} a quitté l'agence. Ses clients restent chez vous (clause de non-sollicitation).`;
}

export function removeStaff(S, sid) {
  delete S.staff[sid];
  reassignClientsOf(S, sid);
  S.pitches = S.pitches.filter((x) => x.agent !== sid);
  S.approvals = S.approvals.filter((a) => a.data.sid !== sid);
}

function reassignClientsOf(S, sid) {
  for (const p of clients(S).filter((x) => x.mand.agent === sid)) {
    const a = bestAgentFor(S, p.sp);
    p.mand.agent = a ? a.id : null;
    p.sat = clamp(p.sat - 5, 0, 100);
  }
}

export function trainLicense(S, sid, sport) {
  const s = S.staff[sid];
  const cost = Math.round(18000 * (ORG.holder(S, 'drh') ? 0.75 : 1));
  if (s.lic.includes(sport)) return 'Déjà licencié.';
  if (s.training || s.course) return 'Formation déjà en cours.';
  spend(S, 'Licences et formations', cost);
  ORG.bookDiv(S, sport, 'out', 'Licences et formations', cost);
  s.training = { sport, until: S.week + 8 };
  return `${s.n} commence la formation de licence ${SPORTS[sport].name} (8 semaines, ${money(cost)}).`;
}

export function openDivision(S, sport) {
  const cost = 120000;
  if (S.agency.divisions.includes(sport)) return 'Division déjà ouverte.';
  if (!SPORTS[sport].available) return 'Cette division arrive dans une prochaine phase.';
  spend(S, 'Ouverture de division', cost);
  ORG.bookDiv(S, sport, 'out', 'Ouverture de division', cost);
  S.agency.divisions.push(sport);
  S.agency.rep[sport] = Math.max(S.agency.rep[sport], 6);
  addNews(S, `🏟️ Ouverture de la division ${SPORTS[sport].name}. Il faut maintenant des agents licenciés et des recruteurs.`, 'good');
  return `Division ${SPORTS[sport].name} ouverte (${money(cost)}).`;
}

export function moveOffice(S, lvl) {
  const o = OFFICES[lvl - 1];
  const n = Object.keys(S.staff).length;
  const capO = o.cap + (S.agency.branches?.length || 0) * BZ.BRANCH_CAP;
  if (n > capO) return `Trop de personnel (${n}) pour ${capO} places.`;
  let sold = '';
  if (S.agency.owned) sold = ` ${BZ.sellBuilding(S)}`;
  const cost = Math.round(o.rent * city(S).rent * 2);
  spend(S, 'Déménagement', cost);
  S.agency.office = lvl;
  addNews(S, `🏢 L'agence s'installe : ${o.name}.`, 'good');
  return `Déménagement effectué (${money(cost)}).${sold}`;
}

export function buyItem(S, id) {
  const it = PURCHASES.find((x) => x.id === id);
  if (S.boss.cash < it.price) return 'Patrimoine personnel insuffisant.';
  S.boss.cash -= it.price;
  S.boss.items.push({ id, value: it.price, cost: it.price, w: S.week });
  S.boss.image += it.image;
  return `${it.icon} ${it.name} acheté·e.`;
}
// Revente au prix du marché, moins 5 % de frais (intermédiaire, enchères, agence immobilière)
export const ITEM_SALE_FEE = 0.05;
export const itemSalePrice = (it) => Math.round(it.value * (1 - ITEM_SALE_FEE));
export function sellItem(S, idx) {
  const it = S.boss.items[idx]; if (!it) return '';
  const def = PURCHASES.find((x) => x.id === it.id);
  const price = itemSalePrice(it);
  S.boss.cash += price;
  S.boss.image = Math.max(0, S.boss.image - def.image);
  S.boss.items.splice(idx, 1);
  const gain = price - (it.cost ?? it.value);
  return `${def.name} revendu·e ${money(price)} (${gain >= 0 ? 'plus-value' : 'moins-value'} de ${money(Math.abs(gain))}).`;
}

// ---------- Placements du PDG ----------
export const invValue = (S, h) => (INVESTMENTS.find((x) => x.id === h.id).venture ? h.cost : Math.round(h.units * S.mkt[h.id]));
export function invest(S, id, amount) {
  const d = INVESTMENTS.find((x) => x.id === id);
  amount = Math.round(Number(amount) || 0);
  if (!d) return 'Placement inconnu.';
  if (amount < d.min) return `Minimum : ${money(d.min)}.`;
  if (amount > S.boss.cash) return 'Patrimoine liquide insuffisant.';
  S.boss.cash -= amount;
  const net = amount * (1 - d.fee);
  const h = S.boss.inv.find((x) => x.id === id && !d.venture);
  if (h) { h.units += net / S.mkt[id]; h.cost += amount; }
  else S.boss.inv.push({ id, units: net / S.mkt[id], cost: amount, w: S.week });
  return `${d.icon} ${money(amount)} placés : ${d.name}${d.fee ? ` (frais ${money(amount * d.fee)})` : ''}.`;
}
export function divest(S, idx, part = 1) {
  const h = S.boss.inv[idx]; if (!h) return '';
  const d = INVESTMENTS.find((x) => x.id === h.id);
  if (d.venture) return 'Une participation dans une start-up ne se revend pas : il faut attendre un rachat (ou une faillite).';
  const val = invValue(S, h) * part;
  const cost = h.cost * part;
  S.boss.cash += Math.round(val);
  if (part >= 1) S.boss.inv.splice(idx, 1); else { h.units *= 1 - part; h.cost -= cost; }
  const g = val - cost;
  return `${d.icon} Vente : ${money(val)} encaissés (${g >= 0 ? 'gain' : 'perte'} de ${money(Math.abs(g))}).`;
}
function monthlyMarkets(S) {
  S.mkt = S.mkt || {};
  const crash = chance(0.012);
  for (const d of INVESTMENTS) {
    if (d.venture) continue;
    let m = Math.exp(d.mu / 12 - d.vol * d.vol / 24 + d.vol / Math.sqrt(12) * gauss());
    if (crash && d.vol >= 0.15) m *= rand(0.7, 0.85);
    S.mkt[d.id] = Math.round((S.mkt[d.id] || 100) * m * 1000) / 1000;
  }
  if (crash && S.boss.inv.some((h) => INVESTMENTS.find((x) => x.id === h.id).vol >= 0.15)) addNews(S, '📉 Krach boursier : les marchés chutent brutalement. Vos placements à risque perdent de la valeur.', 'bad', null, { msg: true });
  // Loyers et start-ups
  for (const h of S.boss.inv.slice()) {
    const d = INVESTMENTS.find((x) => x.id === h.id);
    if (d.rent) S.boss.cash += Math.round(invValue(S, h) * d.rent / 12);
    if (d.venture && S.week - h.w > 12) {
      if (chance(0.012)) { const x = rand(3, 10); const v = Math.round(h.cost * x); S.boss.cash += v; S.boss.inv.splice(S.boss.inv.indexOf(h), 1); addNews(S, `🚀 Jackpot : la start-up dans laquelle vous avez investi est rachetée ! ${money(h.cost)} deviennent ${money(v)} (×${x.toFixed(1)}).`, 'good', null, { msg: true }); }
      else if (chance(0.02)) { S.boss.inv.splice(S.boss.inv.indexOf(h), 1); addNews(S, `💥 La start-up dans laquelle vous aviez placé ${money(h.cost)} fait faillite. Mise perdue.`, 'bad', null, { msg: true }); }
    }
  }
  // Biens : prix du marché
  for (const it of S.boss.items) {
    const def = PURCHASES.find((x) => x.id === it.id);
    it.value = Math.max(1000, Math.round(it.value * Math.exp(def.appreciate / 12 + (def.vol || 0.05) / Math.sqrt(12) * gauss() * 0.8)));
  }
}
export function takeVacation(S, id) {
  const v = VACATIONS.find((x) => x.id === id);
  if (S.boss.vacation > 0) return 'Vous êtes déjà en vacances.';
  if (S.boss.cash < v.price) return 'Patrimoine personnel insuffisant.';
  S.boss.cash -= v.price;
  S.boss.vacation = v.weeks;
  S.boss.vacEnergy = v.energy;
  return `Départ : ${v.name}. Pendant ${v.weeks} semaine(s), vous ne pourrez rien valider vous-même — les dossiers urgents attendront ou suivront la délégation.`;
}

// ---------- Simulation hebdomadaire ----------
export function advanceWeek(S) {
  if (S.gameOver) return;
  S.weekLog = [];
  const prevMonth = monthKey(S.week);
  S.week++;
  const w = S.week;
  const wy = weekOfYear(w);

  if (wy === 0) newSeason(S);
  for (const sp of SPORT_IDS) if (SPORTS[sp].cy === wy) yearRollover(S, sp);
  calendarNews(S, wy);

  const str = SE.clubStrengths(S);
  simulateMatches(S);
  raceNews(S, SE.playLeagueWeek(S, str));
  seasonEvents(S, str);
  for (const sp of ['foot', 'bask']) if (SE.isIntlWeek(sp, w)) intlWeek(S, sp);
  individualWeek(S, wy);
  progressTraining(S);
  runScouting(S);
  runPitches(S);
  runMarket(S);
  runContracts(S);
  runRandomEvents(S);
  runSponsorSearch(S);
  ORG.weekly(S);
  expireApprovals(S);
  for (const sp of SPORT_IDS) if (SPORTS[sp].draft?.wy === wy) runDraft(S, sp);

  if (monthKey(w) !== prevMonth) monthly(S, prevMonth);
  if (wy === 25) publishRankings(S);

  // Big boss : énergie, vacances, points d'action
  if (S.boss.vacation > 0) {
    S.boss.vacation--;
    S.boss.energy = clamp(S.boss.energy + S.boss.vacEnergy / Math.max(1, S.boss.vacation + 1), 0, 100);
    S.boss.ap = 0;
    if (S.boss.vacation === 0) addNews(S, '🌴 Retour de vacances. Vous êtes en pleine forme.', 'good');
  } else {
    const load = Object.keys(S.staff).length / 12 + clients(S).length / 25;
    S.boss.energy = clamp(S.boss.energy - 1.1 - load * 0.6 + (S.agency.office >= 2 ? 0.3 : 0) + ORG.energyRelief(S), 0, 100);
    S.boss.ap = 2 + Math.ceil(S.boss.energy / 25);
  }
  if (S.boss.energy < 15 && !S.lowEnergyWarned) { addNews(S, '😮‍💨 Vous êtes épuisé. Prenez des vacances (onglet Vie perso) pour retrouver des points d\'action.', 'bad'); S.lowEnergyWarned = true; }
  if (S.boss.energy > 40) S.lowEnergyWarned = false;

  // Faillite
  if (S.agency.cash < -150000) {
    S.debtWeeks = (S.debtWeeks || 0) + 1;
    if (S.debtWeeks === 1) addNews(S, '🚨 Trésorerie en dessous de -150 k€. Au bout de 12 semaines, la banque fermera l\'agence.', 'bad');
    if (S.debtWeeks >= 12) S.gameOver = { reason: 'bankrupt' };
  } else S.debtWeeks = 0;
  return S.weekLog;
}

// Fin d'année sportive pour une liste de sports : vieillissement, retraites, archivage des stats, effectifs
function yearEnd(S, sports, histSeason) {
  for (const p of Object.values(S.players)) {
    if (!sports.includes(p.sp)) continue;
    p.age++;
    SE.closeStint(S, p, histSeason(p));
    const retireAge = SPORTS[p.sp].retire;
    if (p.age >= retireAge && chance((p.age - retireAge + 1) * 0.3 + (p.ab < 55 ? 0.2 : 0)) && !p.fight) {
      if (p.ag === 'P') addNews(S, `🏁 ${p.n} annonce sa retraite sportive à ${p.age} ans.`, 'info', p.id);
      else if (p.ab >= 85 && S.agency.divisions.includes(p.sp)) addNews(S, `🏁 ${SPORTS[p.sp].icon} ${p.n} prend sa retraite à ${p.age} ans.`, 'info');
      const clubLg = p.club ? S.clubs[p.club].lg : null;
      const club = p.club;
      if (p.belts?.length) vacateBelts(S, p);
      delete S.players[p.id];
      delete S.known[p.id];
      if (clubLg) genYouth(S, clubLg, club);
      else if (p.ind) genYouth(S, p.lg, null, p.pos);
    }
  }
  // Effectifs : compléter les clubs trop courts, alléger les clubs trop chargés
  const counts = {};
  for (const p of Object.values(S.players)) if (p.club) (counts[p.club] = counts[p.club] || []).push(p);
  for (const c of Object.values(S.clubs)) {
    const lg = leagueById[c.lg];
    if (!sports.includes(lg.sport)) continue;
    const squad = lg.squad || SPORTS[lg.sport].squad;
    const sq = counts[c.id] || [];
    for (let i = sq.length; i < squad; i++) genYouth(S, c.lg, c.id);
    if (lg.sport !== 'auto' && sq.length > squad + 5) {
      for (const p of sq.filter((x) => x.ag !== 'P').sort((a, b) => a.ab - b.ab).slice(0, sq.length - squad - 3)) { p.club = null; p.sal = 0; p.cEnd = 0; delete p.inFee; p.val = marketValue(p, S); }
    }
  }
  // Les sportifs libres sans perspective quittent le circuit professionnel
  for (const p of Object.values(S.players)) {
    if (!sports.includes(p.sp) || p.ind) continue;
    if (!p.club && !p.college && p.ag !== 'P' && !S.pitches.some((x) => x.pid === p.id) && (p.age >= 24 || p.pot < 50) && p.ab < (p.sp === 'auto' ? 70 : 62)) { delete S.players[p.id]; delete S.known[p.id]; }
  }
  // Nouveaux sportifs
  for (const sp of sports) {
    if (sp === 'foot' || sp === 'bask') continue; // géré dans newSeason (vivier commun)
    if (SPORTS[sp].ind) {
      for (const lg of LEAGUES.filter((l) => l.sport === sp)) for (let i = 0; i < (lg.classes ? 4 : 6); i++) genYouth(S, lg.id, null);
    } else if (sp === 'auto') for (let i = 0; i < 5; i++) { const p = genYouth(S, 'F2', null); p.club = null; p.sal = 0; p.cEnd = 0; }
    if (SPORTS[sp].draft && SPORTS[sp].cy != null) for (let i = 0; i < SPORTS[sp].draft.n; i++) genCollegeProspect(S, sp);
  }
  S.pitches = S.pitches.filter((x) => S.players[x.pid]);
  S.scoutRequests = (S.scoutRequests || []).filter((r) => S.players[r.pid]);
  S.approvals = S.approvals.filter((a) => !a.data.pid || S.players[a.data.pid]);
}
function vacateBelts(S, p) {
  const next = IND.classRanking(S, p.sp, p.pos).filter((x) => x !== p && !x.belts?.length)[0];
  if (!next) return;
  next.belts = [...(next.belts || []), ...p.belts];
  if (S.agency.divisions.includes(p.sp) || next.ag === 'P') addNews(S, `${SPORTS[p.sp].icon} Ceinture${p.belts.length > 1 ? 's' : ''} ${p.belts.join(' / ')} laissée${p.belts.length > 1 ? 's' : ''} vacante${p.belts.length > 1 ? 's' : ''} par ${p.n} : ${next.n} est désigné champion.`, next.ag === 'P' ? 'good' : 'info', next.ag === 'P' ? next.id : null);
  p.belts = [];
}

function newSeason(S) {
  const sports = SPORT_IDS.filter((sp) => SPORTS[sp].cy == null);
  yearEnd(S, sports, () => seasonOf(S.week) - 1);
  for (const sp of sports) if (SPORTS[sp].draft) for (let i = 0; i < SPORTS[sp].draft.n; i++) genCollegeProspect(S, sp);
  // Nouveaux jeunes sans club (vivier)
  for (let i = 0; i < 20; i++) { const lg = pick(['AFR', 'FRA2', 'AFR', 'BAFR', 'POR']); const p = genYouth(S, lg, null); p.club = null; p.sal = 0; }
  for (const sp of ['nfl']) for (let i = 0; i < 6; i++) { const p = genYouth(S, DEFAULT_LG[sp], null); p.club = null; p.sal = 0; }
  for (const s of staffList(S)) { s.perfYear = 0; }
  SE.resetTables(S, sports);
  S.offers = [];
  addNews(S, `📅 Nouvelle saison ${2026 + Math.floor(S.week / 52)}-${String(2027 + Math.floor(S.week / 52)).slice(2)} !`, 'info');
}
// Sports sur l'année civile (MLB, sport auto, tennis, boxe, MMA) : bascule à leur propre date
function yearRollover(S, sp) {
  const prevYear = SE.cyYear(sp, S.week - 1);
  yearEnd(S, [sp], () => prevYear);
  if (SPORTS[sp].team) SE.resetTables(S, [sp]);
  if (sp === 'mlb') for (let i = 0; i < 6; i++) { const p = genYouth(S, 'MLB', null); p.club = null; p.sal = 0; }
  if (S.agency.divisions.includes(sp)) addNews(S, `📅 ${SPORTS[sp].icon} Nouvelle saison ${SE.cyYear(sp, S.week)} en ${SPORTS[sp].name.toLowerCase()}.`, 'info');
}

// Résultats des Grands Prix pour les clients
function raceNews(S, races) {
  for (const r of races) {
    const winner = S.players[r.order[0]?.id];
    let mine = false;
    r.order.forEach((x, i) => {
      const p = S.players[x.id];
      if (!p || p.ag !== 'P') return;
      mine = true;
      if (x.dnf) { addNews(S, `🏎️ ${r.race} : abandon pour ${p.n}.`, 'bad', p.id); p.sat = clamp(p.sat - 1, 0, 100); return; }
      const pos = i + 1;
      if (pos === 1) { p.sat = clamp(p.sat + 5, 0, 100); p.form = clamp(p.form + 2, -10, 10); S.agency.rep.auto = clamp(S.agency.rep.auto + (r.lgId === 'F1' ? 0.4 : 0.15), 0, 99); }
      if (pos <= 10 || r.lgId === 'F1') addNews(S, `🏎️ ${r.race} : ${p.n} ${pos === 1 ? 'remporte la course ! 🥇' : pos <= 3 ? `termine sur le podium (${pos}e)` : `termine ${pos}e${pos <= 10 ? ` (${SE.RACE_POINTS[i]} pts)` : ''}`}.`, pos <= 3 ? 'good' : 'info', p.id, { msg: pos <= 3 || r.lgId === 'F1' });
    });
    if (!mine && r.lgId === 'F1' && winner && S.agency.divisions.includes('auto')) addNews(S, `🏎️ ${r.race} : victoire de ${winner.n} (${S.clubs[winner.club]?.name}).`, 'info');
  }
}

// Tennis, boxe et MMA
function individualWeek(S, wy) {
  IND.weeklyIndividuals(S);
  const rateOf = (p) => salaryCommissionRate(S, p, 0);
  // Tennis
  const res = IND.playTennisWeek(S, wy);
  const byEv = new Map();
  for (const r of res) {
    if (r.p.ag === 'P') {
      collectCommission(S, 'Commissions gains (tennis)', Math.round(r.prize * rateOf(r.p)), r.p);
      if (r.idx === 0) { r.p.sat = clamp(r.p.sat + (r.ev.lvl === 'GS' ? 15 : 6), 0, 100); S.agency.rep.tennis = clamp(S.agency.rep.tennis + (r.ev.lvl === 'GS' ? 1.5 : r.ev.lvl === 'M' || r.ev.lvl === 'F' ? 0.5 : 0.15), 0, 99); }
      else if (r.idx >= 5 && r.ev.lvl !== 'GS') r.p.sat = clamp(r.p.sat - 0.5, 0, 100);
    }
    const k = `${r.ev.name}|${r.lgId}`;
    if (!byEv.has(k)) byEv.set(k, { ev: r.ev, lgId: r.lgId, winner: r.winner, mine: [] });
    if (r.p.ag === 'P') byEv.get(k).mine.push(r);
  }
  for (const { ev, lgId, winner, mine } of byEv.values()) {
    const big = ev.lvl === 'GS' || ev.lvl === 'F';
    for (const r of mine) {
      if (r.idx > 4 && !big) continue;
      addNews(S, `🎾 ${ev.name} : ${r.p.n} ${r.idx === 0 ? 'remporte le tournoi ! 🏆' : IND.roundName(r.p, r.idx)} (${money(r.prize)} de gains, ${r.pts} pts). Classement : ${r.p.rank}e.`, r.idx <= 1 ? 'good' : r.idx >= 5 ? 'bad' : 'info', r.p.id, { msg: r.idx <= 3 || big, det: [commText(split(S, r.p, r.prize * rateOf(r.p), `Commission sur les gains (${pct(rateOf(r.p), 1)})`))] });
    }
    if (big && S.agency.divisions.includes('tennis') && winner.ag !== 'P') addNews(S, `🎾 ${ev.name} (${lgId === 'ATP' ? 'messieurs' : 'dames'}) : victoire de ${winner.n}.`, 'info');
  }
  // Combats
  for (const sp of ['boxe', 'mma']) {
    const { results, wantOffer } = IND.playCombatWeek(S, sp);
    const ic = SPORTS[sp].icon;
    for (const r of results) {
      const mineP = [r.a, r.b].filter((p) => p?.ag === 'P');
      if (r.cancelled) { for (const p of mineP) addNews(S, `${ic} Combat annulé pour ${p.n} : blessure${r.a === p ? ` de ${r.b?.n || 'l\'adversaire'}` : ''}.`, 'info', p.id); continue; }
      for (const p of mineP) {
        const e = r.earn[p.id];
        const rate = rateOf(p);
        collectCommission(S, 'Commissions bourses', Math.round(e * rate), p);
        const opp = p === r.a ? r.b : r.a;
        const won = r.w === p;
        const draw = !r.w;
        if (won) { p.sat = clamp(p.sat + (r.beltsWon.length ? 18 : 6), 0, 100); S.agency.rep[sp] = clamp(S.agency.rep[sp] + (r.beltsWon.length ? 2 : 0.3), 0, 99); }
        else if (!draw) p.sat = clamp(p.sat - 3, 0, 100);
        addNews(S, `${ic} ${r.f.ev} : ${p.n} ${draw ? `et ${opp.n} font match nul` : won ? `bat ${opp.n} par ${r.method}${r.beltsWon.length ? ` et devient champion ${r.beltsWon.join(' / ')} ! 🏆` : ''}` : `s'incline face à ${opp.n} (${r.method})${r.beltsWon.length ? ` et perd ses ceintures ${r.beltsWon.join(' / ')}` : ''}`}. Bourse : ${money(e)}. Bilan ${IND.recText(p)}.`, won ? 'good' : draw ? 'info' : 'bad', p.id,
          { det: [commText(split(S, p, e * rate, `Commission sur la bourse${won && r.f.bonus ? ' et la prime' : ''} (${pct(rate, 1)})`))] });
      }
      if (!mineP.length && r.beltsWon.length && S.agency.divisions.includes(sp)) addNews(S, `${ic} ${r.w.n} bat ${r.l.n} par ${r.method} et devient champion ${r.beltsWon.join(' / ')} (${POS_LABEL[r.w.pos].toLowerCase()}).`, 'info');
    }
    for (const p of wantOffer) fightOffer(S, p);
  }
}
// Proposition de combat pour un client (le promoteur trouve un adversaire)
function fightOffer(S, p) {
  if (hasApproval(S, 'fight', p.id)) return false;
  const opp = IND.findOpponent(S, p, { wide: true });
  if (!opp) return false;
  const t = IND.fightTerms(S, p, opp);
  const ic = SPORTS[p.sp].icon;
  addApproval(S, {
    type: 'fight', title: `${t.title ? 'Combat pour le titre' : 'Proposition de combat'} : ${p.n}`, icon: ic, sub: `${t.promoter} · ${POS_LABEL[p.pos]}`,
    body: `${t.promoter} propose ${p.n} (${p.rank}e, ${IND.recText(p)}) contre ${opp.n} (${opp.rank}e, ${IND.recText(opp)}${opp.belts?.length ? `, champion ${opp.belts.join('/')}` : ''}) le ${fmtDate(t.w)} à ${t.venue}. Bourse : ${money(t.purse)}${t.bonus ? ` + prime de victoire ${money(t.bonus)}` : ''}.${t.title ? ` Ceinture${t.belts.length > 1 ? 's' : ''} en jeu : ${t.belts.join(' / ')}.` : ''} ${opp.ab > p.ab + 4 ? 'Adversaire redoutable.' : opp.ab < p.ab - 4 ? 'Adversaire à sa portée.' : 'Combat équilibré.'}`,
    data: { pid: p.id, opp: opp.id, ...t }, exp: S.week + 2,
    options: [{ k: 'accept', label: 'Accepter', style: 'primary' }, { k: 'nego', label: 'Faire négocier', style: '' }, { k: 'boss', label: 'Négocier moi-même (1 PA)', style: '', ap: 1 }, { k: 'refuse', label: 'Refuser', style: 'ghost' }],
    def: 'accept',
  });
  return true;
}
// Le PDG demande à son agent de trouver un combat (sans PA, une fois le repos terminé)
export function requestFight(S, pid) {
  const p = S.players[pid];
  if (!p || p.ag !== 'P' || !SPORTS[p.sp].combat) return 'Réservé aux combattants de l\'agence.';
  if (p.fight) return `${p.n} a déjà un combat prévu le ${fmtDate(p.fight.w)}.`;
  if (p.inj) return `${p.n} est blessé (${p.inj} sem.).`;
  const rest = (p.sp === 'boxe' ? 16 : 12) - (S.week - (p.lastFight ?? -99));
  if (rest > 0) return `${p.n} doit encore récupérer ${rest} semaine(s) depuis son dernier combat.`;
  if (hasApproval(S, 'fight', pid)) return 'Une proposition attend déjà votre réponse dans les dossiers.';
  return fightOffer(S, p) ? 'Un promoteur propose un combat : dossier dans Messages › À décider.' : 'Aucun adversaire disponible pour l\'instant dans sa catégorie. Réessayez dans quelques semaines.';
}


// Annonces du calendrier (ouvertures et fermetures) pour les sports de l'agence
function calendarNews(S, wy) {
  for (const sp of S.agency.divisions) {
    for (const e of SE.CALENDAR[sp]) {
      if (!['mercato', 'intl', 'draft'].includes(e.type) && !(e.type === 'season' && e.from === wy)) continue;
      const d = SE.eventDates(S, e);
      if (e.from === wy) addNews(S, `📅 ${e.ic} ${e.type === 'mercato' ? 'Ouverture' : 'Début'} : ${e.name}${e.to > e.from ? ` (jusqu'au ${SE.dayLabel(d.to, e.type === 'mercato' ? 1 : 6)})` : ''}.`, 'info');
      else if (e.type === 'mercato' && e.to + 1 === wy) addNews(S, `📅 Fermeture : ${e.name}.`, 'info');
      else if (e.type === 'mercato' && e.to - 1 === wy && e.to > e.from) addNews(S, `⏳ ${e.name} : dernière semaine la semaine prochaine.`, 'info');
    }
  }
}

// Titres, coupes et playoffs
function seasonEvents(S, str) {
  const evs = [...SE.crownChampions(S), ...SE.runCups(S, str)];
  for (const ev of evs) {
    const sport = ev.cup ? ev.cup.sport : leagueById[ev.lgId].sport;
    if (ev.winner) {
      const label = ev.cup ? ev.cup.title : leagueById[ev.lgId].name;
      const season = `${seasonOf(S.week)}-${String(seasonOf(S.week) + 1).slice(2)}`;
      for (const p of Object.values(S.players)) {
        if (p.club !== ev.winner) continue;
        (p.titles = p.titles || []).push(`${label} ${season}`);
        if (p.ag === 'P') {
          p.sat = clamp(p.sat + 6, 0, 100); p.form = clamp(p.form + 2, -10, 10);
          addNews(S, `🥇 Votre client ${p.n} remporte ${label} avec ${S.clubs[ev.winner].name} !`, 'good', p.id);
          S.agency.rep[p.sp] = clamp(S.agency.rep[p.sp] + 0.3, 0, 99);
        }
      }
    }
    if (S.agency.divisions.includes(sport) || ev.winner) addNews(S, ev.text, ev.winner ? 'good' : 'info');
  }
}

// Trêve internationale : convocations
function intlWeek(S, sport) {
  const called = SE.callUps(S, sport);
  const mine = called.filter((x) => x.p.ag === 'P');
  for (const { p, first, nat } of mine) {
    p.sat = clamp(p.sat + 3, 0, 100);
    if (first) { p.val = Math.round(p.val * 1.05); addNews(S, `🌍 Première convocation en sélection pour ${p.n} (${NAT_LABEL[nat]}) ! Sa cote grimpe.`, 'good', p.id); }
  }
  const others = mine.filter((x) => !x.first);
  if (others.length) addNews(S, `🌍 Trêve internationale : ${others.map((x) => `${x.p.n} (${NAT_LABEL[x.nat]})`).join(', ')} ${others.length > 1 ? 'sont convoqués' : 'est convoqué'} en sélection.`, 'info', others.length === 1 ? others[0].p.id : null);
  else if (!mine.length && clients(S, sport).length && S.agency.divisions.includes(sport)) addNews(S, '🌍 Trêve internationale : aucun de vos clients n\'est convoqué cette fois.', 'info');
  S.lastCallUps = S.lastCallUps || {};
  S.lastCallUps[sport] = { w: S.week, ids: mine.map((x) => x.p.id) };
}

function simulateMatches(S) {
  const squads = {};
  for (const p of Object.values(S.players)) if (p.club) (squads[p.club] = squads[p.club] || []).push(p);
  for (const [cid, sq] of Object.entries(squads)) {
    const c = S.clubs[cid];
    const sport = leagueById[c.lg].sport;
    const games = SE.roundsThisWeek(S, c.lg);
    for (const p of sq) {
      if (p.inj > 0) { p.inj--; if (p.inj === 0 && p.ag === 'P') addNews(S, `💪 ${p.n} est rétabli.`, 'good', p.id); }
      p.form = clamp(p.form * 0.8 + gauss() * 2, -10, 10);
      p.lastRating = null;
    }
    for (let g = 0; g < games; g++) {
    const avail = sq.filter((p) => p.inj === 0).sort((a, b) => (b.ab + b.form * 0.4) - (a.ab + a.form * 0.4));
    const n = SPORTS[sport].xi;
    let lineup = avail.slice(0, n);
    if (sport === 'mlb') { // 9 frappeurs, un lanceur partant (rotation à 5), quelques releveurs
      const sps = avail.filter((p) => p.pos === 'SP').slice(0, 5);
      c.rot = ((c.rot || 0) + 1) % 5;
      lineup = avail.filter((p) => p.pos !== 'SP' && p.pos !== 'RP').slice(0, 9).concat(sps.length ? [sps[c.rot % sps.length]] : [], avail.filter((p) => p.pos === 'RP' && chance(0.45)).slice(0, 3));
    }
    const avg = sum(lineup, (p) => p.ab) / Math.max(1, lineup.length);
    lineup.forEach((p) => {
      p.st.m++;
      const rating = clamp(6.4 + (p.ab - avg) / 10 + p.form / 7 + gauss() * 0.7, 3, 10);
      p.st.r += rating;
      p.lastRating = Math.round(rating * 10) / 10;
      if (sport === 'foot') {
        const gc = { ATT: 0.42, MIL: 0.14, DEF: 0.04, GB: 0 }[p.pos] * (p.ab / 72) * (1 + p.form / 20);
        if (chance(gc)) p.st.g++;
        if (chance(gc * 0.7 + 0.04)) p.st.a++;
      } else if (sport === 'nfl') nflStats(p);
      else if (sport === 'mlb') mlbStats(p);
      else {
        p.st.pts += Math.max(0, Math.round((p.ab - 35) / 2.4 + gauss() * 5 + p.form / 2));
      }
      if (chance(sport === 'nfl' ? 0.03 : sport === 'mlb' ? 0.004 : 0.012)) {
        p.inj = chance(0.15) ? randi(10, 30) : randi(1, 6);
        if (p.ag === 'P') {
          addNews(S, `🚑 ${p.n} blessé : ${p.inj} semaine(s) d'absence.`, p.inj > 9 ? 'bad' : 'info', p.id);
          if (p.inj > 9) p.sat = clamp(p.sat - 4, 0, 100);
        }
      }
    });
    // Remplaçants sans temps de jeu
    avail.filter((p) => !lineup.includes(p)).forEach((p) => { p.lastRating = null; });
    }
  }
}

// Statistiques : NFL (st.pts = yards, st.g = touchdowns, st.a = sacks / interceptions)
const poisson = (l) => { let k = 0, q = 1; const L = Math.exp(-l); do { k++; q *= Math.random(); } while (q > L); return k - 1; };
function nflStats(p) {
  const f = Math.exp((p.ab - 70) / 25) * (1 + p.form / 25);
  switch (p.pos) {
    case 'QB': p.st.pts += Math.max(0, Math.round(225 * f + gauss() * 60)); p.st.g += poisson(1.6 * f); break;
    case 'RB': p.st.pts += Math.max(0, Math.round(70 * f + gauss() * 25)); p.st.g += poisson(0.5 * f); break;
    case 'WR': p.st.pts += Math.max(0, Math.round(58 * f + gauss() * 25)); p.st.g += poisson(0.38 * f); break;
    case 'TE': p.st.pts += Math.max(0, Math.round(38 * f + gauss() * 18)); p.st.g += poisson(0.25 * f); break;
    case 'DL': case 'LB': p.st.a += poisson((p.pos === 'DL' ? 0.45 : 0.3) * f); break;
    case 'CB': case 'S': p.st.a += poisson(0.1 * f); break;
    case 'K': p.st.pts += poisson(7.5 * f); break;
    default: break;
  }
}
// MLB : frappeurs (st.pts = coups sûrs, st.g = home runs, st.a = points produits) ; lanceurs (st.pts = retraits sur prises, st.g = victoires, st.a = sauvetages)
function mlbStats(p) {
  const f = Math.exp((p.ab - 70) / 30) * (1 + p.form / 30);
  if (p.pos === 'SP') { p.st.pts += poisson(5.5 * f); if (chance(0.38 * f)) p.st.g++; return; }
  if (p.pos === 'RP') { p.st.pts += poisson(1.1 * f); if (chance(0.12 * f)) p.st.a++; return; }
  for (let i = 0; i < 4; i++) if (chance(0.25 * f)) { p.st.pts++; if (chance(0.13 * f)) { p.st.g++; p.st.a += 1 + poisson(0.6); } else if (chance(0.25)) p.st.a++; }
}

function progressTraining(S) {
  for (const s of staffList(S)) {
    if (s.training && S.week >= s.training.until) {
      s.lic.push(s.training.sport);
      addNews(S, `🎓 ${s.n} obtient sa licence ${SPORTS[s.training.sport].name}.`, 'good', null, { msg: true });
      s.training = null;
    }
  }
}

function secretaryLoad(S) {
  const secs = staffList(S, 'secretary');
  const n = Object.keys(S.staff).length;
  const capacity = 3 + sum(secs, (s) => 4 + s.a.rig / 4);
  return n / capacity; // > 1 : surcharge administrative
}

function analystBonus(S, sport) {
  const an = staffList(S, 'analyst');
  return an.length ? Math.max(...an.map((a) => staffSkill(a))) / 3 : 0;
}

export function makeReport(S, p, scout, follow = false) {
  const det = scout ? scout.a.det : 6;
  const width = Math.max(0, Math.round((22 - det - analystBonus(S, p.sp)) / (follow ? 3 : 2)));
  const off = () => randi(-Math.ceil(width / 2), Math.ceil(width / 2));
  const lo = clamp(p.ab + off() - Math.floor(width / 2), 20, 99);
  const plo = clamp(p.pot + off() - Math.floor(width / 2), lo, 99);
  S.known[p.id] = { lo, hi: clamp(lo + width, lo, 99), plo, phi: clamp(plo + width, plo, 99), w: S.week, by: scout?.id };
  return S.known[p.id];
}

function runScouting(S) {
  const load = secretaryLoad(S);
  const penalty = load > 1 ? 0.6 : 1;
  // Demandes explicites (suivis, rapports commandés)
  S.scoutRequests = (S.scoutRequests || []).filter((r) => {
    r.weeks--;
    if (r.weeks > 0) return true;
    const p = S.players[r.pid];
    if (!p) return false;
    const sc = S.staff[r.scout] || staffList(S, 'scout')[0];
    makeReport(S, p, sc, r.follow);
    pushReport(S, p, sc, r.follow);
    return false;
  });
  for (const sc of staffList(S, 'scout')) {
    if (!chance((0.22 + sc.a.det / 70) * penalty * (sc.mor < 30 ? 0.5 : 1))) continue;
    const sport = sc.lic.find((l) => S.agency.divisions.includes(l));
    if (!sport) continue;
    const markets = BZ.allMarkets(S);
    const rep = agencyRep(S, sport);
    const pool = Object.values(S.players).filter((p) => p.sp === sport && p.ag !== 'P' && !S.pitches.some((x) => x.pid === p.id) &&
      !hasApproval(S, 'report', p.id) && (!S.known[p.id] || S.week - S.known[p.id].w > 26) && p.pot >= 48 && p.ab <= rep + 45);
    if (!pool.length) continue;
    const p = weightedPick(pool, (x) => {
      let wgt = Math.max(1, x.pot - 45) * (x.ag ? 1 : 2.2) * (x.age <= 22 ? 1.6 : 1);
      if ((x.club && markets.includes(S.clubs[x.club].lg)) || (x.ind && markets.includes(x.lg))) wgt *= 2.5;
      if (x.college) wgt *= 1.5;
      wgt *= 1 + (sc.a.det - 10) / 20 * (x.pot - x.ab) / 10;
      if (x.ab * 0.75 > rep + 30) wgt *= 0.3; // trop gros pour l'agence aujourd'hui
      return wgt;
    });
    makeReport(S, p, sc);
    pushReport(S, p, sc);
  }
}

// Piste apportée par le réseau d'un directeur
export function networkLead(S, p, h) {
  if (S.approvals.some((a) => a.type === 'report' && a.data.pid === p.id)) return;
  makeReport(S, p, h);
  pushReport(S, p, h, false, true);
}
export function pushReport(S, p, sc, follow, lead = false) {
  const k = S.known[p.id];
  if (S.agency.thresholds.reportAuto > 0 && p.val <= S.agency.thresholds.reportAuto && !follow) {
    const r = startPitch(S, p.id);
    if (r.ok) { addNews(S, `🔭 Délégation : ${sc?.n || 'un recruteur'} a repéré ${p.n} (${p.age} ans), démarchage lancé automatiquement.`, 'info', p.id); return; }
  }
  addApproval(S, {
    type: 'report', title: `${lead === 'data' ? 'Détection statistique' : lead ? 'Piste du réseau' : 'Rapport'} : ${p.n}`, icon: lead === 'data' ? '📊' : lead ? '📇' : '🔭',
    sub: `${p.age} ans · ${clubOf(S, p)?.name || (p.college ? 'Université' : p.ind ? `${POS_LABEL[p.pos] || p.pos}${p.rank ? ` · ${p.rank}e` : ''}` : 'Sans club')}`,
    body: `${sc?.n || 'Votre recruteur'} recommande ${p.n}. Niveau estimé ${k.lo}–${k.hi}, potentiel ${k.plo}–${k.phi}. Valeur ${money(p.val)}. ${p.ag ? `Sous mandat chez ${S.rivals[p.ag].name}.` : 'Sans agent.'}`,
    data: { pid: p.id, scout: sc?.id }, exp: S.week + 4,
    options: [{ k: 'pitch', label: 'Démarcher', style: 'primary' }, { k: 'follow', label: 'Suivi', style: '' }, { k: 'drop', label: 'Classer', style: 'ghost' }],
    def: 'drop',
  });
}

function runPitches(S) {
  S.pitches = S.pitches.filter((x) => {
    x.weeks--;
    if (x.weeks > 0) return true;
    const p = S.players[x.pid];
    const ag = S.staff[x.agent];
    if (!p || !ag || p.ag === 'P') return false;
    const c = pitchChance(S, x);
    if (chance(c)) { signClient(S, p, ag.id, p.ag); ORG.onSigned(S, x, p); }
    else {
      const who = p.ag ? `reste fidèle à ${S.rivals[p.ag].name}` : (p.ab > 60 && chance(0.5) ? `choisit une agence rivale` : 'décline la proposition');
      if (!p.ag && p.ab > 60 && who.includes('rivale')) p.ag = weightedPick(Object.values(S.rivals), (r) => r.rep[p.sp]).id;
      addNews(S, `🙅 ${p.n} ${who} (chance estimée ${Math.round(c * 100)} %).`, 'bad', p.id);
      ag.mor = clamp(ag.mor - 2, 0, 100);
    }
    return false;
  });
}

function pickBuyer(S, p, opts = {}) {
  const cur = clubOf(S, p);
  const seats = p.sp === 'auto' ? autoSeats(S) : null;
  const cands = Object.values(S.clubs).filter((c) => leagueById[c.lg].sport === p.sp && c.id !== p.club && c.rep >= p.ab - 10 && c.rep <= p.ab + 18 && (!seats || (seats[c.id] || 0) < 2));
  if (!cands.length) return null;
  return weightedPick(cands, (c) => 1 + Math.max(0, (c.rel || 0)) / 20 + (opts.up && cur && c.rep > cur.rep ? 2 : 0));
}

// Sport auto : deux baquets par écurie
function autoSeats(S) {
  const n = {};
  for (const p of Object.values(S.players)) if (p.sp === 'auto' && p.club) n[p.club] = (n[p.club] || 0) + 1;
  return n;
}
// ---------- Proposer un client à un club ----------
export function offerCheck(S, p, c, pending = false) {
  if (!p || p.ag !== 'P') return 'Ce joueur n\'est pas votre client.';
  if (p.ind) return `${SPORTS[p.sp].name} : pas de club. ${SPORTS[p.sp].combat ? 'Les combats sont proposés par les promoteurs.' : 'Il joue les tournois selon son classement.'}`;
  if (leagueById[c.lg].sport !== p.sp) return 'Mauvais sport.';
  if (p.club === c.id) return `${p.n} joue déjà à ${c.name}.`;
  if (p.college) return 'Les universitaires passent par la draft.';
  if (p.club && transferLocked(S, p)) return `${p.n} vient d'arriver dans son club : il doit y finir la saison (transférable à partir du ${unlockLabel(S, p)}).`;
  if (p.club && !SPORTS[p.sp].fees) return `En ${SPORTS[p.sp].name.toLowerCase()}, un sportif sous contrat ne change pas d'équipe sur proposition de son agent (échanges entre clubs uniquement) : attendez la fin de son contrat.`;
  if (p.sp === 'auto' && (autoSeats(S)[c.id] || 0) >= 2) return `Les deux baquets de ${c.name} sont occupés.`;
  if (p.club && !isWindowOpen(S, p.sp)) return 'Le mercato est fermé : on ne peut proposer qu\'un joueur libre. Réessayez à l\'ouverture de la fenêtre.';
  if (!pending && (S.offers || []).some((o) => o.pid === p.id && o.club === c.id)) return 'Proposition déjà envoyée à ce club.';
  if (!pending && (S.offers || []).filter((o) => o.pid === p.id).length >= 3) return 'Trois propositions sont déjà en cours pour ce joueur.';
  if (!p.mand?.agent || !S.staff[p.mand.agent]) return 'Ce joueur n\'a pas d\'agent référent.';
  return null;
}
export function offerPlayer(S, pid, cid) {
  const p = S.players[pid]; const c = S.clubs[cid];
  const err = offerCheck(S, p, c);
  if (err) return err;
  S.offers = S.offers || [];
  S.offers.push({ pid, club: cid, weeks: randi(1, 2), w: S.week });
  return `${S.staff[p.mand.agent].n} présente ${p.n} à la direction de ${c.name}. Réponse sous 1 à 2 semaines.`;
}
export function offerChance(S, p, c) {
  const fit = 1 - Math.abs(c.rep - (p.ab + 4)) / 16;
  return clamp(0.12 + fit * 0.55 + (c.rel || 0) / 150 + agencyRep(S, p.sp) / 300 + (p.form > 3 ? 0.05 : 0), 0.03, 0.88);
}
function runOffers(S) {
  S.offers = (S.offers || []).filter((o) => {
    if (--o.weeks > 0) return true;
    const p = S.players[o.pid]; const c = S.clubs[o.club];
    if (!p || p.ag !== 'P') return false;
    const err = offerCheck(S, p, c, true);
    if (err) { addNews(S, `📨 Proposition de ${p.n} à ${c.name} annulée : ${err}`, 'info', p.id); return false; }
    const ag = S.staff[p.mand.agent];
    if (!chance(offerChance(S, p, c))) {
      const why = c.rep > p.ab + 12 ? 'niveau jugé insuffisant pour l\'effectif' : c.rep < p.ab - 14 ? 'trop cher pour leur budget' : pick(['poste déjà bien couvert', 'le coach a d\'autres priorités', 'pas de place dans la masse salariale']);
      addNews(S, `📨 ${c.name} décline la proposition pour ${p.n} (${why}).`, 'bad', p.id);
      return false;
    }
    c.rel = clamp((c.rel || 0) + 1, -50, 100);
    const lg = leagueById[c.lg];
    const years = p.age > 31 ? 1 : randi(2, 4);
    if (p.club) {
      const fee = Math.round(p.val * rand(0.75, 1.1) * (0.6 + lg.wealth * 0.3) / 10000) * 10000;
      const sal = Math.round(Math.max(p.sal * 1.02, expectedSalary(p, c.lg) * rand(0.9, 1.2)) / 1000) * 1000;
      const wants = playerWantsMove(S, p, c, sal);
      addApproval(S, {
        type: 'transfer', title: `Offre de transfert : ${p.n}`, icon: '🔁', sub: `${c.name} (${lg.name}) · suite à votre proposition`,
        body: `${c.name} répond à votre proposition : ${money(fee)} à ${clubOf(S, p).name} pour ${p.n}, salaire ${money(sal)}/an sur ${years} ans (actuel : ${money(p.sal)}).`,
        data: { pid: p.id, buyer: c.id, fee, sal, years }, exp: S.week + 2,
        options: [{ k: 'accept', label: 'Accepter', style: 'primary' }, { k: 'nego', label: 'Faire négocier', style: '' }, { k: 'boss', label: 'Négocier moi-même (1 PA)', style: '', ap: 1 }, { k: 'refuse', label: 'Refuser', style: 'ghost' }],
        def: 'refuse',
      });
    } else {
      const sal = Math.round(expectedSalary(p, c.lg) * rand(0.85, 1.1) / 1000) * 1000;
      const bonus = signingBonus(p, sal);
      addApproval(S, {
        type: 'contract', title: `Proposition de contrat : ${p.n}`, icon: '📄', sub: `${c.name} (${lg.name}) · suite à votre proposition`,
        body: `${c.name} est intéressé par ${p.n} (libre) et propose ${money(sal)}/an pendant ${years} an(s), avec une prime de signature de ${money(bonus)} (pas d'indemnité de transfert à payer).`,
        data: { pid: p.id, club: c.id, sal, years, bonus }, exp: S.week + 2,
        options: [{ k: 'accept', label: 'Accepter', style: 'primary' }, { k: 'nego', label: 'Faire négocier', style: '' }, { k: 'boss', label: 'Négocier moi-même (1 PA)', style: '', ap: 1 }, { k: 'refuse', label: 'Refuser', style: 'ghost' }],
        def: 'refuse',
      });
    }
    addNews(S, `📨 ${c.name} est intéressé par ${p.n} : offre reçue (dossier dans Approbations).`, 'good', p.id);
    if (ag) ag.mor = clamp(ag.mor + 2, 0, 100);
    return false;
  });
}

// Visite d'un agent auprès d'un club (sans point d'action, une fois toutes les 8 semaines par club)
export function agentVisit(S, cid) {
  const c = S.clubs[cid];
  const sport = leagueById[c.lg].sport;
  if (S.week - (c.visit ?? -99) < 8) return `Un agent est déjà passé récemment. Prochaine visite possible le ${fmtDate(c.visit + 8)}.`;
  const ag = staffList(S, 'agent').filter((s) => s.lic.includes(sport)).sort((a, b) => b.a.rel - a.a.rel)[0];
  if (!ag) return 'Aucun agent licencié dans ce sport.';
  const g = randi(2, 4) + Math.round((ag.a.rel - 10) / 4);
  c.rel = clamp((c.rel || 0) + Math.max(1, g), -50, 100); c.visit = S.week;
  return `${ag.n} rend visite au directeur sportif de ${c.name} : relation +${Math.max(1, g)}.`;
}

function runMarket(S) {
  runOffers(S);
  const w = S.week;
  for (const sport of TEAM_SPORTS) {
    const open = isWindowOpen(S, sport);
    const wy = weekOfYear(w);
    // Clients de l'agence
    for (const p of clients(S, sport)) {
      if (p.inj > 6) continue;
      if (p.club && open && sport === 'foot' && !transferLocked(S, p) && !hasApproval(S, 'transfer', p.id)) {
        const sq = avgSquad(S, p.club);
        let pr = 0.05 + (p.form > 3 ? 0.04 : 0) + (p.ab > sq + 4 ? 0.08 : 0) + (p.wantsMove ? 0.18 : 0) + (wy <= 2 || wy === 26 ? 0.03 : 0);
        if (S.week - (p.lastMove || -99) < 20) pr *= 0.3;
        if (chance(pr)) {
          const buyer = pickBuyer(S, p, { up: true });
          if (buyer) {
            const lg = leagueById[buyer.lg];
            const relF = 1 + (buyer.rel || 0) / 300;
            const fee = Math.round(p.val * rand(0.8, 1.35) * (0.6 + lg.wealth * 0.3) * relF / 10000) * 10000;
            const sal = Math.round(Math.max(p.sal * 1.05, expectedSalary(p, buyer.lg) * rand(0.95, 1.3)) / 1000) * 1000;
            const years = randi(2, 5);
            const transferCom = Math.round(fee * transferRate(S, p));
            const auto = S.agency.thresholds.transferAuto > 0 && fee <= S.agency.thresholds.transferAuto && fee < 1e6;
            const wants = playerWantsMove(S, p, buyer, sal);
            if (auto && wants > 0) { doTransfer(S, p, buyer.id, fee, sal, years); p.lastMove = w; continue; }
            addApproval(S, {
              type: 'transfer', title: `Offre de transfert : ${p.n}`, icon: '🔁',
              sub: `${buyer.name} (${lg.name})`,
              body: `${buyer.name} propose ${money(fee)} à ${clubOf(S, p).name} pour ${p.n}. Salaire proposé : ${money(sal)}/an sur ${years} ans (actuel : ${money(p.sal)}). Commission de transfert estimée : ${money(transferCom)}.`,
              data: { pid: p.id, buyer: buyer.id, fee, sal, years }, exp: S.week + 2,
              options: [{ k: 'accept', label: 'Accepter', style: 'primary' }, { k: 'nego', label: 'Faire négocier', style: '' }, { k: 'boss', label: 'Négocier moi-même (1 PA)', style: '', ap: 1 }, { k: 'refuse', label: 'Refuser', style: 'ghost' }],
              def: 'refuse',
            });
            p.lastMove = w;
          }
        }
      }
      // Joueur libre : chercher un club
      if (!p.club && !p.college && (open || sport === 'foot') && !hasApproval(S, 'contract', p.id) && chance(open ? 0.35 : 0.12)) {
        const agent = S.staff[p.mand.agent];
        const buyer = pickBuyer(S, p);
        if (buyer && agent) {
          const sal = Math.round(expectedSalary(p, buyer.lg) * rand(0.8, 1.1) * (1 + (agent.a.net - 10) / 60) / 1000) * 1000;
          const years = randi(1, 3);
          const bonus = Math.round(signingBonus(p, sal) * (1 + (agent.a.neg - 10) / 50) / 1000) * 1000;
          addApproval(S, {
            type: 'contract', title: `Proposition de contrat : ${p.n}`, icon: '📄', sub: `${buyer.name} (${leagueById[buyer.lg].name})`,
            body: `${agent.n} a trouvé un club pour ${p.n}, libre de tout contrat : ${money(sal)}/an pendant ${years} an(s) et ${money(bonus)} de prime de signature.`,
            data: { pid: p.id, club: buyer.id, sal, years, bonus }, exp: S.week + 2,
            options: [{ k: 'accept', label: 'Accepter', style: 'primary' }, { k: 'nego', label: 'Faire négocier', style: '' }, { k: 'boss', label: 'Négocier moi-même (1 PA)', style: '', ap: 1 }, { k: 'refuse', label: 'Refuser', style: 'ghost' }],
            def: 'accept',
          });
        }
      }
    }
    // Marché IA : les clubs recrutent des joueurs libres (hors clients de l'agence)
    const freeAgents = Object.values(S.players).filter((p) => p.sp === sport && !p.club && !p.college && p.ag !== 'P');
    for (const p of freeAgents) {
      if (!chance(open ? 0.3 : sport === 'foot' ? 0.04 : 0.01)) continue;
      const buyer = pickBuyer(S, p);
      if (buyer) doTransfer(S, p, buyer.id, 0, expectedSalary(p, buyer.lg) * rand(0.8, 1.05), randi(1, 3));
    }
    // Marché IA : quelques transferts entre clubs pour faire vivre le monde
    if (open) {
      const pool = Object.values(S.players).filter((p) => p.sp === sport && p.ag !== 'P' && (p.club || !p.college));
      for (let i = 0; i < (sport === 'foot' ? 10 : sport === 'auto' ? 0 : 4); i++) {
        const p = pick(pool);
        if (!p || transferLocked(S, p)) continue;
        const buyer = pickBuyer(S, p);
        if (!buyer) continue;
        const fee = p.club && sport === 'foot' ? Math.round(p.val * rand(0.8, 1.2) / 10000) * 10000 : 0;
        doTransfer(S, p, buyer.id, fee, expectedSalary(p, buyer.lg) * rand(0.9, 1.2), randi(1, 4));
        p.lastMove = S.week;
        if (p.ab >= 80 && fee > 3e7) addNews(S, `📰 Mercato : ${p.n} rejoint ${buyer.name} pour ${money(fee)}${p.ag ? ` (agence : ${S.rivals[p.ag].name})` : ''}.`, 'info');
      }
    }
  }
}

function runContracts(S) {
  const w = S.week;
  for (const p of Object.values(S.players)) {
    if (!p.club) continue;
    const left = p.cEnd - w;
    if (p.ag === 'P') {
      if (left <= 26 && left > 0 && !p.noRenew && !hasApproval(S, 'renewal', p.id) && (p.renewAsk || -99) < w - 8) {
        p.renewAsk = w;
        const c = clubOf(S, p);
        const want = p.ab >= avgSquad(S, p.club) - 6 + (c.rel || 0) / 25;
        if (want && chance(0.5)) {
          const sal = Math.round(Math.max(p.sal, expectedSalary(p, c.lg) * rand(0.9, 1.15)) / 1000) * 1000;
          const years = p.age > 31 ? 1 : randi(2, 4);
          if (S.agency.thresholds.renewAuto && sal >= p.sal) {
            p.sal = sal; p.cEnd = contractEnd(S, p, years); addNews(S, `📝 Délégation : ${p.n} prolonge avec ${c.name} (${money(sal)}/an).`, 'good', p.id);
          } else addApproval(S, {
            type: 'renewal', title: `Prolongation : ${p.n}`, icon: '📝', sub: c.name,
            body: `${c.name} propose de prolonger ${p.n} de ${years} an(s) à ${money(sal)}/an (actuel ${money(p.sal)}). Contrat actuel jusqu'au ${fmtDate(p.cEnd)}.`,
            data: { pid: p.id, sal, years }, exp: w + 3,
            options: [{ k: 'accept', label: 'Accepter', style: 'primary' }, { k: 'nego', label: 'Faire négocier', style: '' }, { k: 'boss', label: 'Négocier moi-même (1 PA)', style: '', ap: 1 }, { k: 'refuse', label: 'Refuser', style: 'ghost' }],
            def: 'accept',
          });
        }
      }
    }
    if (left <= 0) {
      // Fin de contrat
      const keep = p.ag !== 'P' && chance(0.55) && p.age < 33;
      if (keep) { p.cEnd = contractEnd(S, p, randi(1, 4)); continue; }
      const c = clubOf(S, p);
      if (p.ag === 'P') addNews(S, `🆓 ${p.n} arrive en fin de contrat avec ${c.name} : il est libre.`, 'info', p.id);
      p.club = null; p.sal = 0; p.noRenew = false; delete p.inFee;
      p.val = marketValue(p, S);
    }
  }
}

const DRAFT = {
  bask: { icon: '🏀', name: 'La draft NBA', years: 4, sal: (i) => 10500000 * Math.pow(0.93, i) + 1100000, age: 22 },
  nfl: { icon: '🏈', name: 'La draft NFL', years: 4, sal: (i) => 9000000 * Math.pow(0.94, i) + 900000, age: 23 },
  mlb: { icon: '⚾', name: 'La draft MLB', years: 3, sal: (i) => 4500000 * Math.pow(0.9, i) + 760000, age: 22 },
};
function runDraft(S, sport = 'bask') {
  const D = DRAFT[sport]; const cfg = SPORTS[sport].draft;
  if (!D || !cfg) return;
  const prospects = Object.values(S.players).filter((p) => p.college && p.sp === sport).sort((a, b) => (b.ab * 0.6 + b.pot * 0.4) - (a.ab * 0.6 + a.pot * 0.4)).slice(0, cfg.n);
  const teams = SE.standings(S, cfg.lg).map((x) => S.clubs[x.id]).reverse(); // les derniers choisissent en premier
  const order = teams.length ? teams : shuffle(Object.values(S.clubs).filter((c) => c.lg === cfg.lg));
  if (!order.length) return;
  prospects.forEach((p, i) => {
    const team = order[i % order.length];
    const sal = Math.round(D.sal(i) / 1000) * 1000;
    doTransfer(S, p, team.id, 0, sal, D.years);
    p.college = false;
    if (p.ag === 'P') { addNews(S, `${D.icon} DRAFT : ${p.n} est sélectionné en ${i + 1}${i ? 'e' : 're'} position par ${team.name} ! Contrat rookie de ${money(sal)}/an.`, 'good', p.id); S.agency.rep[sport] = clamp(S.agency.rep[sport] + (cfg.n - i) / 10, 0, 99); }
  });
  if (prospects.length && (S.agency.divisions.includes(sport))) addNews(S, `${D.icon} ${D.name} a eu lieu : ${prospects[0].n} est le premier choix (${S.clubs[prospects[0].club]?.name}).`, 'info');
  // Les non-draftés quittent l'université
  for (const p of Object.values(S.players)) if (p.college && p.sp === sport && p.age >= D.age) p.college = false;
}

function runRandomEvents(S) {
  const cls = clients(S);
  const absent = S.boss.vacation > 0 ? 2 : 1;
  // Scandale
  for (const p of cls) {
    if (chance(0.0018 * PERSONALITIES[p.pers].scandal * absent * (p.ab > 70 ? 1.5 : 1)) && !hasApproval(S, 'scandal', p.id)) {
      const cost = Math.round(8000 + p.val * 0.004);
      addApproval(S, {
        type: 'scandal', title: `Scandale : ${p.n}`, icon: '📰', sub: 'Réseaux sociaux en feu', urgent: true,
        body: `${p.n} est au cœur d'une polémique (${pick(['vidéo en boîte de nuit la veille d\'un match', 'propos déplacés sur les réseaux', 'excès de vitesse filmé', 'altercation avec un supporter'])}). Ses sponsors s'inquiètent.`,
        data: { pid: p.id, cost }, exp: S.week + 1,
        options: [{ k: 'crisis', label: `Cellule de crise (${money(cost)})`, style: 'primary' }, { k: 'silence', label: 'Ne rien dire', style: '' }, { k: 'drop', label: 'Se séparer de lui', style: 'ghost' }],
        def: 'silence',
      });
    }
  }
  // Débauchage d'un client
  if (cls.length && chance(0.06 * absent)) {
    const p = pick(cls.filter((x) => x.ab > 52 && x.sat < 65));
    if (p && chance(ORG.poachFactor(S, p)) && !hasApproval(S, 'poach', p.id)) {
      const rival = weightedPick(Object.values(S.rivals), (r) => r.rep[p.sp] * r.aggr);
      addApproval(S, {
        type: 'poach', title: `Tentative de débauchage : ${p.n}`, icon: '🦈', sub: rival.name, urgent: true,
        body: `${rival.name} approche ${p.n} (satisfaction ${Math.round(p.sat)}/100) et lui promet une commission plus basse et un meilleur suivi.`,
        data: { pid: p.id, rival: rival.id }, exp: S.week + 1,
        options: [{ k: 'counter', label: 'Baisser ma commission de 1 pt', style: 'primary' }, { k: 'meet', label: 'Le rencontrer (1 PA)', style: '', ap: 1 }, { k: 'let', label: 'Laisser faire', style: 'ghost' }],
        def: 'let',
      });
    }
  }
  // Conflit entre agents
  const agents = staffList(S, 'agent');
  if (agents.length >= 2 && chance(0.02)) {
    const [s1, s2] = shuffle(agents);
    const target = pick(Object.values(S.players).filter((p) => p.sp && p.ag !== 'P' && p.pot > 60 && s1.lic.includes(p.sp) && s2.lic.includes(p.sp) && !S.pitches.some((x) => x.pid === p.id)));
    if (target) addApproval(S, {
      type: 'conflict', title: 'Conflit entre agents', icon: '⚔️', sub: `${s1.n} vs ${s2.n}`,
      body: `${s1.n} et ${s2.n} veulent tous les deux démarcher ${target.n} (${target.age} ans, ${clubOf(S, target)?.name || 'sans club'}). À vous d'arbitrer.`,
      data: { s1: s1.id, s2: s2.id, pid: target.id }, exp: S.week + 2,
      options: [{ k: 'a', label: s1.n, style: 'primary' }, { k: 'b', label: s2.n, style: 'primary' }],
      def: 'a',
    });
  }
  // Enquête de fédération
  if (cls.length > 6 && chance(0.006)) {
    const cost = 20000 + cls.length * 1500;
    addApproval(S, {
      type: 'inquiry', title: 'Enquête de la fédération', icon: '⚖️', sub: 'Contrôle de conformité',
      body: `La fédération demande les justificatifs de plusieurs mandats. ${S.agency.office >= 3 ? 'Votre directeur juridique peut gérer.' : 'Sans service juridique, il faut un cabinet externe.'}`,
      data: { cost }, exp: S.week + 2,
      options: [{ k: 'lawyer', label: `Cabinet d'avocats (${money(cost)})`, style: 'primary' }, { k: 'risk', label: 'Répondre seul', style: 'ghost' }],
      def: 'risk',
    });
  }
  // Offre de rachat
  const revenue = last12Revenue(S);
  if (revenue > 5e6 && chance(0.004)) {
    const amount = Math.round(revenue * rand(2.5, 4) / 1e5) * 1e5;
    const tot = (r) => sum(SPORT_IDS, (sp) => r.rep[sp] || 0);
    const buyer = Object.values(S.rivals).sort((a, b) => tot(b) - tot(a))[0];
    addApproval(S, {
      type: 'offer', title: 'Offre de rachat', icon: '🏦', sub: buyer.name,
      body: `${buyer.name} veut racheter l'agence pour ${money(amount)}.${S.agency.owner < 1 ? ` Votre part (${pct(S.agency.owner)}) : ${money(amount * S.agency.owner)}.` : ''} Accepter met fin à la partie.`,
      data: { amount }, exp: S.week + 2,
      options: [{ k: 'refuse', label: 'Refuser', style: 'primary' }, { k: 'sell', label: 'Vendre', style: 'ghost' }],
      def: 'refuse',
    });
  }
  // Fuite dans la presse : un transfert en attente capote
  const pend = S.approvals.filter((a) => a.type === 'transfer');
  if (pend.length && chance(0.04 * pend.length * absent)) {
    const a = pick(pend);
    S.approvals = S.approvals.filter((x) => x !== a);
    addNews(S, `🗞️ Fuite dans la presse : le dossier ${S.players[a.data.pid]?.n} est révélé et ${S.clubs[a.data.buyer].name} se retire.`, 'bad', a.data.pid);
  }
}

function expireApprovals(S) {
  for (const a of S.approvals.slice()) {
    if (S.week > a.exp) {
      const r = resolveApproval(S, a.id, a.def);
      addNews(S, `⏱️ Dossier « ${a.title} » non traité à temps : décision par défaut. ${r.msg || ''}`, 'info', a.data.pid, { msg: a.type !== 'report' && a.type !== 'conflict' });
    }
  }
}

// Notoriété : bonus selon la ligue (sponsoring)
const FAME_BONUS = { ATP: 6, WTA: 6, F1: 8, F2: 6, NFL: 3, MLB: 1, BOX: 3, MMA: 1 };
// ---------- Mensuel ----------
function monthly(S, mk) {
  const c = city(S);
  const k = mk; // mois écoulé
  const L = (S.ledger[k] = S.ledger[k] || { in: {}, out: {} });
  // On impute au mois écoulé
  const add = (side, cat, v, sp = null) => { if (!v) return; L[side][cat] = (L[side][cat] || 0) + v; S.agency.cash += side === 'in' ? v : -v; if (sp) ORG.bookDiv(S, sp, side, cat, v, k); };

  // Revenus : commissions sur salaires et sponsors (versées en tranches mensuelles, toujours à l'heure)
  for (const p of clients(S)) {
    const ag = S.staff[p.mand.agent];
    const income = (cat, v) => {
      add('in', cat, v, p.sp);
      if (ag) { add('out', 'Part des agents', Math.round(v * ag.share), p.sp); ag.perf = (ag.perf || 0) + v; ag.perfYear = (ag.perfYear || 0) + v; }
    };
    if (p.club && p.sal) income('Commissions salaires', Math.round(p.sal * salaryCommissionRate(S, p) / 12));
    // Sport auto : les jeunes pilotes (hors F1) paient des honoraires de gestion mensuels (carrière, recherche de budget, baquet)
    if (p.sp === 'auto' && leagueOf(S, p)?.id !== 'F1') income('Honoraires de gestion (pilotes)', Math.round(clamp(2600 + (p.ab - 60) * 160, 2200, 6000) / 50) * 50);
    // Contrats qui se terminent : la marque propose souvent de prolonger si le joueur a gardé sa notoriété
    for (const s of p.spons.filter((x) => x.end <= S.week)) {
      const f = fameOf(S, p);
      if (f > 50 && chance(0.6) && !hasApproval(S, 'sponsor', p.id)) sponsorOffer(S, p, { renew: true, brand: s.brand, prev: s.amt, amt: Math.round(Math.max(s.amt * rand(0.85, 1.1), sponsorAmount(f)) / 500) * 500 });
      else addNews(S, `💼 Fin du contrat de sponsoring entre ${p.n} et ${s.brand}.`, 'info', p.id);
    }
    p.spons = p.spons.filter((s) => s.end > S.week);
    for (const s of p.spons) income('Commissions sponsoring', Math.round(s.amt * s.pct / 12));
  }
  // Dépenses (rattachées à la division de chaque salarié quand c'est possible, sinon au siège)
  for (const s of staffList(S)) add('out', 'Salaires du staff', s.sal, ORG.homeDiv(S, s));
  if (!S.agency.owned) add('out', 'Loyer', Math.round(office(S).rent * c.rent));
  for (const sp of S.agency.divisions) add('out', 'Bases de données', Math.round((400 + 150 * staffList(S, 'scout').filter((x) => ORG.homeDiv(S, x) === sp).length) * ORG.costFactor(S, sp)), sp);
  add('out', 'Bases de données', Math.round(150 * staffList(S, 'scout').filter((x) => !ORG.homeDiv(S, x)).length * ORG.costFactor(S, null)));
  for (const s of staffList(S)) if (s.role === 'agent' || s.role === 'scout') add('out', 'Déplacements', Math.round(700 * (0.6 + c.salary * 0.4) * ORG.costFactor(S, ORG.homeDiv(S, s))), ORG.homeDiv(S, s));
  add('out', 'Salaire du PDG', S.boss.salary);
  S.boss.cash += Math.round(S.boss.salary * 0.72);
  // Entreprise : emprunts, bureaux régionaux, immeuble, conseil d'administration
  BZ.monthlyBusiness(S, add, (t, ty) => addNews(S, t, ty, null, { msg: true }), k);
  ORG.monthly(S, add, k);
  // Impôt sur le bénéfice du mois (optimisé par le directeur financier)
  const inc = sum(Object.values(L.in)); const out = sum(Object.values(L.out));
  const taxFull = inc - out > 0 ? Math.round((inc - out) * c.tax) : 0;
  const tax = Math.round(taxFull * ORG.taxFactor(S));
  add('out', 'Impôts', tax);

  // Progression des joueurs
  const AGE_SHIFT = { auto: 4, boxe: 2, mma: 2, mlb: 2, nfl: -1 };
  for (const p of Object.values(S.players)) {
    let d = 0;
    const age = p.age - (AGE_SHIFT[p.sp] || 0);
    if (age <= 23 && p.age <= 23) d = (p.pot - p.ab) * rand(0.015, 0.07) * (p.st.m > 2 || !inSeason(S.clubs[p.club]?.lg || 'ENG', S.week) ? 1.2 : 0.6);
    else if (age <= 28) d = (p.pot - p.ab) * rand(0, 0.05) + gauss() * 0.15;
    else if (age <= 31) d = -rand(0, 0.25);
    else d = -rand(0.15, 0.7);
    p.abf = (p.abf || 0) + d;
    const step = Math.trunc(p.abf);
    if (step) { p.ab = clamp(p.ab + step, 20, 99); p.abf -= step; if (p.ab > p.pot) p.pot = p.ab; }
    p.val = marketValue(p, S);
    if (p.ag === 'P' && S.known[p.id]) { S.known[p.id].lo = S.known[p.id].hi = p.ab; }
  }

  // Satisfaction des clients
  for (const p of clients(S)) {
    const ag = S.staff[p.mand.agent];
    let target = 60;
    if (ag) target += (ag.a.rel - 10) * 1.5 - Math.max(0, agentClients(S, ag.id).length - agentCapacity(ag)) * 4;
    else target -= 20;
    if (p.club && inSeason(S.clubs[p.club].lg, S.week)) target += (p.st.m > 3 ? 6 : -8);
    if (p.ind) {
      if (SPORTS[p.sp].combat) target += S.week - (p.lastFight ?? -99) < 20 || p.fight ? 4 : -8;
      else target += p.rank <= 20 ? 6 : p.rank <= 60 ? 2 : -3;
    } else if (!p.club) target -= 12;
    if (!p.ind && p.goal === 'money' && p.sal < expectedSalary(p, p.club ? S.clubs[p.club].lg : DEFAULT_LG[p.sp]) * 0.85) target -= 8;
    if (p.goal === 'bigclub' && p.club && S.clubs[p.club].rep < p.ab - 5) target -= 8;
    if (p.spons.length) target += 5;
    if (p.metBoss && S.week - p.metBoss < 12) target += 5;
    target += ORG.satBonus(S, p);
    target += (S.agency.comm[p.sp] < COMMISSION_RULES[p.sp].salaryDefault ? 4 : 0);
    p.sat = clamp(p.sat + (target - p.sat) * 0.25 + gauss() * 2, 0, 100);

    // Fin de mandat proche
    if (p.mand.end - S.week <= 8 && !hasApproval(S, 'mandate', p.id)) {
      const refuses = p.sat < 38;
      const demand = p.sat >= 62 ? p.mand.pct : Math.max(0.01, p.mand.pct - 0.01);
      addApproval(S, {
        type: 'mandate', title: `Fin de mandat : ${p.n}`, icon: '🤝', sub: `Satisfaction ${Math.round(p.sat)}/100`,
        body: refuses ? `${p.n} n'est pas satisfait et compte partir à la fin de son mandat. Seule une rencontre avec vous peut le faire changer d'avis.` :
          `${p.n} est prêt à renouveler son mandat${demand < p.mand.pct ? ` mais demande une commission ramenée à ${pct(demand, 1)}` : ` aux mêmes conditions (${pct(demand, 1)})`}.`,
        data: { pid: p.id, pct: demand, refuses }, exp: Math.min(p.mand.end, S.week + 6),
        options: refuses ? [{ k: 'meet', label: 'Le rencontrer (1 PA)', style: 'primary', ap: 1 }, { k: 'release', label: 'Le laisser partir', style: 'ghost' }] :
          [{ k: 'renew', label: 'Renouveler', style: 'primary' }, { k: 'release', label: 'Ne pas renouveler', style: 'ghost' }],
        def: refuses ? 'release' : 'renew',
      });
    }
    // Sponsoring : offres spontanées (partenaires locaux dès qu'un joueur est un peu connu, grandes marques pour les stars)
    const fame = fameOf(S, p);
    p.fame = fame;
    const media = S.agency.holders?.some((h) => h.type === 'media') ? 1.3 : 1;
    if (fame > 52 && p.spons.length < maxSponsors(p) && chance((fame - 48) / 140 * media * ORG.sponsorFactor(S, p)) && !hasApproval(S, 'sponsor', p.id)) sponsorOffer(S, p);
  }

  // Moral du staff et demandes d'augmentation
  const load = secretaryLoad(S);
  const agList = staffList(S, 'agent');
  const avgPerf = sum(agList, (x) => x.perfYear || 0) / Math.max(1, agList.length);
  for (const s of staffList(S)) {
    let target = 65;
    if (s.role === 'agent') {
      const over = agentClients(S, s.id).length - agentCapacity(s);
      target -= Math.max(0, over) * 6;
      target += Math.min(10, (s.perfYear || 0) / 50000);
      target -= Math.max(0, (s.a.amb - 10) - s.share * 25);
      // Sans fixe, un agent sans client ne gagne rien : il s'inquiète
      if (!agentClients(S, s.id).length && S.week - (s.hired || 0) > 12 && s.ct?.t !== 'stage') target -= 8;
    }
    if (load > 1) target -= (load - 1) * 25;
    target += office(S).prestige / 2 + ORG.moraleBonus(S);
    if (s.post) target += 4;
    if (s.ct?.t === 'cdd' && s.ct.end - S.week < 26) target -= 4;
    s.mor = clamp(s.mor + (target - s.mor) * 0.3 + gauss() * 3, 0, 100);
    // Demande de revalorisation : au plus une fois par an, et seulement après une très bonne saison
    // (nettement au-dessus des autres agents, avec un vrai portefeuille), jamais pour une saison moyenne.
    const strong = (s.perfYear || 0) >= Math.max(60000, avgPerf * 1.3) && agentClients(S, s.id).length >= 3;
    if (s.role === 'agent' && s.ct?.t !== 'stage' && s.a.amb >= 11 && strong && S.week - s.raiseAsked >= 52 && S.week - (s.hired || 0) >= 26 && chance(0.15 * ORG.raiseFactor(S)) && !S.approvals.some((a) => a.type === 'raise' && a.data.sid === s.id)) {
      s.raiseAsked = S.week;
      addApproval(S, {
        type: 'raise', title: `${s.n} réclame plus`, icon: '💰', sub: `${ROLES[s.role].name} ${s.level}`,
        body: `${s.n} a généré ${money(s.perfYear)} de commissions cette saison (moyenne des agents : ${money(avgPerf)}) avec ${agentClients(S, s.id).length} clients. Payé uniquement à la commission, il estime mériter plus que ${pct(s.share)}.`,
        data: { sid: s.id }, exp: S.week + 3,
        options: [...(s.share < agentShareRange(s)[1] ? [{ k: 'share', label: `Part ${pct(clampShare(s, s.share + 0.05))}`, style: 'primary' }] : []), { k: 'bonus', label: `Prime exceptionnelle ${money(Math.round(s.perfYear * 0.05 / 500) * 500)}`, style: '' }, ...(s.level !== 'senior' ? [{ k: 'promo', label: 'Promotion', style: '' }] : []), { k: 'refuse', label: 'Refuser', style: 'ghost' }],
        def: 'refuse',
      });
    }
    // Démission (rare)
    if (s.mor < 22 && s.ct?.t !== 'stage' && chance(0.25 * (s.a.loy < 10 ? 1.5 : 0.7) * ORG.quitFactor(S))) {
      const rival = pick(Object.values(S.rivals));
      removeStaff(S, s.id);
      addNews(S, `📤 ${s.n} démissionne et rejoint ${rival.name}. Grâce à la clause de non-sollicitation, ses clients restent chez vous.`, 'bad', null, { msg: true });
    }
  }
  if (load > 1.05) addNews(S, '🗂️ Surcharge administrative : il manque des secrétaires. Les rapports arrivent en retard et le moral baisse.', 'bad');

  // Réputation : convergence vers la qualité réelle du portefeuille
  for (const sp of SPORT_IDS) {
    const cl = clients(S, sp).sort((a, b) => b.ab - a.ab);
    if (!S.agency.divisions.includes(sp) && !cl.length) continue;
    const top = cl.slice(0, 5);
    const q = top.length ? sum(top, (p) => p.ab) / 5 : 0;
    const target = clamp(q * 0.85 - 30 + Math.log2(1 + cl.length) * 3 + Math.min(8, sum(cl, (p) => p.spons.length)), 3, 99);
    S.agency.rep[sp] = clamp(S.agency.rep[sp] + (target - S.agency.rep[sp]) * 0.06, 0, 99);
  }

  // Rivaux : signatures de joueurs sans agent, croissance
  const free = Object.values(S.players).filter((p) => !p.ag && p.ab > 45);
  for (const r of Object.values(S.rivals)) {
    if (chance(0.5 * r.aggr)) { const p = pick(free); if (p && !S.pitches.some((x) => x.pid === p.id)) p.ag = r.id; }
    for (const sp of SPORT_IDS) r.rep[sp] = clamp((r.rep[sp] || 5) + gauss() * 0.4, 5, 99);
  }
  // Patrimoine du boss
  monthlyMarkets(S);
  // Marché de l'emploi renouvelé chaque mois
  refreshMarket(S, 'free');
  ORG.monthlyReports(S, k, taxFull - tax);
  AN.monthly(S, k);
  if (S.dled) for (const kk of Object.keys(S.dled)) if (k - Number(kk) > 36) delete S.dled[kk];
  S.history.push({ k, cash: S.agency.cash, clients: clients(S).length, rep: { ...S.agency.rep } });
  if (S.history.length > 60) S.history.shift();
  addNews(S, `📊 Bilan de ${fmtMonthKey(k)} : ${money(sum(Object.values(L.in)))} encaissés, ${money(sum(Object.values(L.out)))} dépensés.`, 'info');
}

// ---------- Classements ----------
export function last12Revenue(S) {
  const cur = monthKey(S.week);
  let t = 0;
  for (const [k, L] of Object.entries(S.ledger)) if (cur - Number(k) < 12) t += sum(Object.values(L.in));
  return t;
}

function estRevenue(S, list) {
  const growth = 1 + Math.max(0, S.week) / 52 * 0.08; // les grandes agences grandissent aussi
  return growth * sum(list, (p) => (p.sal || 0) * (p.sp === 'foot' ? (p.sal > 200000 ? 0.03 : 0.05) : COMMISSION_RULES[p.sp].salaryDefault) + (p.sp === 'foot' ? p.val * 0.012 : 0)
    + (p.ind ? expectedEarnings(p) * COMMISSION_RULES[p.sp].salaryDefault : 0) + (p.fame > 64 ? 15000 * Math.exp((p.fame - 64) / 6.5) * 0.15 : 0));
}

export function computeRankings(S) {
  const groups = { P: [] };
  for (const r of Object.values(S.rivals)) groups[r.id] = [];
  for (const p of Object.values(S.players)) if (p.ag && groups[p.ag]) groups[p.ag].push(p);
  const top100 = {};
  for (const sp of SPORT_IDS) {
    Object.values(S.players).filter((p) => p.sp === sp).sort((a, b) => b.ab - a.ab).slice(0, { foot: 100, bask: 50, nfl: 50, mlb: 40, auto: 10, tennis: 20, boxe: 15, mma: 15 }[sp]).forEach((p) => { top100[p.id] = true; });
  }
  const ourRev = last12Revenue(S);
  const rows = Object.entries(groups).map(([id, list]) => {
    const name = id === 'P' ? S.agency.name : S.rivals[id].name;
    const rev = id === 'P' ? ourRev : estRevenue(S, list);
    const aum = sum(list, (p) => (p.sal || 0) * Math.max(0, (p.cEnd - S.week) / 52) + sum(p.spons || [], (s) => s.amt));
    const bySp = Object.fromEntries(SPORT_IDS.map((sp) => [sp, estRevenue(S, list.filter((p) => p.sp === sp))]));
    return { id, name, rev, aum, clients: list.length, stars: list.filter((p) => top100[p.id]).length, bySp, revFoot: bySp.foot, revBask: bySp.bask, me: id === 'P' };
  });
  const rank = (key) => rows.slice().sort((a, b) => b[key] - a[key]);
  // Agent de l'année
  const ours = staffList(S, 'agent').map((s) => ({ name: s.n, agency: S.agency.name, v: s.perfYear || 0, me: true }));
  const others = Object.values(S.rivals).slice(0, 15).map((r) => ({ name: r.agentStar || (r.agentStar = `${pick(['M.', 'J.', 'A.', 'K.', 'S.'])} ${pick(['Okoro', 'Lambert', 'Ricci', 'Mendes', 'Walker', 'Diallo', 'Novak'])}`), agency: r.name, v: estRevenue(S, groups[r.id]) * 0.25 }));
  return {
    rev: rank('rev'), aum: rank('aum'), clients: rank('clients'), stars: rank('stars'), revFoot: rank('revFoot'), revBask: rank('revBask'),
    sport: Object.fromEntries(SPORT_IDS.map((sp) => [sp, rows.slice().sort((a, b) => b.bySp[sp] - a.bySp[sp])])),
    agents: ours.concat(others).sort((a, b) => b.v - a.v),
  };
}

function publishRankings(S) {
  const R = computeRankings(S);
  const pos = R.rev.findIndex((r) => r.me) + 1;
  const prev = S.rankings?.pos;
  S.rankings = { w: S.week, pos, total: R.rev.length, clientsPos: R.clients.findIndex((r) => r.me) + 1 };
  addNews(S, `🏆 Classement mondial annuel des agences : vous êtes ${pos}${pos === 1 ? 'er' : 'e'} sur ${R.rev.length}${prev ? ` (${prev > pos ? '+' : ''}${prev - pos} places)` : ''}.`, pos <= 10 ? 'good' : 'info');
  for (const s of staffList(S, 'agent')) s.perfYear = 0;
}
