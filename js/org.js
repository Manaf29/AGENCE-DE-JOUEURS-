// Organisation de l'entreprise : organigramme (directeur des opérations, directeurs de division,
// directeurs marketing / finance / RH, responsables de bureau régional), délégation des décisions,
// objectifs, rapports, contrats du staff (CDD, CDI, stage), promotions et formations,
// réunion annuelle au siège, comptabilité par division (holding + divisions).
import { SPORTS, SPORT_IDS, ROLES, CITIES, POSTS, DELEG_LEVELS, DIV_GOALS, VISIONS, MKT_FOCUS, COURSES } from './data.js';
import { money, pct, clamp, chance, rand, randi, gauss, sum, monthKey, fmtDate, seasonOf, fmtMonthKey } from './util.js';
import { staffSkill, staffSalary, expectedSalary, leagueById, DEFAULT_LG } from './world.js';
import * as E from './engine.js';

const ensure = (S) => {
  S.org = S.org || {};
  const o = S.org;
  o.deleg = o.deleg || {};
  o.goal = o.goal || {};
  o.reports = o.reports || [];
  o.dec = o.dec || {};
  o.mkt = o.mkt || { budget: 0, focus: 'brand' };
  o.stat = o.stat || {};
  if (o.seminar == null) o.seminar = -1;
  return o;
};

// ---------- Postes ----------
export const postKind = (post) => (post ? post.split(':')[0] : null);
export const postArg = (post) => (post ? post.split(':')[1] : null);
export function postLabel(post) {
  const k = postKind(post); const x = postArg(post);
  if (k === 'div') return `Directeur ${SPORTS[x]?.name || ''}`.trim();
  if (k === 'br') return `Responsable du bureau de ${CITIES.find((c) => c.id === x)?.name || x}`;
  return POSTS[k]?.name || '';
}
export const holder = (S, post) => Object.values(S.staff).find((s) => s.post === post) || null;
export const headOf = (S, sp) => holder(S, `div:${sp}`);
export const coo = (S) => holder(S, 'coo');

// Liste des postes de l'organigramme (ouverts selon la taille de l'agence)
export function allPosts(S) {
  const out = ['coo', 'cmo', 'cfo', 'drh'];
  for (const sp of S.agency.divisions) out.push(`div:${sp}`);
  for (const b of S.agency.branches || []) out.push(`br:${b.city}`);
  return out;
}

// Compétence de quelqu'un s'il occupait ce poste
export const postSkill = (s, post) => staffSkill({ ...s, role: POSTS[postKind(post)].role });
export function canHold(S, s, post) {
  const P = POSTS[postKind(post)];
  if (!P) return 'Poste inconnu.';
  if (postKind(post) === 'coo' && S.agency.office < 2) return 'Le directeur des opérations demande au moins un bureau moyen.';
  if (postKind(post) === 'div' && !s.lic.includes(postArg(post)) && s.role !== 'director') return `Il faut la licence ${SPORTS[postArg(post)].name}.`;
  if (s.ct?.t === 'stage') return 'Un stagiaire ne peut pas occuper un poste de direction.';
  const sk = postSkill(s, post);
  const lead = s.a.lead ?? 8;
  if (lead < P.lead) return `Management insuffisant (${lead}/${P.lead}) : une formation au management est nécessaire.`;
  if (sk < P.req) return `Compétence insuffisante pour ce poste (${sk.toFixed(1)}/${P.req}) : une formation est nécessaire.`;
  return null;
}
// Formation conseillée pour atteindre un poste
export function suggestedCourse(s, post) {
  const P = POSTS[postKind(post)];
  if ((s.a.lead ?? 8) < P.lead) return (s.a.lead ?? 8) + 3 >= P.lead ? 'mgmt' : 'exec';
  const k = postKind(post);
  return k === 'cfo' ? 'fin' : k === 'cmo' || k === 'br' ? 'com' : k === 'drh' ? 'com' : 'mgmt';
}

