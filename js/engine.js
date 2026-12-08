// Moteur de simulation hebdomadaire : matchs, détection, démarchage, marché, finances, événements.
import { CITIES, OFFICES, COMMISSION_RULES, BRANDS, PERSONALITIES, ROLES, GOALS, PURCHASES, VACATIONS, SPORTS, NAT_LABEL, INVESTMENTS } from './data.js';
import { rand, randi, pick, chance, clamp, gauss, weightedPick, shuffle, sum, weekOfYear, seasonOf, monthKey, money, pct, fmtMonthKey, fmtDate } from './util.js';
import { leagueById, marketValue, expectedSalary, genStaff, staffSkill, staffSalary, nextId, genYouth, genCollegeProspect } from './world.js';
import * as SE from './season.js';

// ---------- Accès rapides ----------
export const city = (S) => CITIES.find((c) => c.id === S.agency.city);
export const office = (S) => OFFICES[S.agency.office - 1];
export const clients = (S, sport) => Object.values(S.players).filter((p) => p.ag === 'P' && (!sport || p.sp === sport));
export const staffList = (S, role) => Object.values(S.staff).filter((s) => !role || s.role === role);
export const clubOf = (S, p) => (p.club ? S.clubs[p.club] : null);
export const leagueOf = (S, p) => (p.club ? leagueById[S.clubs[p.club].lg] : null);
export const agentClients = (S, sid) => clients(S).filter((p) => p.mand?.agent === sid);
export const agentCapacity = (s) => 5 + Math.round(s.a.rig / 4) + (s.level === 'senior' ? 2 : 0);
export const ownerName = (S, ag) => (ag === 'P' ? S.agency.name : ag ? S.rivals[ag]?.name : null);

export function agencyRep(S, sport) {
  return clamp(S.agency.rep[sport] + office(S).prestige + Math.min(6, S.boss.image / 6), 0, 100);
}

