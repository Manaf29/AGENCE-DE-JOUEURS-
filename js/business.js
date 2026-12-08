// Vie de l'entreprise : valorisation, levées de fonds, actionnaires, conseil d'administration,
// dividendes, rachat d'actions, emprunts bancaires, bureaux régionaux et achat des locaux.
import { CITIES, OFFICES, INVESTOR_TYPES, DIVIDEND_TAX, OFFICE_PRICE_YEARS, SPORTS, SPORT_IDS } from './data.js';
import { rand, randi, pick, chance, clamp, sum, monthKey, money, pct } from './util.js';
import { nextId } from './world.js';

const cityOf = (S) => CITIES.find((c) => c.id === S.agency.city);
const officeOf = (S) => OFFICES[S.agency.office - 1];

// ---------- Flux de trésorerie hors exploitation ----------
// Ces mouvements (apports, emprunts, dividendes, immobilier) ne sont ni du chiffre d'affaires
// ni des charges : ils ne sont pas imposés et n'entrent pas dans les classements.
function ledger(S) {
  const k = monthKey(S.week);
  if (!S.ledger[k]) S.ledger[k] = { in: {}, out: {} };
  const L = S.ledger[k];
  L.cap = L.cap || {};
  return L;
}
export function capFlow(S, cat, amt) {
  if (!amt) return;
  const L = ledger(S);
  L.cap[cat] = (L.cap[cat] || 0) + amt;
  S.agency.cash += amt;
}
function opOut(S, cat, amt) {
  if (!amt) return;
  const L = ledger(S);
  L.out[cat] = (L.out[cat] || 0) + amt;
  S.agency.cash -= amt;
}

// ---------- Valorisation ----------
export function rev12(S) {
  const cur = monthKey(S.week);
  let t = 0;
  for (const [k, L] of Object.entries(S.ledger)) if (cur - Number(k) < 12) t += sum(Object.values(L.in));
  return t;
}
export function profit12(S) {
  const cur = monthKey(S.week);
  let t = 0;
  for (const [k, L] of Object.entries(S.ledger)) if (cur - Number(k) < 12) t += sum(Object.values(L.in)) - sum(Object.values(L.out));
  return t;
}
export const debt = (S) => sum(S.loans || [], (l) => l.left);
export const buildingValue = (S) => (S.agency.owned ? Math.round(S.agency.owned.value) : 0);
// Valeur des mandats : revenus futurs attendus du portefeuille
function bookValue(S) {
  return sum(Object.values(S.players).filter((p) => p.ag === 'P'), (p) => {
    const yrs = Math.max(0, (p.mand.end - S.week) / 52);
    const ann = (p.sal || 0) * (p.mand.pct || 0.05) + sum(p.spons || [], (s) => s.amt * s.pct);
    return ann * Math.min(3, yrs + 1);
  });
}
export function valuation(S) {
  const r = rev12(S);
  const rep = Math.max(...SPORT_IDS.map((sp) => S.agency.rep[sp] || 0));
  const mult = 2.2 + rep / 40 + (S.agency.branches?.length || 0) * 0.15;
  const v = r * mult + bookValue(S) * 0.6 + Math.max(0, S.agency.cash) + buildingValue(S) - debt(S);
  return Math.max(150000, Math.round(v / 10000) * 10000);
}
export const totalSeats = (S) => 2 + sum(S.agency.holders || [], (h) => h.seats || 0);
export const bossControls = (S) => S.agency.owner >= 0.5;