export function assign(S, sid, post) {
  const s = S.staff[sid];
  if (!s) return 'Introuvable.';
  const why = canHold(S, s, post);
  if (why) return why;
  const cur = holder(S, post);
  if (cur && cur.id !== sid) cur.post = null;
  const prevRole = s.role;
  const role = POSTS[postKind(post)].role;
  const fromInside = !ROLES[prevRole]?.exec || prevRole !== role;
  s.post = post;
  s.role = role;
  if (postKind(post) === 'div' && !s.lic.includes(postArg(post))) s.lic.push(postArg(post));
  // Promotion : nouveau salaire du poste (jamais en baisse) et moral en hausse
  const newSal = Math.max(s.sal, staffSalary(s, E.city(S)));
  const raise = newSal - s.sal;
  s.sal = newSal;
  if (fromInside && prevRole !== role) {
    s.mor = clamp(s.mor + 15, 0, 100);
    s.promoted = S.week;
    if (s.ct?.t !== 'cdi') s.ct = { t: 'cdi' }; // un cadre dirigeant passe en CDI
    E.addNews(S, `⬆️ ${s.n} est promu·e ${postLabel(post).toLowerCase()}${raise > 0 ? ` (salaire ${money(s.sal)}/mois)` : ''}.`, 'good', null, { msg: true });
    if (prevRole === 'agent' && E.agentClients(S, sid).length) E.addNews(S, `ℹ️ ${s.n} garde ses clients mais aura moins de temps pour eux.`, 'info');
  } else E.addNews(S, `📌 ${s.n} prend le poste : ${postLabel(post).toLowerCase()}.`, 'good', null, { msg: true });
  return `${s.n} : ${postLabel(post)}.`;
}
export function unassign(S, sid) {
  const s = S.staff[sid]; if (!s || !s.post) return '';
  const lbl = postLabel(s.post);
  s.post = null;
  s.mor = clamp(s.mor - 15, 0, 100);
  return `${s.n} n'est plus ${lbl.toLowerCase()}. Il reste dans l'agence sans affectation.`;
}
// Après une embauche : un cadre recruté prend directement un poste vacant compatible
export function onHire(S, s) {
  s.ct = s.ct || { t: s.role === 'agent' ? 'cdd' : 'cdi' };
  if (s.ct.len) { s.ct.end = S.week + s.ct.len; delete s.ct.len; }
  if (!ROLES[s.role]?.exec) return;
  const vacant = allPosts(S).filter((p) => POSTS[postKind(p)].role === s.role && !holder(S, p) && !Object.values(S.staff).some((x) => x.post === p));
  const pick1 = vacant.find((p) => postKind(p) !== 'div' || s.lic.includes(postArg(p))) || null;
  if (pick1) { s.post = pick1; if (postKind(pick1) === 'div' && !s.lic.includes(postArg(pick1))) s.lic.push(postArg(pick1)); }
}
// Promotion de grade (junior → confirmé → senior)
export function promoteLevel(S, sid) {
  const s = S.staff[sid]; if (!s) return '';
  if (s.ct?.t === 'stage') return 'Un stagiaire doit d\'abord recevoir un contrat.';
  const next = s.level === 'junior' ? 'confirmé' : s.level === 'confirmé' ? 'senior' : null;
  if (!next) return 'Déjà senior.';
  const need = next === 'confirmé' ? 8 : 12;
  if (staffSkill(s) < need) return `Compétence ${staffSkill(s).toFixed(1)}/20 : il faut au moins ${need} pour passer ${next}. Une formation peut aider.`;
  s.level = next;
  s.sal = Math.max(Math.round(s.sal * 1.1 / 50) * 50, staffSalary(s, E.city(S)));
  s.mor = clamp(s.mor + 12, 0, 100);
  s.promoted = S.week;
  return `${s.n} passe ${next} (${money(s.sal)}/mois).`;
}

// ---------- Formations ----------
export const courseCost = (S, id) => Math.round(COURSES[id].cost * (holder(S, 'drh') ? 0.75 : 1));
export function startCourse(S, sid, id) {
  const s = S.staff[sid]; const c = COURSES[id];
  if (!s || !c) return '';
  if (s.course) return 'Une formation est déjà en cours.';
  if (s.training) return 'Une formation de licence est déjà en cours.';
  const cost = courseCost(S, id);
  bookDiv(S, homeDiv(S, s), 'out', 'Licences et formations', cost);
  E.spend(S, 'Licences et formations', cost);
  s.course = { id, until: S.week + c.weeks };
  s.mor = clamp(s.mor + 6, 0, 100);
  return `${s.n} commence : ${c.name} (${c.weeks} semaines, ${money(cost)}).`;
}
function progressCourses(S) {
  for (const s of Object.values(S.staff)) {
    if (!s.course || S.week < s.course.until) continue;
    const c = COURSES[s.course.id];
    for (const [k, v] of Object.entries(c.gain)) s.a[k] = clamp((s.a[k] ?? 8) + v, 1, 20);
    s.course = null;
    E.addNews(S, `🎓 ${s.n} termine : ${c.name} (${c.desc}).`, 'good', null, { msg: true });
  }
}