export function salaryCommissionRate(S, p, sal = p.sal) {
  const pctSet = p.mand?.pct ?? S.agency.comm[p.sp];
  if (p.sp === 'foot') {
    const r = COMMISSION_RULES.foot;
    return Math.min(pctSet, sal > r.richThreshold ? r.salaryCapRich : r.salaryCap);
  }
  return Math.min(pctSet, COMMISSION_RULES.bask.salaryCap);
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
  if (type === 'transfer' && p.sp === 'foot' && d.fee) lines.push(split(S, p, d.fee * S.agency.comm.footTransfer, `Commission sur l'indemnité (${pct(S.agency.comm.footTransfer, 1)}), versée une fois`));
  if (['transfer', 'contract', 'renewal', 'mandate'].includes(type)) {
    const sal = d.sal ?? p.sal;
    if (sal) {
      const rate = salaryCommissionRate(S, p, sal);
      lines.push(split(S, p, sal * rate, `Commission sur le salaire (${pct(rate, 1)})`, '/an'));
      const years = d.years || (type === 'mandate' ? COMMISSION_RULES[p.sp].mandateMaxYears : 0);
      if (years > 1) lines.push(split(S, p, sal * rate * years, `Sur ${years} ans de ${type === 'mandate' ? 'mandat' : 'contrat'}`));
    }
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
  if (!S.tables) SE.resetTables(S);
  S.offers = S.offers || [];
  S.cups = S.cups || {};
  S.honours = S.honours || [];
  S.inbox = S.inbox || [];
  S.boss.inv = S.boss.inv || [];
  S.mkt = S.mkt || Object.fromEntries(INVESTMENTS.map((x) => [x.id, 100]));
  for (const it of S.boss.items) { it.cost = it.cost ?? it.value; }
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
  const ag = p?.mand?.agent ? S.staff[p.mand.agent] : null;
  if (ag) {
    const share = Math.round(amt * ag.share);
    spend(S, 'Part des agents', share);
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

export function startPitch(S, pid, agentId, viaBoss = false) {
  const p = S.players[pid];
  if (!p || p.ag === 'P' || S.pitches.some((x) => x.pid === pid)) return { ok: false, msg: 'Déjà en cours ou déjà client.' };
  if (!S.agency.divisions.includes(p.sp)) return { ok: false, msg: `Ouvrez d'abord la division ${SPORTS[p.sp].name}.` };
  const agent = agentId ? S.staff[agentId] : bestAgentFor(S, p.sp);
  if (!agent) return { ok: false, msg: `Aucun agent licencié en ${SPORTS[p.sp].name}.` };
  if (S.pitches.filter((x) => x.agent === agent.id).length >= 3) return { ok: false, msg: `${agent.n} a déjà 3 démarchages en cours.` };
  S.pitches.push({ pid, agent: agent.id, weeks: randi(1, 3), boss: viaBoss, start: S.week });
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
  c -= (S.agency.comm[p.sp] - rule.salaryDefault * 0.6) * 5;
  if (p.ag && S.rivals[p.ag]) c -= 0.12 + S.rivals[p.ag].rep[p.sp] / 380;
  else if (p.ab > 62) c -= 0.08; // concurrence d'autres agences
  if (p.age <= 20) c += 0.05;
  return clamp(c, 0.04, 0.92);
}

function signClient(S, p, agentId, viaRival) {
  const rule = COMMISSION_RULES[p.sp];
  const prev = p.ag;
  p.ag = 'P';
  p.mand = { end: S.week + rule.mandateMaxYears * 52, pct: S.agency.comm[p.sp], agent: agentId, since: S.week };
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
const NEGO_KEYS = { transfer: ['fee', 'sal'], contract: ['sal'], renewal: ['sal'], sponsor: ['amt'] };
const negoRound = (k, v) => (k === 'fee' ? Math.round(v / 10000) * 10000 : Math.round(v / 1000) * 1000);
export const negoParty = (S, a) => (a.type === 'sponsor' ? a.data.brand : S.clubs[a.data.buyer || a.data.club || S.players[a.data.pid]?.club]?.name || 'Le club');
export function negoText(a, o) {
  if (a.type === 'transfer') return `${money(o.fee)} d'indemnité · ${money(o.sal)}/an`;
  if (a.type === 'sponsor') return `${money(o.amt)}/an`;
  return `${money(o.sal)}/an`;
}
function negoLimits(S, a) {
  const d = a.data; const p = S.players[d.pid];
  const c = S.clubs[d.buyer || d.club || p?.club];
  const bonus = (c?.rel || 0) / 400 + S.boss.image / 500 + (p && p.form > 3 ? 0.04 : 0) + (p && a.type !== 'sponsor' && c ? Math.max(0, p.ab - avgSquad(S, c.id)) / 100 : 0);
  const room = () => 1 + rand(0.06, 0.3) + bonus;
  const lim = {};
  if (a.type === 'transfer') {
    lim.fee = negoRound('fee', Math.max(d.fee * room(), Math.min(p.val * rand(0.95, 1.25), d.fee * 1.7)));
    lim.sal = negoRound('sal', d.sal * room());
  } else if (a.type === 'sponsor') lim.amt = negoRound('amt', d.amt * (room() + 0.1));
  else lim.sal = negoRound('sal', d.sal * room());
  return lim;
}
function negoClose(S, a, vals, msg) {
  Object.assign(a.data, vals);
  const r = HANDLERS[a.type](S, a, 'accept') || {};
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
  addNews(S, `❌ ${party} met fin aux discussions pour ${p.n}${a.type === 'renewal' ? ' : pas de prolongation, il partira libre en fin de contrat' : ''}.`, 'bad', p.id);
}
// « Faire négocier » : l'agent référent négocie seul, selon son talent.
function agentNego(S, a, boss = false) {
  const p = S.players[a.data.pid];
  const ag = p?.mand ? S.staff[p.mand.agent] : null;
  const skill = (ag ? ag.a.neg : 8) + (boss ? 4 + S.boss.image / 10 : 0);
  const lim = negoLimits(S, a);
  const party = negoParty(S, a);
  if (chance(clamp(0.16 - skill / 150, 0.02, 0.15))) { negoWalk(S, a); return { msg: `${ag?.n || 'Votre agent'} a trop tiré sur la corde : ${party} se retire.` }; }
  const share = clamp(0.15 + skill / 20 * 0.65 + gauss() * 0.1, 0.05, 0.95);
  const vals = {};
  for (const k of NEGO_KEYS[a.type]) vals[k] = negoRound(k, a.data[k] + (lim[k] - a.data[k]) * share);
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
  const cur = Object.fromEntries(NEGO_KEYS[a.type].map((k) => [k, a.data[k]]));
  a.neg = { cur, lim: negoLimits(S, a), round: 0, pat: randi(2, 4), last: false, log: [`${negoParty(S, a)} propose : ${negoText(a, cur)}.`] };
  return { ok: true };
}
export function negoPropose(S, aid, ask) {
  const a = S.approvals.find((x) => x.id === aid);
  const N = a?.neg;
  if (!N) return { msg: 'Négociation introuvable.', done: true };
  const keys = Object.keys(N.cur);
  for (const k of keys) ask[k] = negoRound(k, Math.max(Number(ask[k]) || 0, N.cur[k]));
  N.log.push(`Vous demandez : ${negoText(a, ask)}.`);
  const party = negoParty(S, a);
  if (keys.every((k) => ask[k] <= N.lim[k])) return negoClose(S, a, ask, `✅ ${party} accepte vos conditions : ${negoText(a, ask)}.`);
  const excess = Math.max(...keys.map((k) => ask[k] / N.lim[k] - 1));
  const walkP = 0.04 + Math.max(0, excess) * 1.1 + N.round * 0.06 + (N.last ? 0.55 : 0);
  if (chance(walkP)) { negoWalk(S, a); return { done: true, msg: `❌ ${party} trouve vos exigences excessives et quitte la table.` }; }
  const nc = {};
  for (const k of keys) nc[k] = ask[k] <= N.lim[k] ? ask[k] : negoRound(k, N.cur[k] + (N.lim[k] - N.cur[k]) * rand(0.45, 0.8));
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
  if (!res.keep) S.approvals = S.approvals.filter((x) => x.id !== id);
  return res;
}

function playerWantsMove(S, p, buyerClub, newSal) {
  const cur = clubOf(S, p);
  const repDiff = buyerClub.rep - (cur?.rep || 0);
  let w = repDiff / 10 + (newSal - p.sal) / Math.max(p.sal, 50000) * 1.5;
  if (p.goal === 'bigclub') w += repDiff / 10;
  if (p.goal === 'money') w += (newSal - p.sal) / Math.max(p.sal, 50000);
  if (p.goal === 'family' && leagueById[buyerClub.lg].country !== leagueOf(S, p)?.country) w -= 1.2;
  if (p.goal === 'playtime') w += (p.ab - avgSquad(S, buyerClub.id)) / 8;
  return w;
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
  p.club = buyerId; p.sal = Math.round(sal / 1000) * 1000; p.cEnd = S.week + years * 52; p.wantsMove = false; p.college = false;
  p.val = marketValue(p, S);
  if (p.ag === 'P') {
    const det = commPreview(S, fee ? 'transfer' : 'contract', p, { fee, sal: p.sal, years }).map(commText);
    const tc = p.sp === 'foot' ? Math.round(fee * S.agency.comm.footTransfer) : 0;
    if (tc) collectCommission(S, 'Commissions transferts', tc, p);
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
    if (opt === 'pitch') { const r = startPitch(S, p.id); return { msg: r.msg, keep: !r.ok }; }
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
      doTransfer(S, p, buyer, fee, sal, years);
      return { msg: `Transfert validé. ${p.n} rejoint ${S.clubs[buyer].name}.` };
    }
    if (opt === 'nego' || opt === 'boss') return agentNego(S, a, opt === 'boss');
    if (wants > 0.5) { p.sat = clamp(p.sat - 15, 0, 100); addNews(S, `😠 ${p.n} est furieux que son transfert vers ${S.clubs[buyer].name} ait été refusé.`, 'bad', pid); }
    return { msg: 'Offre refusée.' };
  },
  contract(S, a, opt) { // contrat pour un joueur libre (ou agence libre basket / draft)
    const { pid, club, sal, years } = a.data;
    const p = S.players[pid];
    if (!p || p.ag !== 'P') return {};
    if (opt === 'accept') { doTransfer(S, p, club, 0, sal, years); p.sat = clamp(p.sat + 8, 0, 100); return { msg: `${p.n} signe à ${S.clubs[club].name}.` }; }
    if (opt === 'nego' || opt === 'boss') return agentNego(S, a, opt === 'boss');
    return { msg: 'Proposition déclinée.' };
  },
  renewal(S, a, opt) {
    const { pid, sal, years } = a.data;
    const p = S.players[pid];
    if (!p || p.ag !== 'P' || !p.club) return {};
    const done = (s) => {
      p.sal = Math.round(s / 1000) * 1000; p.cEnd = S.week + years * 52; p.sat = clamp(p.sat + 6, 0, 100);
      // Prime de signature : commission sur la hausse de salaire (pour le foot, payée par le club)
      addNews(S, `📝 ${p.n} prolonge avec ${clubOf(S, p).name} jusqu'en ${2026 + Math.floor(p.cEnd / 52) + 1} (${money(p.sal)}/an).`, 'good', pid, { det: commPreview(S, 'renewal', p, { sal: p.sal, years }).map(commText) });
    };
    if (opt === 'accept') { done(sal); return { msg: 'Prolongation signée.' }; }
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
    if (opt === 'share') { s.share = Math.min(0.6, s.share + 0.05); s.mor = clamp(s.mor + 20, 0, 100); return { msg: `${s.n} garde désormais ${pct(s.share)} des commissions.` }; }
    if (opt === 'salary') { s.sal = Math.round(s.sal * 1.15 / 50) * 50; s.mor = clamp(s.mor + 15, 0, 100); return { msg: `Salaire porté à ${money(s.sal)}/mois.` }; }
    if (opt === 'promo') { s.level = s.level === 'junior' ? 'confirmé' : 'senior'; s.sal = Math.round(s.sal * 1.08 / 50) * 50; s.mor = clamp(s.mor + 12, 0, 100); return { msg: `${s.n} est promu ${s.level}.` }; }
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
    if (chance(0.5)) { const fine = legal * 3; spend(S, 'Amendes', fine); S.agency.rep.foot = clamp(S.agency.rep.foot - 2, 0, 99); S.agency.rep.bask = clamp(S.agency.rep.bask - 2, 0, 99); addNews(S, `⚖️ La fédération inflige une amende de ${money(fine)} à l'agence.`, 'bad'); return { msg: 'Sanction prononcée.' }; }
    return { msg: 'L\'enquête est classée sans suite.' };
  },
  offer(S, a, opt) { // offre de rachat de l'agence par une agence géante
    if (opt === 'sell') { S.gameOver = { reason: 'sold', amount: a.data.amount }; return { msg: 'Vous avez vendu l\'agence.' }; }
    return { msg: 'Offre refusée. Vous restez seul maître à bord.' };
  },
};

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
export function refreshMarket(S, channel = 'free') {
  const cnt = channel === 'hunter' ? 5 : 9;
  const repAvg = (S.agency.rep.foot + S.agency.rep.bask) / 2 + office(S).prestige * 2;
  const baseQ = clamp(6 + repAvg / 12, 6, 15);
  const out = [];
  for (let i = 0; i < cnt; i++) {
    const role = weightedPick(Object.keys(ROLES), (r) => (r === 'director' ? (S.agency.office >= 2 ? 0.6 : 0) : r === 'agent' ? 3 : r === 'secretary' ? 1.5 : 2));
    const q = channel === 'hunter' ? baseQ + randi(3, 6) : baseQ + randi(-3, 2);
    const s = genStaff(S, role, q, { sport: pick(S.agency.divisions.concat(['foot', 'bask'])) });
    if (channel === 'hunter') { s.sal = Math.round(s.sal * 1.1 / 50) * 50; }
    s.fuzz = channel === 'hunter' ? 1 : 3;
    out.push(s);
  }
  if (channel === 'free') { S.market = out; S.marketWeek = S.week; } else S.market = out.concat(S.market).slice(0, 14);
  return out;
}

export function hireStaff(S, cid) {
  const c = S.market.find((x) => x.id === cid);
  if (!c) return 'Candidat introuvable.';
  if (Object.keys(S.staff).length >= office(S).cap) return `Vos locaux sont pleins (${office(S).cap} places). Déménagez d'abord.`;
  if (c.role === 'director' && S.agency.office < 2) return 'Un directeur de division demande au moins un bureau moyen.';
  // Les bons profils hésitent à rejoindre une petite agence
  const repNeed = (staffSkill(c) - 10) * 4;
  const rep = Math.max(S.agency.rep.foot, S.agency.rep.bask) + office(S).prestige * 2;
  if (repNeed > rep + 12 && !chance(0.35)) { S.market = S.market.filter((x) => x.id !== cid); return `${c.n} a décliné : votre agence n'est pas encore assez prestigieuse pour lui.`; }
  const hire = { ...c }; delete hire.fuzz; delete hire.interviewed;
  hire.hired = S.week; hire.mor = 75;
  S.staff[hire.id] = hire;
  S.market = S.market.filter((x) => x.id !== cid);
  spend(S, 'Recrutement', Math.round(hire.sal * 0.5));
  addNews(S, `🆕 ${hire.n} rejoint l'agence comme ${ROLES[hire.role].name.toLowerCase()}.`, 'good', null, { msg: true });
  return `${hire.n} est embauché·e.`;
}

export function fireStaff(S, sid) {
  const s = S.staff[sid];
  if (!s) return '';
  const indem = s.sal * 3;
  spend(S, 'Indemnités de licenciement', indem);
  delete S.staff[sid];
  reassignClientsOf(S, sid);
  S.pitches = S.pitches.filter((x) => x.agent !== sid);
  for (const o of staffList(S)) o.mor = clamp(o.mor - 3, 0, 100);
  addNews(S, `🚪 ${s.n} est licencié·e (indemnités : ${money(indem)}).`, 'info');
  return `${s.n} a quitté l'agence. Ses clients restent chez vous (clause de non-sollicitation).`;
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
  const cost = 18000;
  if (s.lic.includes(sport)) return 'Déjà licencié.';
  if (s.training) return 'Formation déjà en cours.';
  spend(S, 'Licences et formations', cost);
  s.training = { sport, until: S.week + 8 };
  return `${s.n} commence la formation de licence ${SPORTS[sport].name} (8 semaines, ${money(cost)}).`;
}

export function openDivision(S, sport) {
  const cost = 120000;
  if (S.agency.divisions.includes(sport)) return 'Division déjà ouverte.';
  if (!SPORTS[sport].available) return 'Cette division arrive dans une prochaine phase.';
  spend(S, 'Ouverture de division', cost);
  S.agency.divisions.push(sport);
  S.agency.rep[sport] = Math.max(S.agency.rep[sport], 6);
  addNews(S, `🏟️ Ouverture de la division ${SPORTS[sport].name}. Il faut maintenant des agents licenciés et des recruteurs.`, 'good');
  return `Division ${SPORTS[sport].name} ouverte (${money(cost)}).`;
}

export function moveOffice(S, lvl) {
  const o = OFFICES[lvl - 1];
  const n = Object.keys(S.staff).length;
  if (n > o.cap) return `Trop de personnel (${n}) pour ${o.cap} places.`;
  const cost = Math.round(o.rent * city(S).rent * 2);
  spend(S, 'Déménagement', cost);
  S.agency.office = lvl;
  addNews(S, `🏢 L'agence s'installe : ${o.name}.`, 'good');
  return `Déménagement effectué (${money(cost)}).`;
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
  calendarNews(S, wy);

  const str = SE.clubStrengths(S);
  simulateMatches(S);
  SE.playLeagueWeek(S, str);
  seasonEvents(S, str);
  for (const sp of ['foot', 'bask']) if (SE.isIntlWeek(sp, w)) intlWeek(S, sp);
  progressTraining(S);
  runScouting(S);
  runPitches(S);
  runMarket(S);
  runContracts(S);
  runRandomEvents(S);
  expireApprovals(S);
  if (wy === 50) runDraft(S);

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
    S.boss.energy = clamp(S.boss.energy - 1.1 - load * 0.6 + (S.agency.office >= 2 ? 0.3 : 0), 0, 100);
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

function newSeason(S) {
  // Vieillissement, retraites, nouveaux jeunes, archivage des stats
  for (const p of Object.values(S.players)) {
    p.age++;
    SE.closeStint(S, p, seasonOf(S.week) - 1);
    p.st = { m: 0, g: 0, a: 0, r: 0, pts: 0 };
    const retireAge = p.sp === 'foot' ? 34 : 35;
    if (p.age >= retireAge && chance((p.age - retireAge + 1) * 0.3 + (p.ab < 55 ? 0.2 : 0))) {
      if (p.ag === 'P') addNews(S, `🏁 ${p.n} annonce sa retraite sportive à ${p.age} ans.`, 'info', p.id);
      const clubLg = p.club ? S.clubs[p.club].lg : null;
      const club = p.club;
      delete S.players[p.id];
      delete S.known[p.id];
      if (clubLg) genYouth(S, clubLg, club);
    }
  }
  // Remplir l'effectif des clubs
  const counts = {};
  for (const p of Object.values(S.players)) if (p.club) counts[p.club] = (counts[p.club] || 0) + 1;
  for (const c of Object.values(S.clubs)) {
    const need = (leagueById[c.lg].squad || (leagueById[c.lg].sport === 'foot' ? 18 : 12)) - (counts[c.id] || 0);
    for (let i = 0; i < need; i++) genYouth(S, c.lg, c.id);
  }
  // Les joueurs libres sans perspective quittent le circuit professionnel
  for (const p of Object.values(S.players)) {
    if (!p.club && !p.college && p.ag !== 'P' && !S.pitches.some((x) => x.pid === p.id) && (p.age >= 24 || p.pot < 50) && p.ab < 62) { delete S.players[p.id]; delete S.known[p.id]; }
  }
  S.pitches = S.pitches.filter((x) => S.players[x.pid]);
  S.scoutRequests = (S.scoutRequests || []).filter((r) => S.players[r.pid]);
  S.approvals = S.approvals.filter((a) => !a.data.pid || S.players[a.data.pid]);
  for (let i = 0; i < 25; i++) genCollegeProspect(S);
  // Nouveaux jeunes sans club (vivier)
  for (let i = 0; i < 20; i++) { const lg = pick(['AFR', 'FRA2', 'AFR', 'BAFR', 'POR']); const p = genYouth(S, lg, null); p.club = null; p.sal = 0; }
  for (const s of staffList(S)) { s.perfYear = 0; }
  SE.resetTables(S);
  S.offers = [];
  addNews(S, `📅 Nouvelle saison ${2026 + Math.floor(S.week / 52)}-${String(2027 + Math.floor(S.week / 52)).slice(2)} !`, 'info');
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
    const n = sport === 'foot' ? 11 : 8;
    const avg = sum(avail.slice(0, n), (p) => p.ab) / Math.max(1, Math.min(n, avail.length));
    avail.slice(0, n).forEach((p) => {
      p.st.m++;
      const rating = clamp(6.4 + (p.ab - avg) / 10 + p.form / 7 + gauss() * 0.7, 3, 10);
      p.st.r += rating;
      p.lastRating = Math.round(rating * 10) / 10;
      if (sport === 'foot') {
        const gc = { ATT: 0.42, MIL: 0.14, DEF: 0.04, GB: 0 }[p.pos] * (p.ab / 72) * (1 + p.form / 20);
        if (chance(gc)) p.st.g++;
        if (chance(gc * 0.7 + 0.04)) p.st.a++;
      } else {
        p.st.pts += Math.max(0, Math.round((p.ab - 35) / 2.4 + gauss() * 5 + p.form / 2));
      }
      if (chance(0.012)) {
        p.inj = chance(0.15) ? randi(10, 30) : randi(1, 6);
        if (p.ag === 'P') {
          addNews(S, `🚑 ${p.n} blessé : ${p.inj} semaine(s) d'absence.`, p.inj > 9 ? 'bad' : 'info', p.id);
          if (p.inj > 9) p.sat = clamp(p.sat - 4, 0, 100);
        }
      }
    });
    // Remplaçants sans temps de jeu
    avail.slice(n).forEach((p) => { p.lastRating = null; });
    }
  }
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
    const markets = city(S).markets;
    const rep = agencyRep(S, sport);
    const pool = Object.values(S.players).filter((p) => p.sp === sport && p.ag !== 'P' && !S.pitches.some((x) => x.pid === p.id) &&
      !hasApproval(S, 'report', p.id) && (!S.known[p.id] || S.week - S.known[p.id].w > 26) && p.pot >= 48 && p.ab <= rep + 45);
    if (!pool.length) continue;
    const p = weightedPick(pool, (x) => {
      let wgt = Math.max(1, x.pot - 45) * (x.ag ? 1 : 2.2) * (x.age <= 22 ? 1.6 : 1);
      if (x.club && markets.includes(S.clubs[x.club].lg)) wgt *= 2.5;
      if (x.college) wgt *= 1.5;
      wgt *= 1 + (sc.a.det - 10) / 20 * (x.pot - x.ab) / 10;
      if (x.ab * 0.75 > rep + 30) wgt *= 0.3; // trop gros pour l'agence aujourd'hui
      return wgt;
    });
    makeReport(S, p, sc);
    pushReport(S, p, sc);
  }
}

function pushReport(S, p, sc, follow) {
  const k = S.known[p.id];
  if (S.agency.thresholds.reportAuto > 0 && p.val <= S.agency.thresholds.reportAuto && !follow) {
    const r = startPitch(S, p.id);
    if (r.ok) { addNews(S, `🔭 Délégation : ${sc?.n || 'un recruteur'} a repéré ${p.n} (${p.age} ans), démarchage lancé automatiquement.`, 'info', p.id); return; }
  }
  addApproval(S, {
    type: 'report', title: `Rapport : ${p.n}`, icon: '🔭',
    sub: `${p.age} ans · ${clubOf(S, p)?.name || (p.college ? 'Université' : 'Sans club')}`,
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
    if (chance(c)) signClient(S, p, ag.id, p.ag);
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
  const cands = Object.values(S.clubs).filter((c) => leagueById[c.lg].sport === p.sp && c.id !== p.club && c.rep >= p.ab - 10 && c.rep <= p.ab + 18);
  if (!cands.length) return null;
  return weightedPick(cands, (c) => 1 + Math.max(0, (c.rel || 0)) / 20 + (opts.up && cur && c.rep > cur.rep ? 2 : 0));
}

// ---------- Proposer un client à un club ----------
export function offerCheck(S, p, c, pending = false) {
  if (!p || p.ag !== 'P') return 'Ce joueur n\'est pas votre client.';
  if (leagueById[c.lg].sport !== p.sp) return 'Mauvais sport.';
  if (p.club === c.id) return `${p.n} joue déjà à ${c.name}.`;
  if (p.college) return 'Les universitaires passent par la draft.';
  if (p.club && transferLocked(S, p)) return `${p.n} vient d'arriver dans son club : il doit y finir la saison (transférable à partir du ${unlockLabel(S, p)}).`;
  if (p.club && p.sp === 'bask') return 'En basket, un joueur sous contrat ne change d\'équipe que par échange entre clubs : attendez la fin de son contrat.';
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
        body: `${c.name} répond à votre proposition : ${money(fee)} à ${clubOf(S, p).name} pour ${p.n}, salaire ${money(sal)}/an sur ${years} ans (actuel : ${money(p.sal)}). ${wants > 0.5 ? 'Le joueur est très emballé.' : wants > 0 ? 'Le joueur est plutôt intéressé.' : wants > -0.6 ? 'Le joueur hésite.' : 'Le joueur ne veut pas y aller.'}`,
        data: { pid: p.id, buyer: c.id, fee, sal, years }, exp: S.week + 2,
        options: [{ k: 'accept', label: 'Accepter', style: 'primary' }, { k: 'nego', label: 'Faire négocier', style: '' }, { k: 'boss', label: 'Négocier moi-même (1 PA)', style: '', ap: 1 }, { k: 'refuse', label: 'Refuser', style: 'ghost' }],
        def: 'refuse',
      });
    } else {
      const sal = Math.round(expectedSalary(p, c.lg) * rand(0.85, 1.1) / 1000) * 1000;
      addApproval(S, {
        type: 'contract', title: `Proposition de contrat : ${p.n}`, icon: '📄', sub: `${c.name} (${lg.name}) · suite à votre proposition`,
        body: `${c.name} est intéressé par ${p.n} (libre) et propose ${money(sal)}/an pendant ${years} an(s).`,
        data: { pid: p.id, club: c.id, sal, years }, exp: S.week + 2,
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
  for (const sport of ['foot', 'bask']) {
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
            const transferCom = Math.round(fee * S.agency.comm.footTransfer);
            const auto = S.agency.thresholds.transferAuto > 0 && fee <= S.agency.thresholds.transferAuto && fee < 1e6;
            const wants = playerWantsMove(S, p, buyer, sal);
            if (auto && wants > 0) { doTransfer(S, p, buyer.id, fee, sal, years); p.lastMove = w; continue; }
            addApproval(S, {
              type: 'transfer', title: `Offre de transfert : ${p.n}`, icon: '🔁',
              sub: `${buyer.name} (${lg.name})`,
              body: `${buyer.name} propose ${money(fee)} à ${clubOf(S, p).name} pour ${p.n}. Salaire proposé : ${money(sal)}/an sur ${years} ans (actuel : ${money(p.sal)}). Commission de transfert estimée : ${money(transferCom)}. ${wants > 0.5 ? 'Le joueur est très emballé.' : wants > 0 ? 'Le joueur est plutôt intéressé.' : wants > -0.6 ? 'Le joueur hésite.' : 'Le joueur ne veut pas y aller.'}`,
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
          addApproval(S, {
            type: 'contract', title: `Proposition de contrat : ${p.n}`, icon: '📄', sub: `${buyer.name} (${leagueById[buyer.lg].name})`,
            body: `${agent.n} a trouvé un club pour ${p.n}, libre de tout contrat : ${money(sal)}/an pendant ${years} an(s).`,
            data: { pid: p.id, club: buyer.id, sal, years }, exp: S.week + 2,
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
      for (let i = 0; i < (sport === 'foot' ? 10 : 5); i++) {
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
            p.sal = sal; p.cEnd = w + years * 52; addNews(S, `📝 Délégation : ${p.n} prolonge avec ${c.name} (${money(sal)}/an).`, 'good', p.id);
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
      if (keep) { p.cEnd = w + randi(1, 4) * 52; continue; }
      const c = clubOf(S, p);
      if (p.ag === 'P') addNews(S, `🆓 ${p.n} arrive en fin de contrat avec ${c.name} : il est libre.`, 'info', p.id);
      p.club = null; p.sal = 0; p.noRenew = false;
      p.val = marketValue(p, S);
    }
  }
}

function runDraft(S) {
  const prospects = Object.values(S.players).filter((p) => p.college).sort((a, b) => (b.ab * 0.6 + b.pot * 0.4) - (a.ab * 0.6 + a.pot * 0.4)).slice(0, 32);
  const teams = shuffle(Object.values(S.clubs).filter((c) => c.lg === 'LPA'));
  prospects.forEach((p, i) => {
    const team = teams[i % teams.length];
    const sal = Math.round((10500000 * Math.pow(0.93, i) + 1100000) / 1000) * 1000;
    doTransfer(S, p, team.id, 0, sal, 4);
    p.college = false;
    if (p.ag === 'P') { addNews(S, `🏀 DRAFT : ${p.n} est sélectionné en ${i + 1}${i ? 'e' : 're'} position par ${team.name} ! Contrat rookie de ${money(sal)}/an.`, 'good', p.id); S.agency.rep.bask = clamp(S.agency.rep.bask + (32 - i) / 10, 0, 99); }
  });
  addNews(S, `🏀 La draft NBA a eu lieu : ${prospects[0]?.n} est le premier choix.`, 'info');
  // Les non-draftés quittent l'université
  for (const p of Object.values(S.players)) if (p.college && p.age >= 22) p.college = false;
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
    if (p && !hasApproval(S, 'poach', p.id)) {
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
    const buyer = Object.values(S.rivals).sort((a, b) => b.rep.foot + b.rep.bask - a.rep.foot - a.rep.bask)[0];
    addApproval(S, {
      type: 'offer', title: 'Offre de rachat', icon: '🏦', sub: buyer.name,
      body: `${buyer.name} veut racheter l'agence pour ${money(amount)}. Accepter met fin à la partie.`,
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

// ---------- Mensuel ----------
function monthly(S, mk) {
  const c = city(S);
  const k = mk; // mois écoulé
  const L = (S.ledger[k] = S.ledger[k] || { in: {}, out: {} });
  // On impute au mois écoulé
  const add = (side, cat, v) => { if (!v) return; L[side][cat] = (L[side][cat] || 0) + v; S.agency.cash += side === 'in' ? v : -v; };

  // Revenus : commissions sur salaires et sponsors (versées en tranches mensuelles, toujours à l'heure)
  for (const p of clients(S)) {
    if (p.club && p.sal) {
      const v = Math.round(p.sal * salaryCommissionRate(S, p) / 12);
      add('in', 'Commissions salaires', v);
      const ag = S.staff[p.mand.agent];
      if (ag) { add('out', 'Part des agents', Math.round(v * ag.share)); ag.perf = (ag.perf || 0) + v; ag.perfYear = (ag.perfYear || 0) + v; }
    }
    p.spons = p.spons.filter((s) => s.end > S.week);
    for (const s of p.spons) {
      const v = Math.round(s.amt * s.pct / 12);
      add('in', 'Commissions sponsoring', v);
      const ag = S.staff[p.mand.agent];
      if (ag) { add('out', 'Part des agents', Math.round(v * ag.share)); ag.perf += v; ag.perfYear = (ag.perfYear || 0) + v; }
    }
  }
  // Dépenses
  add('out', 'Salaires du staff', sum(staffList(S), (s) => s.sal));
  add('out', 'Loyer', Math.round(office(S).rent * c.rent));
  add('out', 'Bases de données', 400 * S.agency.divisions.length + 150 * staffList(S, 'scout').length);
  add('out', 'Déplacements', Math.round(sum(staffList(S), (s) => (s.role === 'agent' || s.role === 'scout' ? 700 : 0)) * (0.6 + c.salary * 0.4)));
  add('out', 'Salaire du PDG', S.boss.salary);
  S.boss.cash += Math.round(S.boss.salary * 0.72);
  // Impôt sur le bénéfice du mois
  const inc = sum(Object.values(L.in)); const out = sum(Object.values(L.out));
  if (inc - out > 0) add('out', 'Impôts', Math.round((inc - out) * c.tax));

  // Progression des joueurs
  for (const p of Object.values(S.players)) {
    let d = 0;
    if (p.age <= 23) d = (p.pot - p.ab) * rand(0.015, 0.07) * (p.st.m > 2 || !inSeason(S.clubs[p.club]?.lg || 'ENG', S.week) ? 1.2 : 0.6);
    else if (p.age <= 28) d = (p.pot - p.ab) * rand(0, 0.05) + gauss() * 0.15;
    else if (p.age <= 31) d = -rand(0, 0.25);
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
    if (!p.club) target -= 12;
    if (p.goal === 'money' && p.sal < expectedSalary(p, p.club ? S.clubs[p.club].lg : 'FRA2') * 0.85) target -= 8;
    if (p.goal === 'bigclub' && p.club && S.clubs[p.club].rep < p.ab - 5) target -= 8;
    if (p.spons.length) target += 5;
    if (p.metBoss && S.week - p.metBoss < 12) target += 5;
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
    // Sponsoring
    const lg = leagueOf(S, p);
    const fame = p.ab + p.form * 0.8 + (lg ? lg.wealth * 4 : 0) + (p.sp === 'bask' && lg?.id === 'LPA' ? 6 : 0) + agencyRep(S, p.sp) / 12;
    p.fame = fame;
    if (fame > 64 && p.spons.length < 3 && chance((fame - 60) / 110) && !hasApproval(S, 'sponsor', p.id)) {
      const amt = Math.round(15000 * Math.exp((fame - 64) / 6.5) * rand(0.7, 1.3) / 1000) * 1000;
      const brand = pick(BRANDS.filter((b) => !p.spons.some((s) => s.brand === b)));
      const years = randi(1, 3);
      const com = amt * S.agency.comm.sponsor;
      if (com <= S.agency.thresholds.sponsorAuto) addSponsor(S, p, { brand, amt, years });
      else addApproval(S, {
        type: 'sponsor', title: `Sponsoring : ${p.n}`, icon: '💼', sub: brand,
        body: `${brand} veut faire de ${p.n} son ambassadeur : ${money(amt)}/an pendant ${years} an(s). Votre commission : ${money(com)}/an (${pct(S.agency.comm.sponsor)}).`,
        data: { pid: p.id, brand, amt, years }, exp: S.week + 3,
        options: [{ k: 'accept', label: 'Signer', style: 'primary' }, { k: 'nego', label: 'Faire négocier', style: '' }, { k: 'boss', label: 'Négocier moi-même (1 PA)', style: '', ap: 1 }, { k: 'refuse', label: 'Refuser', style: 'ghost' }],
        def: 'accept',
      });
    }
  }

  // Moral du staff et demandes d'augmentation
  const load = secretaryLoad(S);
  for (const s of staffList(S)) {
    let target = 65;
    if (s.role === 'agent') {
      const over = agentClients(S, s.id).length - agentCapacity(s);
      target -= Math.max(0, over) * 6;
      target += Math.min(10, (s.perfYear || 0) / 50000);
      target -= Math.max(0, (s.a.amb - 10) - s.share * 25);
    }
    if (load > 1) target -= (load - 1) * 25;
    target += office(S).prestige / 2;
    s.mor = clamp(s.mor + (target - s.mor) * 0.3 + gauss() * 3, 0, 100);
    if (s.role === 'agent' && s.a.amb >= 12 && (s.perfYear || 0) > 30000 && S.week - s.raiseAsked > 26 && chance(0.18) && !S.approvals.some((a) => a.type === 'raise' && a.data.sid === s.id)) {
      s.raiseAsked = S.week;
      addApproval(S, {
        type: 'raise', title: `${s.n} réclame plus`, icon: '💰', sub: `${ROLES[s.role].name} ${s.level}`,
        body: `${s.n} a rapporté ${money(s.perfYear)} cette saison et estime mériter mieux que ${pct(s.share)} des commissions et ${money(s.sal)}/mois.`,
        data: { sid: s.id }, exp: S.week + 3,
        options: [{ k: 'share', label: 'Part +5 pts', style: 'primary' }, { k: 'salary', label: 'Salaire +15 %', style: '' }, ...(s.level !== 'senior' ? [{ k: 'promo', label: 'Promotion', style: '' }] : []), { k: 'refuse', label: 'Refuser', style: 'ghost' }],
        def: 'refuse',
      });
    }
    // Démission (rare)
    if (s.mor < 22 && chance(0.25 * (s.a.loy < 10 ? 1.5 : 0.7))) {
      const rival = pick(Object.values(S.rivals));
      delete S.staff[s.id];
      reassignClientsOf(S, s.id);
      S.pitches = S.pitches.filter((x) => x.agent !== s.id);
      addNews(S, `📤 ${s.n} démissionne et rejoint ${rival.name}. Grâce à la clause de non-sollicitation, ses clients restent chez vous.`, 'bad', null, { msg: true });
    }
  }
  if (load > 1.05) addNews(S, '🗂️ Surcharge administrative : il manque des secrétaires. Les rapports arrivent en retard et le moral baisse.', 'bad');

  // Réputation : convergence vers la qualité réelle du portefeuille
  for (const sp of ['foot', 'bask']) {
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
    for (const sp of ['foot', 'bask']) r.rep[sp] = clamp(r.rep[sp] + gauss() * 0.4, 5, 99);
  }
  // Patrimoine du boss
  monthlyMarkets(S);
  // Marché de l'emploi renouvelé chaque mois
  refreshMarket(S, 'free');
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
  return growth * sum(list, (p) => (p.sal || 0) * (p.sp === 'foot' ? (p.sal > 200000 ? 0.03 : 0.05) : 0.04) + (p.sp === 'foot' ? p.val * 0.012 : 0) + (p.fame > 64 ? 15000 * Math.exp((p.fame - 64) / 6.5) * 0.15 : 0));
}

export function computeRankings(S) {
  const groups = { P: [] };
  for (const r of Object.values(S.rivals)) groups[r.id] = [];
  for (const p of Object.values(S.players)) if (p.ag && groups[p.ag]) groups[p.ag].push(p);
  const top100 = {};
  for (const sp of ['foot', 'bask']) {
    Object.values(S.players).filter((p) => p.sp === sp).sort((a, b) => b.ab - a.ab).slice(0, sp === 'foot' ? 100 : 50).forEach((p) => { top100[p.id] = true; });
  }
  const ourRev = last12Revenue(S);
  const rows = Object.entries(groups).map(([id, list]) => {
    const name = id === 'P' ? S.agency.name : S.rivals[id].name;
    const rev = id === 'P' ? ourRev : estRevenue(S, list);
    const aum = sum(list, (p) => (p.sal || 0) * Math.max(0, (p.cEnd - S.week) / 52) + sum(p.spons || [], (s) => s.amt));
    const revFoot = id === 'P' ? estRevenue(S, list.filter((p) => p.sp === 'foot')) : estRevenue(S, list.filter((p) => p.sp === 'foot'));
    const revBask = estRevenue(S, list.filter((p) => p.sp === 'bask'));
    return { id, name, rev, aum, clients: list.length, stars: list.filter((p) => top100[p.id]).length, revFoot, revBask, me: id === 'P' };
  });
  const rank = (key) => rows.slice().sort((a, b) => b[key] - a[key]);
  // Agent de l'année
  const ours = staffList(S, 'agent').map((s) => ({ name: s.n, agency: S.agency.name, v: s.perfYear || 0, me: true }));
  const others = Object.values(S.rivals).slice(0, 15).map((r) => ({ name: r.agentStar || (r.agentStar = `${pick(['M.', 'J.', 'A.', 'K.', 'S.'])} ${pick(['Okoro', 'Lambert', 'Ricci', 'Mendes', 'Walker', 'Diallo', 'Novak'])}`), agency: r.name, v: estRevenue(S, groups[r.id]) * 0.25 }));
  return {
    rev: rank('rev'), aum: rank('aum'), clients: rank('clients'), stars: rank('stars'), revFoot: rank('revFoot'), revBask: rank('revBask'),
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