// ---------- Levées de fonds ----------
// Des investisseurs font des offres (renouvelées toutes les 8 semaines ou sur demande)
export function raiseOffers(S, force = false) {
  if (!force && S.raise && S.week - S.raise.w < 8) return S.raise.offers;
  const pre = valuation(S);
  const rep = Math.max(...SPORT_IDS.map((sp) => S.agency.rep[sp] || 0));
  const out = [];
  for (const t of INVESTOR_TYPES) {
    if (t.id === 'souverain' && (rep < 45 || pre < 8e6)) continue;
    if (t.id === 'media' && (rep < 30 || pre < 2e6)) continue;
    if (t.id === 'fonds' && pre < 600000) continue;
    if (!chance(t.id === 'angel' ? 0.9 : 0.6)) continue;
    const share = Math.round(rand(t.min, t.max) * 100) / 100;
    // L'investisseur négocie une décote (ou une prime pour les fonds stratégiques)
    const disc = t.id === 'angel' ? rand(0.75, 0.95) : t.id === 'souverain' ? rand(0.95, 1.15) : rand(0.8, 1.05);
    const amount = Math.round(pre * disc * share / (1 - share) / 10000) * 10000;
    out.push({ id: nextId(S, 'o'), type: t.id, name: pick(t.names), share, amount, pre: Math.round(pre * disc), sport: pick(S.agency.divisions) });
  }
  S.raise = { w: S.week, offers: out };
  return out;
}
const scale = (S, f) => { S.agency.owner *= f; for (const h of S.agency.holders) h.share *= f; };
export function acceptRaise(S, oid) {
  const o = S.raise?.offers.find((x) => x.id === oid);
  if (!o) return 'Offre expirée.';
  const t = INVESTOR_TYPES.find((x) => x.id === o.type);
  if (!bossControls(S) && S.board.conf < 45) return 'Le conseil d\'administration refuse cette levée de fonds : sa confiance en vous est trop faible.';
  scale(S, 1 - o.share);
  const h = S.agency.holders.find((x) => x.name === o.name);
  if (h) { h.share += o.share; h.invested += o.amount; }
  else S.agency.holders.push({ id: nextId(S, 'h'), name: o.name, type: o.type, share: o.share, invested: o.amount, seats: t.seats, since: S.week, recv: 0, sport: o.sport });
  capFlow(S, 'Levée de fonds', o.amount);
  if (t.perk === 'rep') S.agency.rep[o.sport] = clamp((S.agency.rep[o.sport] || 0) + 5, 0, 99);
  S.raise.offers = S.raise.offers.filter((x) => x.id !== oid);
  boardLog(S, `${o.name} entre au capital : ${money(o.amount)} pour ${pct(o.share)}.`);
  S.board.conf = clamp(S.board.conf + 5, 0, 100);
  return `🎉 ${o.name} investit ${money(o.amount)} et prend ${pct(o.share)} de l'agence. Vous détenez désormais ${pct(S.agency.owner, 1)}.`;
}
// Rachat d'actions : par l'agence (les parts sont annulées) ou par le PDG (il les récupère)
export function buybackPrice(S, h, part = 1) { return Math.round(valuation(S) * h.share * part * 1.15 / 1000) * 1000; }
export function buyback(S, hid, payer = 'agency', part = 1) {
  const h = S.agency.holders.find((x) => x.id === hid);
  if (!h) return 'Actionnaire introuvable.';
  const price = buybackPrice(S, h, part);
  const x = h.share * part;
  if (payer === 'agency') {
    if (S.agency.cash - price < 50000) return `Trésorerie insuffisante (il faut ${money(price)} et garder 50 k€).`;
    capFlow(S, 'Rachat d\'actions', -price);
    h.share -= x;
    S.agency.holders = S.agency.holders.filter((y) => y.share > 0.0005);
    scale(S, 1 / (1 - x)); // les parts rachetées sont annulées
  } else {
    if (S.boss.cash < price) return `Patrimoine personnel insuffisant (${money(price)}).`;
    S.boss.cash -= price;
    h.share -= x;
    S.agency.owner += x;
    S.agency.holders = S.agency.holders.filter((y) => y.share > 0.0005);
  }
  boardLog(S, `Rachat de ${pct(x, 1)} détenus par ${h.name} pour ${money(price)}.`);
  return `Parts de ${h.name} rachetées (${pct(x, 1)}) pour ${money(price)}. Vous détenez ${pct(S.agency.owner, 1)}.`;
}
// Le PDG vend une partie de ses propres parts (l'argent va dans sa poche, pas dans l'agence)
export function sellBossShares(S, part) {
  part = Math.min(part, S.agency.owner - 0.01);
  if (part <= 0) return 'Vous n\'avez plus de parts à vendre.';
  const price = Math.round(valuation(S) * part * 0.9 / 1000) * 1000;
  const name = pick(INVESTOR_TYPES.find((t) => t.id === 'fonds').names);
  S.agency.owner -= part;
  const h = S.agency.holders.find((x) => x.name === name);
  if (h) { h.share += part; h.invested += price; } else S.agency.holders.push({ id: nextId(S, 'h'), name, type: 'fonds', share: part, invested: price, seats: 1, since: S.week, recv: 0 });
  const net = Math.round(price * (1 - DIVIDEND_TAX * 0.6));
  S.boss.cash += net;
  boardLog(S, `Le PDG cède ${pct(part, 1)} à ${name}.`);
  return `Vous cédez ${pct(part, 1)} de l'agence à ${name} pour ${money(price)} (${money(net)} nets d'impôt sur la plus-value).${S.agency.owner < 0.5 ? ' ⚠️ Vous n\'êtes plus majoritaire : le conseil peut désormais vous écarter.' : ''}`;
}