// ---------- Contrats du staff ----------
export const ctLabel = (s) => (!s.ct ? 'CDI' : s.ct.t === 'stage' ? `Stage jusqu'au ${fmtDate(s.ct.end)}` : s.ct.t === 'cdd' ? `CDD jusqu'au ${fmtDate(s.ct.end)}` : 'CDI');
export function severance(S, s) {
  if (s.ct?.t === 'stage') return 0;
  if (s.ct?.t === 'cdd') return Math.round(s.sal * clamp((s.ct.end - S.week) / 4.33, 1, 6)); // reste du contrat, plafonné à 6 mois
  return s.sal * (ROLES[s.role]?.exec ? 6 : 3);
}
// Ce que demande la personne pour signer / prolonger
export function staffDemand(S, s, type) {
  const perf = (s.perfYear || 0) / Math.max(1, s.perfDiv || 1);
  let up = 0.03 + (s.a.amb - 10) / 100 + (staffSkill(s) - 10) / 80 + (s.mor < 50 ? 0.05 : 0);
  if (type === 'cdi') up -= 0.04; // la sécurité d'un CDI vaut quelque chose
  const base = s.ct?.t === 'stage' ? staffSalary({ ...s, level: 'junior' }, E.city(S)) : s.sal;
  const sal = Math.round(Math.max(base, base * (1 + clamp(up, 0, 0.25))) / 50) * 50;
  const share = s.role === 'agent' ? clamp(Math.round((Math.max(s.share, s.ct?.t === 'stage' ? 0.22 : 0) + (perf > 60000 && s.a.amb > 11 ? 0.03 : 0)) * 100) / 100, 0.1, 0.6) : 0;
  return { sal, share };
}
export function acceptChance(S, s, off, type) {
  const d = staffDemand(S, s, type);
  const yearVal = (x) => x.sal * 12 + (s.role === 'agent' ? x.share * Math.max(40000, s.perfYear || 0) : 0);
  const gap = (yearVal(off) - yearVal(d)) / Math.max(1, yearVal(d));
  const drh = holder(S, 'drh');
  let c = 0.55 + gap * 4 + (s.mor - 60) / 150 + ((s.a.loy ?? 10) - 10) / 40 + (type === 'cdi' ? 0.12 : 0) + (drh ? staffSkill(drh) / 200 : 0);
  if (s.ct?.t === 'stage') c += 0.15; // un stagiaire veut être embauché
  return clamp(c, 0.03, 0.97);
}
// Proposition de contrat (prolongation, CDI, embauche d'un stagiaire)
export function offerContract(S, sid, off, type) {
  const s = S.staff[sid]; if (!s) return { msg: '' };
  if (s.ctRefused && S.week - s.ctRefused < 4) return { msg: `${s.n} a refusé il y a peu. Attendez quelques semaines.` };
  const c = acceptChance(S, s, off, type);
  if (chance(c)) {
    const wasIntern = s.ct?.t === 'stage';
    s.sal = Math.round(off.sal / 50) * 50;
    if (s.role === 'agent') s.share = off.share;
    s.ct = type === 'cdi' ? { t: 'cdi' } : { t: 'cdd', end: S.week + 52 * (off.years || 3) };
    s.mor = clamp(s.mor + 10, 0, 100);
    s.ctRefused = null;
    S.approvals = S.approvals.filter((a) => !(a.type === 'staffct' && a.data.sid === sid));
    const what = type === 'cdi' ? 'un CDI' : `un CDD de ${off.years || 3} ans`;
    E.addNews(S, `📄 ${s.n} signe ${what}${wasIntern ? ' à la fin de son stage' : ''} : ${money(s.sal)}/mois${s.role === 'agent' ? ` + ${pct(s.share)} des commissions` : ''}.`, 'good', null, { msg: true });
    return { ok: true, msg: `${s.n} accepte ${what}.` };
  }
  s.ctRefused = S.week;
  s.mor = clamp(s.mor - 6, 0, 100);
  return { ok: false, msg: `${s.n} refuse : ${money(staffDemand(S, s, type).sal)}/mois${s.role === 'agent' ? ` et ${pct(staffDemand(S, s, type).share)}` : ''} attendus.` };
}
function weeklyContracts(S) {
  for (const s of Object.values(S.staff)) {
    if (!s.ct || s.ct.t === 'cdi' || s.ct.end == null) continue;
    const left = s.ct.end - S.week;
    if (left <= 8 && left > 0 && !S.approvals.some((a) => a.type === 'staffct' && a.data.sid === s.id)) {
      const d = staffDemand(S, s, s.ct.t === 'stage' ? 'cdi' : 'cdd');
      const intern = s.ct.t === 'stage';
      E.addApproval(S, {
        type: 'staffct', title: intern ? `Fin de stage : ${s.n}` : `Fin de contrat : ${s.n}`, icon: '📄', sub: `${ROLES[s.role].name} · ${intern ? 'stage' : 'CDD'} jusqu'au ${fmtDate(s.ct.end)}`,
        body: intern ? `Le stage de ${s.n} se termine. Compétence ${staffSkill(s).toFixed(1)}/20. Pour l'embaucher, il demande ${money(d.sal)}/mois${s.role === 'agent' ? ` et ${pct(d.share)} des commissions` : ''}.`
          : `Le CDD de ${s.n} se termine. Pour prolonger, il demande ${money(d.sal)}/mois${s.role === 'agent' ? ` et ${pct(d.share)} des commissions` : ''} (aujourd'hui ${money(s.sal)}${s.role === 'agent' ? `, ${pct(s.share)}` : ''}).`,
        data: { sid: s.id }, exp: s.ct.end - 1,
        options: intern ? [{ k: 'cdi', label: 'Proposer un CDI', style: 'primary' }, ...(s.role === 'agent' ? [{ k: 'cdd', label: 'Proposer un CDD', style: '' }] : []), { k: 'nego', label: 'Négocier', style: '' }, { k: 'leave', label: 'Ne pas garder', style: 'ghost' }]
          : [{ k: 'cdd', label: 'Prolonger 3 ans (sa demande)', style: 'primary' }, { k: 'cdi', label: 'Proposer un CDI', style: '' }, { k: 'nego', label: 'Négocier', style: '' }, { k: 'leave', label: 'Laisser partir', style: 'ghost' }],
        def: intern ? 'leave' : 'cdd',
      });
    }
    if (left <= 0) {
      const intern = s.ct.t === 'stage';
      E.removeStaff(S, s.id);
      E.addNews(S, intern ? `👋 Fin de stage : ${s.n} quitte l'agence.` : `👋 Fin de contrat : ${s.n} quitte l'agence. ${E.clients(S).length ? 'Ses clients sont confiés à un autre agent.' : ''}`, 'info', null, { msg: true });
    }
  }
}
// Réponse au dossier de fin de contrat
export function resolveStaffCt(S, a, opt) {
  const s = S.staff[a.data.sid];
  if (!s) return {};
  if (opt === 'leave') { s.ct.end = Math.min(s.ct.end, S.week + 1); return { msg: `${s.n} partira à la fin de son contrat.` }; }
  if (opt === 'nego') return { msg: 'Ouvrez sa fiche pour lui faire une offre sur mesure.', keep: true, open: `staffd:${s.id}` };
  const type = opt === 'cdi' ? 'cdi' : 'cdd';
  const d = staffDemand(S, s, type);
  const r = offerContract(S, s.id, { ...d, years: 3 }, type);
  // Refus : le dossier reste ouvert jusqu'à son échéance pour une autre offre
  return { msg: r.msg, keep: !r.ok && S.week <= a.exp };
}

// ---------- Comptabilité par division ----------
// Les comptes de la holding (agence) regroupent tout ; chaque division a ses propres comptes.
export function bookDiv(S, sp, side, cat, v, k = monthKey(S.week)) {
  if (!sp || !v) return;
  S.dled = S.dled || {};
  const M = (S.dled[k] = S.dled[k] || {});
  const D = (M[sp] = M[sp] || { in: {}, out: {} });
  D[side][cat] = (D[side][cat] || 0) + v;
}
// Division de rattachement d'un membre du staff (null = siège / holding)
export function homeDiv(S, s) {
  if (!s) return null;
  if (postKind(s.post) === 'div') return postArg(s.post);
  if (s.role === 'agent' || s.role === 'scout' || s.role === 'director') return s.lic.find((l) => S.agency.divisions.includes(l)) || null;
  return null;
}
export function divPL(S, sp, months = 12, offset = 0) {
  const cur = monthKey(S.week) - offset;
  let inc = 0, out = 0; const cats = { in: {}, out: {} };
  for (const [k, M] of Object.entries(S.dled || {})) {
    if (cur - Number(k) >= months || Number(k) > cur) continue;
    const D = M[sp]; if (!D) continue;
    for (const [c, v] of Object.entries(D.in)) { inc += v; cats.in[c] = (cats.in[c] || 0) + v; }
    for (const [c, v] of Object.entries(D.out)) { out += v; cats.out[c] = (cats.out[c] || 0) + v; }
  }
  return { inc, out, res: inc - out, cats };
}
export function groupPL(S, months = 12, offset = 0) {
  const cur = monthKey(S.week) - offset;
  let inc = 0, out = 0;
  for (const [k, L] of Object.entries(S.ledger)) {
    if (cur - Number(k) >= months || Number(k) > cur) continue;
    inc += sum(Object.values(L.in)); out += sum(Object.values(L.out));
  }
  const divs = Object.fromEntries(S.agency.divisions.map((sp) => [sp, divPL(S, sp, months, offset)]));
  const dIn = sum(Object.values(divs), (d) => d.inc); const dOut = sum(Object.values(divs), (d) => d.out);
  return { inc, out, res: inc - out, divs, hold: { inc: inc - dIn, out: out - dOut, res: (inc - dIn) - (out - dOut) } };
}

// ---------- Effets de l'organisation sur le jeu ----------
const skillF = (s) => (s ? clamp(staffSkill(s) / 20, 0, 1) * (s.mor < 30 ? 0.6 : 1) : 0);
const vision = (S) => (S.org?.vision && S.org.vision.season >= seasonOf(S.week) - 0 ? S.org.vision.id : null);
export const visionOf = vision;
const goalOf = (S, sp) => (headOf(S, sp) ? S.org?.goal?.[sp] || 'balanced' : 'balanced');
const mktPower = (S) => {
  const b = S.org?.mkt?.budget || 0; if (!b) return 0;
  const cmo = holder(S, 'cmo');
  return Math.sqrt(b / 10000) * (cmo ? 0.5 + skillF(cmo) : 0.35);
};
// Bonus de chance de démarchage
export function pitchBonus(S, p) {
  return Math.min(0.1, pitchBonusRaw(S, p));
}
function pitchBonusRaw(S, p) {
  let b = 0;
  const h = headOf(S, p.sp);
  if (h) b += 0.02 + skillF(h) * 0.04;
  if (goalOf(S, p.sp) === 'growth') b += 0.03;
  if (goalOf(S, p.sp) === 'youth' && p.age <= 21) b += 0.05;
  if (vision(S) === 'croissance') b += 0.04;
  if (vision(S) === 'talents' && p.age <= 21) b += 0.06;
  if (S.org?.mkt?.focus === 'clients') b += Math.min(0.06, mktPower(S) * 0.03);
  return b;
}
export function satBonus(S, p) {
  let b = 0;
  const h = headOf(S, p.sp);
  if (h) b += 2 + skillF(h) * 4;
  if (goalOf(S, p.sp) === 'retain') b += 5;
  if (vision(S) === 'excellence') b += 5;
  const lg = p.club ? S.clubs[p.club]?.lg : p.lg;
  for (const br of S.agency.branches || []) if (holder(S, `br:${br.city}`) && CITIES.find((c) => c.id === br.city)?.markets.includes(lg)) b += 3;
  return b;
}
export function sponsorFactor(S, p) {
  let f = 1;
  if (goalOf(S, p.sp) === 'sponsor') f *= 1.4;
  if (S.org?.mkt?.focus === 'sponsors') f *= 1 + Math.min(0.8, mktPower(S) * 0.4);
  return f;
}
export function poachFactor(S, p) { return (goalOf(S, p.sp) === 'retain' ? 0.5 : 1) * (vision(S) === 'excellence' ? 0.7 : 1); }
export function moraleBonus(S) { const d = holder(S, 'drh'); return d ? 3 + skillF(d) * 6 : 0; }
export function quitFactor(S) { return holder(S, 'drh') ? 0.5 : 1; }
export function raiseFactor(S) { return vision(S) === 'rentabilite' ? 0.6 : 1; }
export function costFactor(S, sp) { return (vision(S) === 'rentabilite' ? 0.85 : 1) * (sp && goalOf(S, sp) === 'profit' ? 0.7 : 1); }
export function taxFactor(S) { const c = holder(S, 'cfo'); return c ? 1 - (0.04 + skillF(c) * 0.1) : 1; }
export function loanRateBonus(S) { const c = holder(S, 'cfo'); return c ? -0.004 - skillF(c) * 0.004 : 0; }
export function branchRep(S, city) { const m = holder(S, `br:${city}`); return 3 + (m ? 2 + skillF(m) * 3 : 0) + (vision(S) === 'international' ? 2 : 0); }
export function energyRelief(S) { const c = coo(S); return c ? 0.3 + skillF(c) * 0.4 : 0; }
export function candidateBonus(S) { const d = holder(S, 'drh'); return d ? 1 + Math.round(skillF(d) * 2) : 0; }