// ---------- Dividendes ----------
export function payDividend(S, amount) {
  amount = Math.round(Number(amount) || 0);
  if (amount <= 0) return 'Montant invalide.';
  if (S.agency.cash - amount < 100000) return 'L\'agence doit garder au moins 100 k€ de trésorerie après versement.';
  capFlow(S, 'Dividendes versés', -amount);
  const mine = amount * S.agency.owner;
  const net = Math.round(mine * (1 - DIVIDEND_TAX));
  S.boss.cash += net;
  S.boss.dividends = (S.boss.dividends || 0) + net;
  let pleased = 0;
  for (const h of S.agency.holders) {
    h.recv = (h.recv || 0) + amount * h.share;
    const t = INVESTOR_TYPES.find((x) => x.id === h.type);
    if (t?.demand === 'dividendes') pleased += h.share * 40;
    else if (t?.demand === 'croissance') pleased -= h.share * 8;
  }
  S.board.conf = clamp(S.board.conf + 2 + pleased * amount / Math.max(1, valuation(S)) * 20, 0, 100);
  S.board.lastDiv = S.week;
  boardLog(S, `Dividende de ${money(amount)} voté.`);
  return `Dividende de ${money(amount)} versé. Votre part : ${money(mine)}, soit ${money(net)} nets après ${pct(DIVIDEND_TAX)} de prélèvement.`;
}

// ---------- Conseil d'administration ----------
export function boardLog(S, text) {
  S.board = S.board || { conf: 65, log: [] };
  S.board.log.unshift({ w: S.week, text });
  if (S.board.log.length > 30) S.board.log.length = 30;
}
// Réunion trimestrielle : les actionnaires jugent la performance
export function boardMeeting(S, news) {
  if (!S.agency.holders.length) return;
  const r = rev12(S);
  const prev = S.board.lastRev ?? r;
  const growth = prev > 0 ? (r - prev) / prev : 0;
  let d = clamp(growth * 40, -10, 12);
  if (S.agency.cash < 0) d -= 8;
  if (profit12(S) > 0) d += 3; else d -= 4;
  for (const h of S.agency.holders) {
    const t = INVESTOR_TYPES.find((x) => x.id === h.type);
    if (t?.demand === 'dividendes' && S.week - (S.board.lastDiv ?? -99) > 40) d -= 4 * h.share / 0.2;
    if (t?.demand === 'prestige' && (S.rankings?.pos || 99) > 15) d -= 3;
    if (t?.demand === 'croissance' && growth < 0.05) d -= 3 * h.share / 0.2;
    if (t?.demand === 'image' && S.boss.image < 20) d -= 1;
  }
  d *= 1 / sum(S.agency.holders, (h) => INVESTOR_TYPES.find((x) => x.id === h.type)?.patience || 1) * S.agency.holders.length;
  S.board.conf = clamp(S.board.conf + d, 0, 100);
  S.board.lastRev = r;
  const mood = S.board.conf >= 70 ? 'satisfait' : S.board.conf >= 45 ? 'attentif' : S.board.conf >= 25 ? 'inquiet' : 'très mécontent';
  boardLog(S, `Conseil trimestriel : chiffre d'affaires 12 mois ${money(r)} (${growth >= 0 ? '+' : ''}${Math.round(growth * 100)} %). Le conseil est ${mood} (confiance ${Math.round(S.board.conf)}/100).`);
  news(`🏛️ Conseil d'administration : les actionnaires sont ${mood} (confiance ${Math.round(S.board.conf)}/100).`, S.board.conf >= 45 ? 'info' : 'bad');
  if (!bossControls(S)) {
    if (S.board.conf < 20) {
      const votes = sum(S.agency.holders, (h) => h.share);
      S.gameOver = { reason: 'ousted', votes };
      news(`⚖️ Le conseil d'administration vote votre départ (${pct(votes)} des voix). Vous êtes écarté de la direction.`, 'bad');
    } else if (S.board.conf < 35) news('⚠️ Vous n\'êtes plus majoritaire et le conseil perd patience. Sous 20/100 de confiance, il vous remplacera.', 'bad');
  }
}