// ---------- Délégation ----------
const LEVEL1 = new Set(['report', 'sponsor', 'renewal', 'contract', 'mandate', 'fight', 'conflict']);
const LEVEL2 = new Set(['transfer', 'poach', 'scandal']);
// Qui traite un dossier ? { s, level, who }
function deciderFor(S, a) {
  const o = ensure(S);
  if (a.direct) return null;
  if (a.type === 'raise' || a.type === 'staffct') { const d = holder(S, 'drh'); return d ? { s: d, level: o.deleg.rh ?? 1, who: 'drh' } : null; }
  if (a.type === 'inquiry') { const c = coo(S); return c && (o.deleg.coo ?? 1) >= 2 ? { s: c, level: 2, who: 'coo' } : null; }
  if (a.type === 'offer') return null;
  const p = S.players[a.data.pid];
  const sp = p?.sp || (a.data.s1 && S.staff[a.data.s1]?.lic?.[0]);
  if (!sp) return null;
  const h = headOf(S, sp);
  if (h) return { s: h, level: o.deleg[sp] ?? 1, who: `div:${sp}` };
  const c = coo(S);
  if (c) return { s: c, level: o.deleg.coo ?? 1, who: 'coo' };
  return null;
}
function inScope(a, level) {
  if (a.type === 'raise' || a.type === 'staffct') return level >= 1;
  if (a.type === 'inquiry') return level >= 2;
  if (a.type === 'fight' && a.data.title) return level >= 2;
  if (a.type === 'mandate' && a.data.refuses) return level >= 2;
  if (LEVEL1.has(a.type)) return level >= 1;
  if (LEVEL2.has(a.type)) return level >= 2;
  return false;
}
// Choix du directeur pour un dossier (selon sa compétence et l'objectif de la division)
function decide(S, a, s) {
  const sk = staffSkill(s);
  const noise = () => gauss() * (20 - sk) / 5;
  const p = S.players[a.data.pid];
  const sp = p?.sp;
  const goal = sp ? goalOf(S, sp) : 'balanced';
  const negoOK = sk + (goal === 'profit' ? 3 : 0) >= 11;
  switch (a.type) {
    case 'report': {
      const k = S.known[p.id]; if (!k) return 'drop';
      const mid = (k.plo + k.phi) / 2;
      let thr = clamp(E.agencyRep(S, sp) * 0.4 + 40, 50, 74);
      if (goal === 'growth') thr -= 3;
      if (goal === 'youth' && p.age <= 21) thr -= 6;
      const agents = E.staffList(S, 'agent').filter((x) => x.lic.includes(sp) && S.pitches.filter((y) => y.agent === x.id).length < 3);
      if (!agents.length) return 'drop';
      return mid + noise() >= thr ? 'pitch' : 'drop';
    }
    case 'sponsor': return negoOK && chance(0.6) ? 'nego' : 'accept';
    case 'contract': case 'renewal': {
      const lg = a.data.club ? S.clubs[a.data.club]?.lg : p.club ? S.clubs[p.club]?.lg : DEFAULT_LG[sp];
      const exp = expectedSalary(p, lg);
      if (a.type === 'renewal' && a.data.sal < p.sal * 0.85 && p.ab >= 55) return 'refuse';
      return a.data.sal < exp * (0.95 + noise() / 40) && negoOK ? 'nego' : 'accept';
    }
    case 'transfer': return a.data.fee >= p.val * (0.95 + noise() / 40) || !negoOK ? 'accept' : 'nego';
    case 'mandate': return 'renew';
    case 'fight': return negoOK && chance(0.5) ? 'nego' : 'accept';
    case 'conflict': { const s1 = S.staff[a.data.s1]; const s2 = S.staff[a.data.s2]; return staffSkill(s1 || {}) + noise() >= staffSkill(s2 || {}) ? 'a' : 'b'; }
    case 'poach': return p.ab >= 60 || p.val > 1e6 ? 'counter' : 'let';
    case 'scandal': return p.ab >= 60 || p.spons.length ? 'crisis' : 'silence';
    case 'raise': { const st = S.staff[a.data.sid]; if (!st) return 'refuse'; const worth = (st.perfYear || 0) * (1 - st.share) > st.sal * 24; return worth ? (st.share < 0.45 ? 'share' : 'salary') : (st.mor < 40 && st.a.loy < 10 ? 'salary' : 'refuse'); }
    case 'staffct': {
      const st = S.staff[a.data.sid]; if (!st) return 'leave';
      const intern = st.ct?.t === 'stage';
      const needed = st.role === 'agent' && (E.agentClients(S, st.id).length > 0 || E.staffList(S, 'agent').filter((x) => x.id !== st.id && x.lic.some((l) => st.lic.includes(l))).length < 2);
      const good = staffSkill(st) + noise() / 2 >= (intern ? 7 : 6.5) || st.post || needed;
      return good ? (intern ? (st.role === 'agent' ? 'cdd' : 'cdi') : 'cdd') : 'leave';
    }
    case 'inquiry': return 'lawyer';
    default: return a.def;
  }
}
const OPT_LABEL = (a, k) => a.options.find((o) => o.k === k)?.label || k;
function logDecision(S, who, a, k, msg) {
  const o = ensure(S);
  (o.dec[who] = o.dec[who] || []).push({ w: S.week, t: `${a.title} → ${OPT_LABEL(a, k)}${msg ? ` (${msg})` : ''}` });
  if (o.dec[who].length > 40) o.dec[who].shift();
  o.stat[who] = (o.stat[who] || 0) + 1;
}
function runDelegation(S) {
  for (const a of S.approvals.slice()) {
    if (a.reco === undefined) {
      // Les agents s'adressent parfois directement au patron, sans passer par leur directeur
      const p = S.players[a.data.pid];
      if (p && headOf(S, p.sp) && chance(0.12)) { const ag = E.agentOf(S, p); if (ag) a.direct = ag.n; }
      a.reco = null;
    }
    const d = deciderFor(S, a);
    if (!d) continue;
    const k = decide(S, a, d.s);
    if (!inScope(a, d.level)) { a.reco = { who: d.s.n, post: postLabel(d.s.post), k, label: OPT_LABEL(a, k) }; continue; }
    if (a.type === 'mandate' && a.data.refuses) {
      // Le directeur rencontre le client lui-même
      const p = S.players[a.data.pid];
      if (p && chance(0.3 + staffSkill(d.s) / 60)) { a.data.refuses = false; p.sat = clamp(p.sat + 10, 0, 100); }
    }
    if (a.type === 'staffct') {
      const st = S.staff[a.data.sid];
      if (k !== 'leave' && st) {
        // Le DRH négocie : il propose un peu moins que la demande
        const t = k === 'cdi' ? 'cdi' : 'cdd';
        const dm = staffDemand(S, st, t);
        const off = { sal: Math.round(dm.sal * (0.96 + staffSkill(d.s) / 500) / 50) * 50, share: dm.share, years: 3 };
        const r = offerContract(S, st.id, off, t);
        logDecision(S, d.who, a, k, r.msg);
        if (r.ok) S.approvals = S.approvals.filter((x) => x !== a);
        else { a.reco = { who: d.s.n, post: postLabel(d.s.post), k, label: 'Il a échoué, à vous de voir' }; a.direct = d.s.n; }
        continue;
      }
    }
    const opt = a.options.find((x) => x.k === k);
    if (!opt || opt.ap) { a.reco = { who: d.s.n, post: postLabel(d.s.post), k, label: OPT_LABEL(a, k) }; continue; }
    const r = E.resolveApproval(S, a.id, k);
    if (r.keep) { a.reco = { who: d.s.n, post: postLabel(d.s.post), k, label: OPT_LABEL(a, k) }; continue; }
    logDecision(S, d.who, a, k, r.msg);
    E.addNews(S, `🗂️ ${d.s.n} (${postLabel(d.s.post).toLowerCase()}) : ${a.title} → ${OPT_LABEL(a, k)}. ${r.msg || ''}`, 'info', a.data.pid || null);
  }
}
// Objectif « croissance » ou « jeunes » : le directeur lance lui-même des démarchages
function directorInitiatives(S) {
  for (const sp of S.agency.divisions) {
    const h = headOf(S, sp); if (!h) continue;
    const goal = goalOf(S, sp);
    if (goal !== 'growth' && goal !== 'youth') continue;
    if (!chance(0.35 + skillF(h) * 0.3)) continue;
    const thr = clamp(E.agencyRep(S, sp) * 0.4 + 38, 48, 72);
    const known = Object.entries(S.known).map(([id, k]) => ({ p: S.players[id], k })).filter(({ p, k }) => p && p.sp === sp && p.ag !== 'P' && !S.pitches.some((x) => x.pid === p.id)
      && (k.plo + k.phi) / 2 >= thr && (goal !== 'youth' || p.age <= 21) && S.week - k.w < 40)
      .sort((a, b) => (b.k.plo + b.k.phi) - (a.k.plo + a.k.phi));
    const t = known[0];
    if (!t) continue;
    const r = E.startPitch(S, t.p.id);
    if (r.ok) {
      logDecision(S, `div:${sp}`, { title: `Démarchage de ${t.p.n}`, options: [] }, 'lancé', '');
      E.addNews(S, `🎯 ${h.n} (directeur ${SPORTS[sp].name}) lance un démarchage : ${r.msg}`, 'info', t.p.id);
    }
  }
}

// ---------- Semaine ----------
export function weekly(S) {
  ensure(S);
  progressCourses(S);
  weeklyContracts(S);
  directorInitiatives(S);
  runDelegation(S);
}

// ---------- Mois : budget marketing, finance, rapports ----------
export function monthly(S, add, k) {
  const o = ensure(S);
  // Marketing
  const b = o.mkt.budget || 0;
  if (b > 0) {
    add('out', 'Marketing et communication', b);
    const pw = mktPower(S);
    // La notoriété aide surtout une agence encore peu connue : l'effet s'essouffle avec la réputation
    if (o.mkt.focus === 'brand') for (const sp of S.agency.divisions) S.agency.rep[sp] = clamp(S.agency.rep[sp] + Math.min(0.5, pw * 0.2) * clamp((65 - S.agency.rep[sp]) / 40, 0, 1), 0, 99);
    S.boss.image = clamp(S.boss.image + (o.mkt.focus === 'brand' ? pw * 0.1 : 0), 0, 100);
  }
  if (vision(S) === 'croissance') for (const sp of S.agency.divisions) if (S.agency.rep[sp] < 60) S.agency.rep[sp] = clamp(S.agency.rep[sp] + 0.1, 0, 99);
  // Directeur financier : placement de la trésorerie
  const cfo = holder(S, 'cfo');
  if (cfo && S.agency.cash > 0) add('in', 'Produits financiers (trésorerie placée)', Math.round(S.agency.cash * (0.012 + skillF(cfo) * 0.015) / 12));
}
// Après l'impôt : rapports des directeurs
export function monthlyReports(S, k, taxSaved) {
  const o = ensure(S);
  const out = [];
  const M = (S.dled || {})[k] || {};
  const L = S.ledger[k] || { in: {}, out: {} };
  for (const sp of S.agency.divisions) {
    const h = headOf(S, sp); if (!h) continue;
    const D = M[sp] || { in: {}, out: {} };
    const inc = sum(Object.values(D.in)); const dep = sum(Object.values(D.out));
    const cl = E.clients(S, sp);
    const dec = (o.dec[`div:${sp}`] || []).filter((x) => monthKey(x.w) === k);
    const y = divPL(S, sp, 12);
    const lines = [
      `Chiffre d'affaires du mois : ${money(inc)} · charges directes : ${money(dep)} · contribution : ${money(inc - dep, { plus: true })}.`,
      `Sur 12 mois : ${money(y.res, { plus: true })} de contribution.`,
      `${cl.length} client(s), satisfaction moyenne ${cl.length ? Math.round(sum(cl, (p) => p.sat) / cl.length) : '-'}/100, réputation ${Math.round(S.agency.rep[sp])}.`,
      `Objectif : ${DIV_GOALS[goalOf(S, sp)].name}. Délégation : ${DELEG_LEVELS[o.deleg[sp] ?? 1].name}.`,
      ...(dec.length ? [`Décisions prises pour vous (${dec.length}) :`, ...dec.slice(-6).map((x) => `• ${x.t}`)] : ['Aucune décision prise ce mois-ci.']),
      ...divAlerts(S, sp, y),
    ];
    out.push({ by: h.id, post: `div:${sp}`, title: `${SPORTS[sp].icon} Rapport ${SPORTS[sp].name} · ${fmtMonthKey(k)}`, lines });
  }
  const cfo = holder(S, 'cfo');
  if (cfo) {
    const inc = sum(Object.values(L.in)); const dep = sum(Object.values(L.out));
    const g = groupPL(S, 12);
    out.push({ by: cfo.id, post: 'cfo', title: `💹 Rapport financier · ${fmtMonthKey(k)}`, lines: [
      `Résultat du mois : ${money(inc - dep, { plus: true })} (${money(inc)} encaissés, ${money(dep)} dépensés).`,
      `Trésorerie : ${money(S.agency.cash)}. Dettes : ${money(sum(S.loans || [], (l) => l.left))}.`,
      `Impôts économisés grâce à l'optimisation : ${money(taxSaved || 0)}.`,
      `Sur 12 mois : holding ${money(g.res, { plus: true })} dont siège ${money(g.hold.res, { plus: true })}.`,
      ...S.agency.divisions.map((sp) => `• ${SPORTS[sp].name} : ${money(g.divs[sp].res, { plus: true })}`),
      ...(S.agency.cash < 3 * dep ? ['⚠️ Moins de 3 mois de charges en trésorerie : prudence.'] : []),
    ] });
  }
  const cmo = holder(S, 'cmo');
  if (cmo) out.push({ by: cmo.id, post: 'cmo', title: `📣 Rapport marketing · ${fmtMonthKey(k)}`, lines: [
    `Budget : ${money(o.mkt.budget || 0)}/mois · priorité : ${MKT_FOCUS[o.mkt.focus].name}.`,
    o.mkt.budget ? `Efficacité estimée : ${Math.round(mktPower(S) * 100)} points.` : 'Sans budget, je ne peux rien lancer. Fixez un budget dans Organisation.',
    `Réputation : ${S.agency.divisions.map((sp) => `${SPORTS[sp].name} ${Math.round(S.agency.rep[sp])}`).join(' · ')}.`,
  ] });
  const drh = holder(S, 'drh');
  if (drh) {
    const st = Object.values(S.staff);
    const ending = st.filter((s) => s.ct?.end != null && s.ct.end - S.week <= 13);
    out.push({ by: drh.id, post: 'drh', title: `🧑‍💼 Rapport RH · ${fmtMonthKey(k)}`, lines: [
      `${st.length} salariés, moral moyen ${Math.round(sum(st, (s) => s.mor) / Math.max(1, st.length))}/100. Masse salariale ${money(sum(st, (s) => s.sal))}/mois.`,
      `${st.filter((s) => s.ct?.t === 'stage').length} stagiaire(s), ${st.filter((s) => s.ct?.t === 'cdd').length} CDD, ${st.filter((s) => !s.ct || s.ct.t === 'cdi').length} CDI.`,
      ...(ending.length ? [`Contrats qui se terminent dans les 3 mois : ${ending.map((s) => s.n).join(', ')}.`] : []),
      ...st.filter((s) => s.mor < 35).map((s) => `⚠️ ${s.n} a le moral au plus bas (${Math.round(s.mor)}).`),
      ...(o.dec.drh || []).filter((x) => monthKey(x.w) === k).map((x) => `• ${x.t}`),
    ] });
  }
  for (const br of S.agency.branches || []) {
    const m = holder(S, `br:${br.city}`); if (!m) continue;
    const c = CITIES.find((x) => x.id === br.city);
    const loc = E.clients(S).filter((p) => c.markets.includes(p.club ? S.clubs[p.club]?.lg : p.lg));
    out.push({ by: m.id, post: `br:${br.city}`, title: `📍 Bureau de ${c.name} · ${fmtMonthKey(k)}`, lines: [
      `Marchés suivis : ${c.markets.map((x) => leagueById[x]?.name).filter(Boolean).join(', ')}.`,
      `${loc.length} client(s) sur ces marchés${loc.length ? ` : ${loc.slice(0, 6).map((p) => p.n).join(', ')}` : ''}.`,
    ] });
  }
  // Directeur des opérations : rapport trimestriel consolidé
  const c = coo(S);
  if (c && k % 3 === 2) {
    const g = groupPL(S, 3);
    out.push({ by: c.id, post: 'coo', title: `🧭 Rapport trimestriel des opérations · ${fmtMonthKey(k)}`, lines: [
      `Trimestre : ${money(g.inc)} de chiffre d'affaires, résultat ${money(g.res, { plus: true })}.`,
      ...S.agency.divisions.map((sp) => `• ${SPORTS[sp].name} : contribution ${money(g.divs[sp].res, { plus: true })}${headOf(S, sp) ? ` (dirigée par ${headOf(S, sp).n})` : ' (sans directeur : je m\'en occupe)'}`),
      `• Siège : ${money(g.hold.res, { plus: true })}.`,
      ...(o.dec.coo || []).filter((x) => k - monthKey(x.w) < 3).slice(-6).map((x) => `• ${x.t}`),
      ...S.agency.divisions.flatMap((sp) => divAlerts(S, sp, divPL(S, sp, 12))),
      ...allPosts(S).filter((p) => !holder(S, p)).slice(0, 4).map((p) => `Poste vacant : ${postLabel(p)}.`),
    ] });
  }
  for (const r of out) {
    r.id = `r${S.week}_${r.post}`; r.w = S.week; r.read = false;
    o.reports.unshift(r);
  }
  if (o.reports.length > 60) o.reports.length = 60;
  if (out.length) E.addNews(S, `📑 ${out.length} rapport(s) de vos directeurs (Entreprise › Organisation).`, 'info');
}
function divAlerts(S, sp, y) {
  const out = [];
  if (y.res < 0 && y.inc > 0) out.push(`⚠️ ${SPORTS[sp].name} perd de l'argent sur 12 mois (${money(y.res, { plus: true })}).`);
  const ags = E.staffList(S, 'agent').filter((a) => a.lic.includes(sp));
  const over = ags.filter((a) => E.agentClients(S, a.id).length > E.agentCapacity(a));
  if (over.length) out.push(`⚠️ Agents surchargés : ${over.map((a) => a.n).join(', ')}. Il faudrait recruter.`);
  if (!ags.length) out.push(`⚠️ Aucun agent licencié en ${SPORTS[sp].name}.`);
  return out;
}