// ---------- Emprunts bancaires ----------
export function loanOffers(S) {
  const r = rev12(S);
  const cap = Math.max(100000, Math.round((r * 0.9 + buildingValue(S) * 0.6) / 10000) * 10000) - debt(S);
  if (cap < 20000) return [];
  const cfo = Object.values(S.staff).find((s) => s.post === 'cfo');
  const risk = (S.agency.cash < 0 ? 0.02 : 0) + (r < 300000 ? 0.015 : 0) + (S.loans.length ? 0.005 * S.loans.length : 0) - (cfo ? 0.004 + Math.min(1, (cfo.a.rig || 10) / 20) * 0.004 : 0);
  return [[2, 0.045], [3, 0.05], [5, 0.058]].map(([y, base]) => ({ years: y, rate: Math.round((base + risk) * 1000) / 1000, max: cap }));
}
export const annuity = (P, rate, months) => { const r = rate / 12; return Math.round(P * r / (1 - Math.pow(1 + r, -months))); };
export function takeLoan(S, amount, years) {
  const o = loanOffers(S).find((x) => x.years === years);
  amount = Math.round(Number(amount) || 0);
  if (!o) return 'La banque ne vous prête plus.';
  if (amount < 20000) return 'Minimum : 20 000 €.';
  if (amount > o.max) return `La banque accepte au maximum ${money(o.max)}.`;
  const months = years * 12;
  S.loans.push({ id: nextId(S, 'l'), amount, left: amount, rate: o.rate, months, pay: annuity(amount, o.rate, months), w: S.week });
  capFlow(S, 'Emprunt bancaire', amount);
  opOut(S, 'Frais bancaires', Math.round(amount * 0.01));
  return `🏦 Prêt de ${money(amount)} accordé sur ${years} ans à ${pct(o.rate, 1)} : ${money(annuity(amount, o.rate, months))}/mois.`;
}
export function repayLoan(S, lid) {
  const l = S.loans.find((x) => x.id === lid);
  if (!l) return '';
  const pen = Math.round(l.left * 0.01);
  if (S.agency.cash < l.left + pen) return `Il faut ${money(l.left + pen)} (capital + 1 % de pénalité).`;
  capFlow(S, 'Remboursement d\'emprunt', -l.left);
  opOut(S, 'Frais bancaires', pen);
  S.loans = S.loans.filter((x) => x !== l);
  return `Prêt soldé par anticipation (${money(l.left)} + ${money(pen)} de pénalité).`;
}

// ---------- Bureaux régionaux ----------
export const BRANCH_SETUP = 80000;
export const branchRent = (c) => Math.round(OFFICES[0].rent * c.rent * 1.3);
export const BRANCH_CAP = 4;
export function openBranch(S, cityId) {
  const c = CITIES.find((x) => x.id === cityId);
  if (!c || cityId === S.agency.city || S.agency.branches.some((b) => b.city === cityId)) return 'Bureau déjà ouvert dans cette ville.';
  const cost = BRANCH_SETUP + branchRent(c) * 3;
  if (S.agency.cash < cost) return `Trésorerie insuffisante (${money(cost)}).`;
  if (!bossControls(S) && S.board.conf < 40) return 'Le conseil d\'administration bloque cette dépense.';
  opOut(S, 'Ouverture de bureau régional', cost);
  S.agency.branches.push({ city: cityId, w: S.week });
  return `📍 Bureau ouvert à ${c.name} (${money(cost)}). +${BRANCH_CAP} places pour le staff, détection et réputation renforcées sur ce marché.`;
}
export function closeBranch(S, cityId) {
  const c = CITIES.find((x) => x.id === cityId);
  S.agency.branches = S.agency.branches.filter((b) => b.city !== cityId);
  return `Bureau de ${c?.name} fermé.`;
}
export const staffCapacity = (S) => officeOf(S).cap + (S.agency.branches?.length || 0) * BRANCH_CAP;
// Marchés couverts : la ville du siège et celles des bureaux régionaux
export function allMarkets(S) {
  const out = new Set(cityOf(S).markets);
  for (const b of S.agency.branches || []) for (const m of CITIES.find((c) => c.id === b.city)?.markets || []) out.add(m);
  return [...out];
}