// ---------- Réunion annuelle au siège ----------
export const seminarCost = (S) => 5000 + 1500 * Object.keys(S.staff).length;
export const seminarDone = (S) => (S.org?.seminar ?? -1) >= seasonOf(S.week);
export function holdSeminar(S, visionId) {
  const o = ensure(S);
  if (seminarDone(S)) return 'La réunion annuelle de cette saison a déjà eu lieu.';
  if (!VISIONS[visionId]) return 'Choisissez une vision.';
  if (!E.spendAP(S, 1)) return 'Pas assez de points d\'action cette semaine.';
  const cost = seminarCost(S);
  E.spend(S, 'Séminaire annuel', cost);
  o.seminar = seasonOf(S.week);
  o.vision = { id: visionId, season: seasonOf(S.week) };
  for (const s of Object.values(S.staff)) s.mor = clamp(s.mor + 8 + (s.post ? 4 : 0), 0, 100);
  if (S.agency.holders?.length) S.board.conf = clamp(S.board.conf + 4, 0, 100);
  E.addNews(S, `🏛️ Réunion annuelle au siège : la vision de la saison est « ${VISIONS[visionId].name} ». Toute l'équipe repart motivée.`, 'good', null, { msg: true });
  return `Réunion tenue (${money(cost)}). Vision : ${VISIONS[visionId].name}.`;
}
// Propositions des directeurs pour la réunion
export function seminarProposals(S) {
  const out = [];
  for (const sp of S.agency.divisions) {
    const y = divPL(S, sp, 12);
    const h = headOf(S, sp);
    const who = h ? h.n : 'Le directeur des opérations';
    const ags = E.staffList(S, 'agent').filter((a) => a.lic.includes(sp));
    const cl = E.clients(S, sp);
    if (!h) out.push(`${SPORTS[sp].icon} Division ${SPORTS[sp].name} : pas de directeur. Nommer quelqu'un permettrait de déléguer.`);
    if (y.res < 0) out.push(`${SPORTS[sp].icon} ${who} : la division ${SPORTS[sp].name} perd ${money(-y.res)} sur 12 mois. Objectif conseillé : Rentabilité${sp === 'auto' ? ' ou Sponsoring' : ''}.`);
    if (ags.some((a) => E.agentClients(S, a.id).length > E.agentCapacity(a))) out.push(`${SPORTS[sp].icon} ${who} : nos agents ${SPORTS[sp].name} sont débordés, il faut recruter.`);
    if (cl.length && sum(cl, (p) => p.sat) / cl.length < 55) out.push(`${SPORTS[sp].icon} ${who} : les clients sont peu satisfaits. Objectif conseillé : Fidélisation.`);
    if (y.res > 0 && cl.length < 6) out.push(`${SPORTS[sp].icon} ${who} : la division est rentable mais petite. Objectif conseillé : Croissance.`);
  }
  if (!holder(S, 'cfo') && S.agency.cash > 1e6) out.push('💹 Avec une telle trésorerie, un directeur financier rapporterait des intérêts et des économies d\'impôt.');
  if (!holder(S, 'drh') && Object.keys(S.staff).length >= 10) out.push('🧑‍💼 L\'équipe grandit : un DRH garderait le moral et gérerait les contrats.');
  if (!holder(S, 'cmo')) out.push('📣 Personne ne s\'occupe de l\'image de l\'agence : un directeur marketing la ferait connaître.');
  return out;
}