// ---------- Achat des locaux ----------
export const buildingPrice = (S, lvl = S.agency.office) => Math.round(OFFICES[lvl - 1].rent * cityOf(S).rent * 12 * OFFICE_PRICE_YEARS * (S.reIdx || 1) / 1000) * 1000;
export function buyBuilding(S, mode = 'cash') {
  if (S.agency.owned) return 'Vous êtes déjà propriétaire.';
  const price = buildingPrice(S);
  const fees = Math.round(price * 0.07);
  if (mode === 'loan') {
    const down = Math.round(price * 0.2) + fees;
    if (S.agency.cash < down + 50000) return `Il faut un apport de ${money(down)} (20 % + frais de notaire).`;
    const months = 15 * 12; const rate = 0.042;
    S.loans.push({ id: nextId(S, 'l'), amount: price - Math.round(price * 0.2), left: price - Math.round(price * 0.2), rate, months, pay: annuity(price - Math.round(price * 0.2), rate, months), w: S.week, mortgage: true });
    capFlow(S, 'Achat des locaux', -Math.round(price * 0.2));
  } else {
    if (S.agency.cash < price + fees + 50000) return `Trésorerie insuffisante : ${money(price + fees)} (prix + frais).`;
    capFlow(S, 'Achat des locaux', -price);
  }
  opOut(S, 'Frais de notaire', fees);
  S.agency.owned = { lvl: S.agency.office, value: price, cost: price, w: S.week };
  return `🏢 Vous êtes propriétaire de vos locaux (${money(price)}${mode === 'loan' ? ', prêt immobilier sur 15 ans' : ''}). Plus de loyer, seulement l'entretien.`;
}
export function sellBuilding(S) {
  const o = S.agency.owned;
  if (!o) return '';
  const price = Math.round(o.value * 0.95);
  capFlow(S, 'Vente des locaux', price);
  // Le prêt immobilier est soldé avec la vente
  for (const l of S.loans.filter((x) => x.mortgage)) { capFlow(S, 'Remboursement d\'emprunt', -l.left); }
  S.loans = S.loans.filter((x) => !x.mortgage);
  S.agency.owned = null;
  return `Locaux vendus ${money(price)} (${price >= o.cost ? 'plus-value' : 'moins-value'} de ${money(Math.abs(price - o.cost))}). Vous redevenez locataire.`;
}

// ---------- Mensuel ----------
// add(side, cat, v) : impute au mois écoulé (charges d'exploitation)
export function monthlyBusiness(S, add, news, mk) {
  const L = S.ledger[mk];
  L.cap = L.cap || {};
  const cap = (cat, v) => { L.cap[cat] = (L.cap[cat] || 0) + v; S.agency.cash += v; };
  // Marché immobilier
  S.reIdx = Math.round((S.reIdx || 1) * Math.exp(0.025 / 12 + 0.03 * (Math.random() * 2 - 1) / 3.5) * 10000) / 10000;
  if (S.agency.owned) {
    S.agency.owned.value = buildingPrice(S, S.agency.owned.lvl);
    add('out', 'Entretien des locaux', Math.round(S.agency.owned.value * 0.009 / 12));
  }
  for (const b of S.agency.branches || []) add('out', 'Loyers des bureaux régionaux', branchRent(CITIES.find((c) => c.id === b.city)));
  // Emprunts : intérêts (charge) et capital (hors exploitation)
  for (const l of (S.loans || []).slice()) {
    const int = Math.round(l.left * l.rate / 12);
    const princ = Math.min(l.left, l.pay - int);
    add('out', 'Intérêts d\'emprunt', int);
    cap('Remboursement d\'emprunt', -princ);
    l.left -= princ;
    if (l.left <= 0) { S.loans = S.loans.filter((x) => x !== l); news(`🏦 Votre prêt de ${money(l.amount)} est entièrement remboursé.`, 'good'); }
  }
  if ((mk + 1) % 3 === 0) boardMeeting(S, news);
}
export { SPORTS };