// ---------- Migration ----------
export function migrate(S) {
  ensure(S);
  for (const s of Object.values(S.staff)) {
    if (s.a.lead == null) s.a.lead = clamp(Math.round(staffSkill(s) - 2 + gauss() * 2 + (s.role === 'director' ? 4 : 0)), 1, 20);
    if (!s.ct) s.ct = s.role === 'agent' ? { t: 'cdd', end: Math.max(S.week + 20, (s.hired || 0) + 52 * randi(2, 4)) } : { t: 'cdi' };
    if (s.ct.len) { s.ct.end = (s.hired ?? S.week) + s.ct.len; if (s.ct.end < S.week + 20) s.ct.end = S.week + 20 + randi(0, 52); delete s.ct.len; }
  }
  for (const s of S.market || []) { if (s.a.lead == null) s.a.lead = clamp(Math.round(staffSkill(s) - 2), 1, 20); s.ct = s.ct || (s.role === 'agent' ? { t: 'cdd', len: 104 } : { t: 'cdi' }); }
  // Anciens directeurs de division sans poste : on les affecte
  for (const s of Object.values(S.staff)) if (s.role === 'director' && !s.post) {
    const sp = s.lic.find((l) => S.agency.divisions.includes(l) && !headOf(S, l));
    if (sp) s.post = `div:${sp}`;
  }
}
