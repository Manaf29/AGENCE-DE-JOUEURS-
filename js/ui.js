// Interface mobile : rendu des écrans, navigation par onglets, actions.
import { POSTS, DECISIONS, DIV_GOALS, VISIONS, MKT_FOCUS, COURSES, CITIES, SPORTS, DIFFICULTIES, OFFICES, ROLES, ATTRS, POS_LABEL, NAT_FLAG, NAT_LABEL, GOALS, PERSONALITIES, COMMISSION_RULES, PURCHASES, VACATIONS, CURRENCIES, LEAGUES, INVESTMENTS, SPORT_IDS, INVESTOR_TYPES, DIVIDEND_TAX } from './data.js';
import { money, pct, esc, fmtDate, seasonLabel, weekOfYear, monthKey, fmtMonthShort, fmtMonthKey, sum, clamp, setCurrency } from './util.js';
import { newGame, leagueById, staffSkill, expectedSalary, expectedEarnings, fightPurse, agentShareRange, isTopAgent } from './world.js';
import * as B from './business.js';
import * as IND from './individual.js';
import * as E from './engine.js';
import * as ORG from './org.js';
import * as AN from './analyst.js';
import { PHOTOS } from './photos.js';
import { VERSION } from './version.js';
import * as SE from './season.js';

let S = null;
let slot = 1;
let nav = { tab: 'dash', stack: [] };
let setup = null;
const F = { cls: null, box: null, calSport: null, wSport: null, cSport: 'all', cSort: 'ab', sSport: null, sLeague: '', sAge: 40, sFree: false, sQ: '', sSort: 'val', rank: 'rev', hire: 'all' };
const app = () => document.getElementById('app');
export const ACCENTS = {
  emeraude: { name: 'Émeraude', d: ['#10b981', '#34d399'], l: '#047857' },
  bleu: { name: 'Bleu roi', d: ['#3b82f6', '#60a5fa'], l: '#1d4ed8' },
  rouge: { name: 'Rouge', d: ['#ef4444', '#f87171'], l: '#b91c1c' },
  violet: { name: 'Violet', d: ['#8b5cf6', '#a78bfa'], l: '#6d28d9' },
  orange: { name: 'Orange', d: ['#f97316', '#fb923c'], l: '#c2410c' },
  cyan: { name: 'Cyan', d: ['#06b6d4', '#22d3ee'], l: '#0e7490' },
  blanc: { name: 'Blanc / argent', d: ['#e5e7eb', '#f9fafb'], l: '#374151' },
};
function applyAccent(key) {
  const a = ACCENTS[key] || ACCENTS.emeraude;
  const r = document.documentElement.style;
  const light = document.documentElement.classList.contains('light');
  r.setProperty('--gold', light ? a.l : a.d[0]);
  r.setProperty('--gold2', light ? a.l : a.d[1]);
  r.setProperty('--on-acc', light ? '#ffffff' : '#06110c');
}

// ---------- Sauvegarde ----------
const KEY = (n) => `bigboss_save_${n}`;
const META = (n) => `bigboss_meta_${n}`;
// Sauvegardes compressées (gzip + base64) : l'historique des joueurs grossit chaque saison.
async function pack(str) {
  if (typeof CompressionStream === 'undefined') return str;
  const cs = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = new Uint8Array(await new Response(cs).arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return 'gz:' + btoa(bin);
}
async function unpack(raw) {
  if (!raw.startsWith('gz:')) return raw;
  const bin = atob(raw.slice(3));
  const buf = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(ds).text();
}
let saveSeq = 0;
const serialize = (s) => JSON.stringify(s, (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 100) / 100 : k === 'weekLog' ? undefined : v));
function save() {
  if (!S) return;
  const seq = ++saveSeq; const n = slot;
  const json = serialize(S);
  const meta = JSON.stringify({ name: S.agency.name, icon: S.agency.icon, color: S.agency.color, week: S.week, cash: S.agency.cash });
  pack(json).then((data) => {
    if (seq !== saveSeq) return; // une sauvegarde plus récente est en route
    try { store.set(KEY(n), data); store.set(META(n), meta); store.set('bigboss_last', String(n)); }
    catch (e) { toast('⚠️ Sauvegarde impossible : stockage du navigateur plein. Supprimez une ancienne partie.'); }
  }).catch(() => { try { store.set(KEY(n), json); store.set(META(n), meta); } catch { toast('⚠️ Sauvegarde impossible : stockage du navigateur plein.'); } });
}
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { localStorage.setItem(k, v); },
  del(k) { try { localStorage.removeItem(k); } catch { /* stockage indisponible */ } },
};
async function loadSlot(n) {
  const raw = store.get(KEY(n));
  if (!raw) return null;
  try { return JSON.parse(await unpack(raw)); } catch { return null; }
}
function slotMeta(n) {
  const raw = store.get(KEY(n));
  if (!raw) return null;
  try { const m = store.get(META(n)); if (m) return JSON.parse(m); } catch { /* méta illisible */ }
  if (raw.startsWith('{')) { try { const s = JSON.parse(raw); return { name: s.agency.name, icon: s.agency.icon, color: s.agency.color, week: s.week, cash: s.agency.cash }; } catch { return null; } }
  return { name: 'Partie sauvegardée', icon: '💾', color: '#334', week: 0, cash: 0 };
}

// ---------- Helpers de rendu ----------
const photo = (k) => (PHOTOS[k] ? `img/${k}.jpg` : null);
const thumb = (k, fallback) => (photo(k) ? `<img class="thumb" src="${photo(k)}" alt="" loading="lazy">` : `<div class="av">${fallback}</div>`);
const banner = (k, inner, h = 170) => (photo(k) ? `<div class="banner" style="height:${h}px;background-image:linear-gradient(180deg,rgba(8,14,26,.15),rgba(8,14,26,.88)),url(${photo(k)})">${inner}</div>` : `<div class="banner plain" style="height:${h}px">${inner}</div>`);
const flag = (n) => NAT_FLAG[n] || '🏳️';
const lvlCls = (v) => (v >= 80 ? 'a' : v >= 68 ? 'b' : v >= 55 ? 'c' : '');
const lvl = (v, label) => `<span class="lvl ${lvlCls(v)}">${label ?? v}</span>`;
const bar = (v, cls = '') => `<div class="bar ${cls}"><i style="width:${clamp(v, 0, 100)}%"></i></div>`;
const btn = (label, act, a = '', cls = '', dis = false) => `<button class="btn ${cls}" data-act="${act}" data-a="${esc(a)}" ${dis ? 'disabled' : ''}>${label}</button>`;
const sec = (t, link = '', act = '', a = '') => `<div class="sec"><h2>${t}</h2>${link ? `<button class="link" data-act="${act}" data-a="${a}">${link}</button>` : ''}</div>`;
const back = () => `<button class="back" data-act="back">‹ Retour</button>`;
const satCls = (v) => (v >= 60 ? 'g' : v < 40 ? 'r' : '');
const ord = (n) => `${n}${n === 1 ? 'er' : 'e'}`;
function knownLabel(p) {
  if (p.ag === 'P') return { ab: p.ab, txt: String(p.ab), pot: `${S.known[p.id]?.plo ?? p.pot}–${S.known[p.id]?.phi ?? p.pot}` };
  const k = S.known[p.id];
  if (!k) return { ab: 0, txt: '?', pot: '?' };
  return { ab: Math.round((k.lo + k.hi) / 2), txt: k.lo === k.hi ? String(k.lo) : `${k.lo}-${k.hi}`, pot: `${k.plo}–${k.phi}` };
}
const rk = (p) => `${p.rank}${p.rank === 1 ? (p.fem ? 're' : 'er') : 'e'}`;
// Où joue le sportif : club, université, circuit, organisation
function whereLabel(p) {
  const c = E.clubOf(S, p);
  if (c) return esc(c.name);
  if (p.college) return 'Université';
  if (p.ind) return SPORTS[p.sp].combat ? `${esc(p.org || '')} · ${IND.recText(p)}${p.belts?.length ? ` · 🏆 ${p.belts.join('/')}` : ''}` : (p.rank ? `${rk(p)} mondial${p.fem ? 'e' : ''}` : 'Non classé');
  return p.sp === 'auto' ? 'Sans volant' : 'Sans club';
}
const hasHome = (p) => !!(p.club || p.ind || p.college);
const sportChips = (key, cur, list = SPORT_IDS) => `<div class="chips">${list.map((d) => `<button class="chip ${cur === d ? 'on' : ''}" data-act="f" data-a="${key}:${d}">${SPORTS[d].icon} ${SPORTS[d].name}</button>`).join('')}</div>`;
const seasonTxt = (h) => (h.y || h.cy ? String(h.s) : `${h.s}-${String(h.s + 1).slice(2)}`);
function playerItem(p, right = null) {
  const k = knownLabel(p);
  return `<div class="item" data-act="push" data-a="player:${p.id}">
    <div class="av">${SPORTS[p.sp].icon}<span class="fl">${flag(p.nat)}</span></div>
    <div class="t"><b>${esc(p.n)}${p.inj ? ' 🚑' : ''}${p.wantsMove ? ' 🔁' : ''}</b><small>${POS_LABEL[p.pos] || p.pos} · ${p.age} ans · ${whereLabel(p)}</small></div>
    <div class="r">${right ?? `${lvl(k.ab, k.txt)}<small>${money(p.val)}</small>`}</div></div>`;
}
function weekLabel(w) { return `S${weekOfYear(w) + 1}`; }

let toastT;
export function toast(msg) {
  if (!msg) return;
  document.querySelector('.toast')?.remove();
  const d = document.createElement('div');
  d.className = 'toast'; d.textContent = msg;
  d.addEventListener('click', () => d.remove());
  document.body.appendChild(d);
  clearTimeout(toastT); toastT = setTimeout(() => d.remove(), Math.min(9000, 3500 + msg.length * 35));
}
function sheet(html) {
  closeSheet();
  const d = document.createElement('div');
  d.className = 'sheet-bg';
  d.innerHTML = `<div class="sheet"><div class="grab"></div>${html}</div>`;
  d.addEventListener('click', (e) => { if (e.target === d) closeSheet(); });
  document.body.appendChild(d);
}
function closeSheet() { document.querySelector('.sheet-bg')?.remove(); }
function confirmSheet(title, text, act, a, label = 'Confirmer', cls = 'primary') {
  sheet(`<h2>${title}</h2><p class="muted">${text}</p><div class="btns">${btn('Annuler', 'closeSheet', '', 'ghost')}${btn(label, act, a, cls)}</div>`);
}

// ---------- Rendu principal ----------
// Rangées de filtres (chips) : garder leur position horizontale d'un rendu à l'autre
// et toujours montrer le filtre sélectionné, même s'il est au bout de la rangée.
const chipKey = (row, i) => { const b = row.querySelector('[data-a]'); const a = b?.dataset.a || ''; return `${b?.dataset.act || ''}:${a.includes(':') ? a.split(':')[0] : a.split('|')[0]}:${i}`; };
function saveChips() {
  const m = {};
  document.querySelectorAll('.chips').forEach((row, i) => { m[chipKey(row, i)] = row.scrollLeft; });
  return m;
}
let lastChip = null; // filtre sur lequel on vient de cliquer (action + argument)
function showChip(row, chip) {
  const l = chip.offsetLeft - row.offsetLeft; const r = l + chip.offsetWidth;
  if (l < row.scrollLeft + 8) row.scrollLeft = Math.max(0, l - 24);
  else if (r > row.scrollLeft + row.clientWidth - 8) row.scrollLeft = r - row.clientWidth + 24;
}
function restoreChips(m) {
  const clicked = lastChip; lastChip = null;
  document.querySelectorAll('.chips').forEach((row, i) => {
    const k = chipKey(row, i);
    const known = m[k] != null;
    if (known) row.scrollLeft = m[k];
    // Le filtre cliqué reste visible ; à l'ouverture d'une page, on montre le filtre actif
    const chip = (clicked && [...row.querySelectorAll('[data-act]')].find((b) => `${b.dataset.act}|${b.dataset.a}` === clicked || (b.classList.contains('on') && `${b.dataset.act}|${(b.dataset.a || '').split(':')[0]}` === clicked.split(':')[0])))
      || (!known ? row.querySelector('.chip.on') : null);
    if (chip) showChip(row, chip);
  });
}
export function render() {
  const chips = saveChips();
  renderInner();
  restoreChips(chips);
}
function renderInner() {
  if (S) setCurrency(S.settings.currency);
  document.documentElement.classList.toggle('light', S?.settings.theme === 'light');
  applyAccent(S?.settings.accent);
  if (!S) { app().innerHTML = setup ? viewSetup() : viewTitle(); return; }
  if (S.gameOver) { app().innerHTML = viewGameOver(); return; }
  const top = nav.stack[nav.stack.length - 1];
  const body = top ? VIEWS[top.v](top.a) : VIEWS[nav.tab]();
  const nAppr = S.approvals.length + E.unreadCount(S);
  const tabs = [['dash', '📊', 'Tableau'], ['appr', '✉️', 'Messages'], ['clients', '🧑‍🤝‍🧑', 'Clients'], ['monde', '🌍', 'Monde'], ['ent', '🏢', 'Agence'], ['perso', '🕶️', 'Perso']];
  const city = E.city(S);
  app().innerHTML = `
    <header class="top">
      <div class="logo" style="background:${S.agency.color}">${S.agency.icon}</div>
      <div class="ttl"><b>${esc(S.agency.name)}</b><small>${fmtDate(S.week)} · ${esc(city.name)}</small></div>
      <div class="cash ${S.agency.cash < 0 ? 'neg' : ''}">${money(S.agency.cash)}<small>trésorerie</small></div>
    </header>
    <main class="main">${body}</main>
    <button class="fab" data-act="continue">Continuer ▶ <small>semaine ${weekOfYear(S.week) + 2}${S.boss.vacation ? ' · 🌴 en vacances' : ''}</small></button>
    <nav class="tabs"><div class="in">${tabs.map(([id, ic, l]) => `<button class="${nav.tab === id && !nav.stack.length ? 'on' : nav.tab === id ? 'on' : ''}" data-act="tab" data-a="${id}"><span class="ic">${ic}</span>${l}${id === 'appr' && nAppr ? `<span class="badge">${nAppr}</span>` : ''}</button>`).join('')}</div></nav>`;
}

// ---------- Écran titre & création ----------
function viewTitle() {
  const metas = [1, 2, 3].map((n) => ({ n, m: slotMeta(n) }));
  return `<div class="title" ${photo('hero') ? `style="background-image:linear-gradient(180deg,rgba(8,14,26,.55),rgba(8,14,26,.97) 62%),url(${photo('hero')});background-size:cover;background-position:center top"` : ''}>
    <div class="tag">JEU DE GESTION D'AGENCE SPORTIVE</div>
    <div class="rule"></div>
    <h1>Mandat<br><span style="color:var(--gold2)">Sports Agency Empire</span></h1>
    <p>Vous n'êtes pas agent. Vous êtes le big boss.</p>
    ${metas.filter((x) => x.m).map(({ n, m }) => `
      <div class="card tap row" data-act="load" data-a="${n}">
        <div class="logo" style="width:42px;height:42px;border-radius:10px;display:grid;place-items:center;font-size:22px;background:${m.color}">${m.icon}</div>
        <div class="grow"><b>${esc(m.name)}</b><div class="small muted">Emplacement ${n} · ${fmtDate(m.week)} · ${money(m.cash)}</div></div>
        <span class="muted">›</span>
      </div>`).join('')}
    <div class="btns" style="flex-direction:column">
      ${btn('➕ Nouvelle agence', 'newGame', '', 'primary block')}
    </div>
    <p class="small muted" style="margin-top:22px">Football, basket, NFL, MLB, F1, tennis, boxe et MMA · Premier League, NBA, Super Bowl, Grands Chelems, ceintures mondiales… · 60 agences rivales · Hors ligne, sauvegarde automatique.</p>
  </div>`;
}

const ICONS = ['🦁', '🦅', '👑', '⭐', '🐆', '🔱', '⚡', '💎', '🛡️', '🏆', '🌍', '🔥', '🐺', '🦈', '🌟', '🎯'];
const COLORS = ['#10b981', '#1f6feb', '#c0392b', '#8e44ad', '#16a085', '#e67e22', '#2c3e50', '#e84393', '#0a0a0a', '#7f1d1d'];

function viewSetup() {
  const st = setup.step;
  const steps = ['Identité', 'Siège', 'Division', 'Capital', 'Lancement'];
  const head = `<div style="padding:16px 14px 0"><div class="small muted">Étape ${st + 1}/5 · ${steps[st]}</div>${bar((st + 1) * 20)}</div>`;
  let body = '';
  if (st === 0) {
    body = `<h2 style="margin:6px 0 4px">Votre agence</h2>
      <label class="f">Nom de l'agence</label><input type="text" data-in="sName" value="${esc(setup.name)}" maxlength="32" placeholder="Ex : Lion d'Or Sports">
      <label class="f">Slogan</label><input type="text" data-in="sSlogan" value="${esc(setup.slogan)}" maxlength="60" placeholder="Ex : Des carrières, pas des contrats">
      <label class="f">Votre nom (le big boss)</label><input type="text" data-in="sBoss" value="${esc(setup.boss)}" maxlength="30">
      <label class="f">Logo</label><div class="icons">${ICONS.map((i) => `<button class="${setup.icon === i ? 'on' : ''}" data-act="sIcon" data-a="${i}">${i}</button>`).join('')}</div>
      <label class="f">Couleur</label><div class="colors">${COLORS.map((c) => `<button class="${setup.color === c ? 'on' : ''}" style="background:${c}" data-act="sColor" data-a="${c}"></button>`).join('')}</div>`;
  } else if (st === 1) {
    body = `<h2 style="margin:6px 0 10px">Ville du siège social</h2><div class="opts">${CITIES.map((c) => `
      <button class="opt ${setup.city === c.id ? 'on' : ''} ${photo('city_' + c.id) ? 'has-img' : ''}" data-act="sCity" data-a="${c.id}">
        ${photo('city_' + c.id) ? `<img src="${photo('city_' + c.id)}" alt="" loading="lazy">` : ''}<b>${c.name} <span class="muted small">· ${c.country}</span></b>
        <small>${c.blurb}<br>Loyers ×${c.rent} · Salaires ×${c.salary} · Impôt ${pct(c.tax)} · Marchés : ${c.markets.map((m) => leagueById[m].name).join(', ')}</small>
      </button>`).join('')}</div>`;
  } else if (st === 2) {
    body = `<h2 style="margin:6px 0 10px">Première division</h2><p class="muted small">Un seul sport au départ. Vous pourrez ouvrir les autres divisions en cours de partie (Agence › Divisions).</p><div class="opts">${Object.values(SPORTS).map((s) => `
      <button class="opt ${setup.sport === s.id ? 'on' : ''} ${photo(s.id) ? 'has-img' : ''}" data-act="sSport" data-a="${s.id}">
        ${photo(s.id) ? `<img src="${photo(s.id)}" alt="" loading="lazy">` : ''}<b>${s.icon} ${s.name}</b><small>${s.desc}</small>
      </button>`).join('')}</div>`;
  } else if (st === 3) {
    body = `<h2 style="margin:6px 0 10px">Capital de départ</h2><div class="opts">${Object.entries(DIFFICULTIES).map(([k, d]) => `
      <button class="opt ${setup.difficulty === k ? 'on' : ''}" data-act="sDiff" data-a="${k}"><b>${d.name} <span class="pill">${d.label}</span></b><small>${d.desc}</small></button>`).join('')}</div>
      <label class="f">Monnaie d'affichage</label><select data-in="sCur">${Object.entries(CURRENCIES).map(([k, c]) => `<option value="${k}" ${setup.currency === k ? 'selected' : ''}>${c.name} (${c.symbol})</option>`).join('')}</select>`;
  } else {
    const c = CITIES.find((x) => x.id === setup.city);
    const d = DIFFICULTIES[setup.difficulty];
    body = `<div class="hero"><div class="logo" style="width:72px;height:72px;margin:10px auto;border-radius:18px;display:grid;place-items:center;font-size:40px;background:${setup.color}">${setup.icon}</div>
      <h1>${esc(setup.name || 'Mon agence')}</h1><div class="muted">${esc(setup.slogan)}</div></div>
      <div class="card"><div class="grid2">
        <div class="kv"><small>Siège</small><b>${c.name}</b></div><div class="kv"><small>Division</small><b>${SPORTS[setup.sport].icon} ${SPORTS[setup.sport].name}</b></div>
        <div class="kv"><small>Capital</small><b>${money(d.cash)}</b></div><div class="kv"><small>Locaux</small><b>Petit bureau (6 places)</b></div>
        <div class="kv"><small>Équipe</small><b>${Object.entries(d.staff).map(([r, n]) => `${n} ${ROLES[r].name.toLowerCase()}${n > 1 ? 's' : ''}`).join(', ')}</b></div>
        <div class="kv"><small>Premiers clients</small><b>${d.clients} sportifs modestes</b></div>
      </div></div>
      <div class="tip">Vous démarrez le <b>lundi 6 juillet 2026</b>. Chaque semaine : lisez le tableau de bord, traitez les approbations, utilisez vos points d'action, puis appuyez sur <b>Continuer</b>.</div>`;
  }
  return `${head}<div style="padding:12px 14px 120px">${body}</div>
    <div style="position:fixed;bottom:0;left:0;right:0;background:var(--bg2);border-top:1px solid var(--line);padding:12px 14px calc(12px + var(--safe-b))"><div style="max-width:532px;margin:0 auto" class="row">
      ${btn(st ? '‹ Retour' : 'Annuler', 'sPrev', '', 'ghost')}<div class="grow"></div>${st < 4 ? btn('Suivant ›', 'sNext', '', 'primary') : btn('🚀 Lancer l\'agence', 'sGo', '', 'primary')}
    </div></div>`;
}

function viewGameOver() {
  const g = S.gameOver;
  const sold = g.reason === 'sold';
  const ousted = g.reason === 'ousted';
  return `<div class="title"><div class="tag">FIN DE PARTIE</div><div class="rule"></div>
    <h1>${sold ? 'Agence vendue' : ousted ? 'Écarté par le conseil' : 'Faillite'}</h1>
    <p>${sold ? `Vous avez vendu ${esc(S.agency.name)} pour ${money(g.amount)}. Votre part : ${money(g.amount * S.agency.owner)}.` : ousted ? `Minoritaire, vous avez perdu la confiance des actionnaires : le conseil d'administration vous remplace à la tête de ${esc(S.agency.name)}. Vos ${pct(S.agency.owner)} de parts valent environ ${money(B.valuation(S) * S.agency.owner)}.` : `La banque a fermé ${esc(S.agency.name)} après des mois de trésorerie négative.`}</p>
    <div class="card"><div class="grid2">
      <div class="kv"><small>Durée</small><b>${Math.floor(S.week / 52)} an(s) ${S.week % 52} sem.</b></div>
      <div class="kv"><small>Signatures</small><b>${S.stats.signed}</b></div>
      <div class="kv"><small>Transferts</small><b>${S.stats.transfers}</b></div>
      <div class="kv"><small>Meilleur classement</small><b>${S.rankings ? ord(S.rankings.pos) : '—'}</b></div>
    </div></div>
    ${btn('Retour au menu', 'quit', '', 'primary block')}</div>`;
}

// ---------- Onglets ----------
const VIEWS = {
  dash() {
    const L = S.ledger[monthKey(S.week)] || { in: {}, out: {} };
    const inc = sum(Object.values(L.in));
    const R = E.computeRankings(S);
    const pos = R.rev.findIndex((r) => r.me) + 1;
    const cl = E.clients(S);
    const urgent = S.approvals.filter((a) => a.urgent).length;
    let html = '';
    if (S.week < 3 && S.tutorial) html += `<div class="tip"><b>Bienvenue, big boss.</b> Vos recruteurs vont envoyer des rapports dans <b>Approbations</b>. Validez ceux qui vous plaisent : un agent part démarcher le joueur. Les commissions tombent chaque mois. Gardez un œil sur la trésorerie !<br><button class="link" data-act="hideTip">Compris</button></div>`;
    if (S.agency.cash < 0) html += `<div class="tip" style="border-color:var(--bad);background:rgba(239,93,93,.1)"><b style="color:var(--bad)">Trésorerie négative.</b> Sous -150 k€ pendant 12 semaines, la banque ferme l'agence${S.debtWeeks ? ` (semaine ${S.debtWeeks}/12)` : ''}. Réduisez le staff ou les locaux, baissez votre salaire, ou placez des clients sur le marché.</div>`;
    html += banner('office' + S.agency.office, `<div class="bn-t"><b>${esc(S.agency.name)}</b><span>${E.office(S).name} · ${esc(E.city(S).name)}</span></div>`, 150);
    html += `<div class="kpis">
      <div class="kpi"><small>Trésorerie</small><b class="${S.agency.cash < 0 ? 'neg' : ''}">${money(S.agency.cash)}</b><span class="muted">${E.office(S).name}</span></div>
      <div class="kpi"><small>Encaissé ce mois</small><b>${money(inc)}</b><span class="muted">12 mois : ${money(E.last12Revenue(S))}</span></div>
      <div class="kpi"><small>Clients sous mandat</small><b>${cl.length}</b><span class="muted">${S.agency.divisions.map((d) => `${SPORTS[d].icon} ${E.clients(S, d).length}`).join(' · ')}</span></div>
      <div class="kpi"><small>Classement (provisoire)</small><b>${ord(pos)}</b><span class="muted">sur ${R.rev.length} agences</span></div>
    </div>`;
    html += `<div class="card"><div class="row"><div class="grow"><b>Agenda du big boss</b><div class="small muted">Énergie ${Math.round(S.boss.energy)} %</div></div>
      <div class="ap">${Array.from({ length: 6 }, (_, i) => `<i class="${i < S.boss.ap ? '' : 'off'}"></i>`).join('')}</div></div>
      <div style="margin:8px 0">${bar(S.boss.energy, S.boss.energy < 25 ? 'r' : 'g')}</div>
      <div class="small muted">${S.boss.vacation ? `🌴 En vacances encore ${S.boss.vacation} semaine(s).` : `${S.boss.ap} point(s) d'action : rencontrer des clients, accompagner un démarchage, déjeuner avec un club, faire passer des entretiens.`}</div>
      <div class="btns">${btn('👥 Réunion d\'équipe (2 PA)', 'teamMeeting', '', '', S.boss.ap < 2)}${btn('❓ Comment ça marche', 'push', 'aide', 'ghost')}</div></div>`;
    const evs = S.agency.divisions.flatMap((d) => SE.currentEvents(S, d).filter((e) => ['mercato', 'intl', 'final', 'cup', 'draft', 'break'].includes(e.type)).map((e) => ({ e, d })));
    const nx = S.agency.divisions.flatMap((d) => SE.nextEvents(S, d, 1).map((e) => ({ e, d })));
    html += `<div class="card tap" data-act="push" data-a="calendar:${S.agency.divisions[0]}"><div class="row"><span style="font-size:24px">📅</span><div class="grow"><b>${evs.length ? evs.map(({ e }) => `${e.ic} ${e.name}`).join(' · ') : 'Pas d\'événement majeur cette semaine'}</b><div class="small muted">${evs.filter(({ e }) => e.type === 'mercato').map(({ e }) => `Fermeture le ${SE.dayLabel(SE.eventDates(S, e).to, 1)}. `).join('')}${nx.length ? `À venir : ${nx.map(({ e }) => `${e.name} (${SE.dayLabel(SE.eventDates(S, e).from)})`).join(' · ')}` : ''}</div></div><span class="muted">›</span></div></div>`;
    const unread = E.unreadCount(S);
    if (unread) html += `<div class="card tap" data-act="goAppr" data-a="msg"><div class="row"><span style="font-size:24px">✉️</span><div class="grow"><b>${unread} message(s) non lu(s)</b><div class="small muted">${esc((S.inbox.find((m) => !m.read) || {}).text || '').slice(0, 90)}…</div></div><span class="muted">›</span></div></div>`;
    if (S.approvals.length) html += `<div class="card tap appr ${urgent ? 'urgent' : ''}" data-act="goAppr" data-a="todo"><div class="row"><span style="font-size:24px">📥</span><div class="grow"><b>${S.approvals.length} dossier(s) en attente</b><div class="small muted">${urgent ? `${urgent} urgent(s) · ` : ''}${S.approvals.slice(0, 3).map((a) => esc(a.title)).join(' · ')}</div></div><span class="muted">›</span></div></div>`;
    // Démarchages
    if (S.pitches.length) {
      html += sec(`Démarchages en cours (${S.pitches.length})`);
      html += `<div class="list">${S.pitches.map((x) => {
        const p = S.players[x.pid]; const ag = S.staff[x.agent]; if (!p) return '';
        return `<div class="item" data-act="push" data-a="player:${p.id}"><div class="av">${SPORTS[p.sp].icon}<span class="fl">${flag(p.nat)}</span></div>
          <div class="t"><b>${esc(p.n)}</b><small>${esc(ag?.n || '?')} · réponse dans ${x.weeks} sem.${x.boss ? ' · 🕶️ avec vous' : ''}</small></div>
          <div class="r"><b>${Math.round(E.pitchChance(S, x) * 100)} %</b><small>chance</small></div></div>`;
      }).join('')}</div>`;
    }
    // Clients en vue
    const recent = cl.filter((p) => p.lastRating).sort((a, b) => b.lastRating - a.lastRating).slice(0, 5);
    if (recent.length) {
      html += sec('Résultats de la semaine', 'Tous les clients', 'tab', 'clients');
      html += `<div class="list">${recent.map((p) => playerItem(p, `<b>${p.lastRating.toFixed(1)}</b><small>note</small>`)).join('')}</div>`;
    }
    html += sec('Fil d\'actualité', 'Tout voir', 'push', 'news');
    html += newsList(S.news.slice(0, 10));
    return html;
  },

  appr() {
    const unread = E.unreadCount(S);
    if (!F.box) F.box = S.approvals.length ? 'todo' : 'msg';
    let html = `<div class="chips"><button class="chip ${F.box === 'todo' ? 'on' : ''}" data-act="f" data-a="box:todo">📥 À décider${S.approvals.length ? ` (${S.approvals.length})` : ''}</button><button class="chip ${F.box === 'msg' ? 'on' : ''}" data-act="f" data-a="box:msg">✉️ Messagerie${unread ? ` (${unread} non lu${unread > 1 ? 's' : ''})` : ''}</button></div>`;
    if (F.box === 'msg') {
      const box = S.inbox || [];
      if (!box.length) return html + `<div class="empty"><div class="e">📭</div>Aucun message.<br><span class="small">Signatures, transferts, contrats, convocations et résultats des missions de vos agents arrivent ici.</span></div>`;
      html += unread ? `<div class="btns" style="margin:0 0 8px">${btn('✔︎ Tout marquer comme lu', 'readAll', '', 'ghost')}</div>` : '';
      return html + `<div class="list">${box.map((m) => `<div class="news ${m.type} ${m.read ? '' : 'unread'}" data-act="openMsg" data-a="${m.id}" style="cursor:pointer"><span class="w">${m.read ? '' : '<i class="dot"></i>'}${weekLabel(m.w)}</span><span class="tx">${esc(m.text)}${m.det?.length ? '<br><small class="muted">💶 Détail des commissions ›</small>' : m.ref && S.players[m.ref] ? '<br><small class="muted">Voir la fiche ›</small>' : ''}</span></div>`).join('')}</div>`;
    }
    if (!S.approvals.length) return html + `<div class="empty"><div class="e">📭</div>Aucun dossier en attente.<br><span class="small">Appuyez sur Continuer pour avancer d'une semaine.</span></div>`;
    const list = S.approvals.slice().sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0) || a.exp - b.exp);
    return html + `<div class="small muted" style="margin:0 4px 10px">Rien ne se signe sans vous, sauf les seuils de délégation (Agence › Délégation) et les types de dossiers que vous confiez à vos directeurs (Agence › Organisation). Quand un directeur existe, il analyse et négocie chaque dossier avant de vous l'envoyer. Un dossier non traité reçoit la décision par défaut à son échéance.</div>` +
      list.map((a) => apprCard(a)).join('');
  },

  clients() {
    let cl = E.clients(S);
    if (F.cSport !== 'all') cl = cl.filter((p) => p.sp === F.cSport);
    const sorters = { ab: (a, b) => b.ab - a.ab, val: (a, b) => b.val - a.val, sat: (a, b) => a.sat - b.sat, end: (a, b) => a.mand.end - b.mand.end };
    cl.sort(sorters[F.cSort]);
    let html = `<div class="btns" style="margin:0 0 10px">${btn('🔭 Rechercher des joueurs', 'push', 'search', 'primary')}</div>`;
    html += `<div class="chips">${[['all', 'Tous'], ...S.agency.divisions.map((d) => [d, `${SPORTS[d].icon} ${SPORTS[d].name}`])].map(([k, l]) => `<button class="chip ${F.cSport === k ? 'on' : ''}" data-act="f" data-a="cSport:${k}">${l}</button>`).join('')}
      <span style="width:8px"></span>${[['ab', 'Niveau'], ['val', 'Valeur'], ['sat', 'Satisfaction'], ['end', 'Fin de mandat']].map(([k, l]) => `<button class="chip ${F.cSort === k ? 'on' : ''}" data-act="f" data-a="cSort:${k}">${l}</button>`).join('')}</div>`;
    if (!cl.length) return html + `<div class="empty"><div class="e">🧑‍🤝‍🧑</div>Aucun client.<br><span class="small">Envoyez vos recruteurs et démarchez des joueurs.</span></div>`;
    const totalVal = sum(cl, (p) => p.val);
    html += `<div class="small muted" style="margin:0 4px 8px">${cl.length} client(s) · valeur cumulée ${money(totalVal)}</div>`;
    html += `<div class="list">${cl.map((p) => {
      const ag = S.staff[p.mand.agent];
      return `<div class="item" data-act="push" data-a="player:${p.id}"><div class="av">${SPORTS[p.sp].icon}<span class="fl">${flag(p.nat)}</span></div>
        <div class="t"><b>${esc(p.n)}${p.inj ? ' 🚑' : ''}${p.wantsMove ? ' 🔁' : ''}</b><small>${POS_LABEL[p.pos] || p.pos} · ${p.age} ans · ${hasHome(p) ? whereLabel(p) : `<span class="neg">${whereLabel(p)}</span>`}</small>
        <div style="display:flex;gap:6px;align-items:center;margin-top:4px"><div style="flex:1">${bar(p.sat, satCls(p.sat))}</div><small class="muted" style="flex:none">${ag ? esc(ag.n.split(' ')[0]) : '<span class="neg">sans agent</span>'}</small></div></div>
        <div class="r">${lvl(p.ab)}<small>${money(p.val)}</small></div></div>`;
    }).join('')}</div>`;
    return html;
  },

  ent() {
    const st = E.staffList(S);
    const items = [
      ['org', '🧭', 'Organisation et direction', `${ORG.allPosts(S).filter((p) => ORG.holder(S, p)).length}/${ORG.allPosts(S).length} postes pourvus${S.org?.reports?.filter((r) => !r.read).length ? ` · ${S.org.reports.filter((r) => !r.read).length} rapport(s) non lu(s)` : ''}${ORG.seminarDone(S) ? '' : ' · réunion annuelle à tenir'}`],
      ['staff', '👔', 'Staff et contrats', `${st.length}/${B.staffCapacity(S)} places · ${E.staffList(S, 'agent').length} agent(s)`],
      ['hire', '📣', 'Recrutement du staff', `${S.market.length} candidat(s) disponible(s)`],
      ['divisions', '🏟️', 'Divisions sportives', S.agency.divisions.map((d) => SPORTS[d].name).join(', ')],
      ['offices', '🏢', 'Locaux et bureaux régionaux', `${E.office(S).name}${S.agency.owned ? ' (propriétaire)' : ''}${S.agency.branches.length ? ` · ${S.agency.branches.length} bureau(x) régional(aux)` : ''}`],
      ['finances', '💶', 'Finances', `Trésorerie ${money(S.agency.cash)}`],
      ['calendar', '📅', 'Calendrier de la saison', 'Mercato, championnats, trêves, congés'],
      ['rankings', '🏆', 'Classements des agences', S.rankings ? `Officiel : ${ord(S.rankings.pos)}` : 'Publication fin décembre'],
      ['rivals', '🦈', 'Agences rivales', `${Object.keys(S.rivals).length} agences`],
      ['delegation', '⚖️', 'Délégation et commissions', 'Seuils d\'autorisation, taux'],
      ['investors', '💼', 'Actionnariat, conseil et dividendes', `Vous détenez ${pct(S.agency.owner, 1)} · valeur estimée ${money(B.valuation(S))}${S.agency.holders.length ? ` · confiance du conseil ${Math.round(S.board.conf)}/100` : ''}`],
      ['bank', '🏦', 'Banque et emprunts', S.loans.length ? `${S.loans.length} prêt(s) · reste ${money(B.debt(S))}` : 'Aucun emprunt'],
      ['aide', '❓', 'Aide : comment ça marche', 'Points d\'action, commissions, sports, entreprise'],
      ['settings', '⚙️', 'Paramètres et sauvegarde', ''],
    ];
    return `<div class="card"><div class="row"><div class="logo" style="width:48px;height:48px;border-radius:12px;display:grid;place-items:center;font-size:26px;background:${S.agency.color}">${S.agency.icon}</div>
      <div class="grow"><b>${esc(S.agency.name)}</b><div class="small muted">${esc(S.agency.slogan || '')}</div>
      <div class="small" style="margin-top:4px">${S.agency.divisions.map((d) => `<span class="pill gold">${SPORTS[d].icon} Réputation ${Math.round(E.agencyRep(S, d))}</span>`).join(' ')}</div></div></div></div>
      <div class="list">${items.map(([v, ic, t, s]) => `<div class="item" data-act="push" data-a="${v}"><div class="av">${ic}</div><div class="t"><b>${t}</b><small>${s}</small></div><span class="muted">›</span></div>`).join('')}</div>`;
  },

  perso() {
    const b = S.boss;
    const itemsVal = sum(b.items, (i) => i.value);
    const invVal = sum(b.inv || [], (h) => E.invValue(S, h));
    let html = banner(b.items.length ? b.items[b.items.length - 1].id : 'weekend', `<div class="bn-t"><b>La vie du big boss</b><span>${b.items.length ? 'Votre dernier achat' : 'Profitez de votre réussite'}</span></div>`, 140) + `<div class="card"><div class="row"><span style="font-size:40px">🕶️</span><div class="grow"><b>${esc(b.name)}</b><div class="small muted">PDG et fondateur · ${pct(S.agency.owner, 1)} des parts${S.boss.dividends ? ` · ${money(S.boss.dividends)} de dividendes nets reçus` : ''}</div></div></div>
      <div class="grid2" style="margin-top:12px">
        <div class="kv"><small>Patrimoine liquide</small><b>${money(b.cash)}</b></div>
        <div class="kv"><small>Biens</small><b>${money(itemsVal)}</b></div>
        <div class="kv"><small>Placements</small><b>${money(invVal)}</b></div>
        <div class="kv"><small>Patrimoine total</small><b>${money(b.cash + itemsVal + invVal)}</b></div>
        <div class="kv"><small>Image</small><b>${b.image} pts</b></div>
        <div class="kv"><small>Énergie</small><b>${Math.round(b.energy)} %</b></div>
      </div></div>
      <div class="tip">L'argent de l'agence n'est pas le vôtre. Vous vous payez par un <b>salaire de PDG</b> et par des <b>dividendes</b> (Agence › Actionnariat). Puiser dans la caisse serait un abus de biens sociaux.</div>`;
    html += sec('Salaire de PDG');
    html += `<div class="card"><div class="row"><div class="grow">Salaire mensuel brut</div><b>${money(b.salary)}</b></div>
      <input type="range" min="0" max="60000" step="500" value="${b.salary}" data-in="bossSalary">
      <div class="small muted">Net après impôts : ${money(b.salary * 0.72)}/mois. Payé par l'agence chaque mois. Un salaire très élevé quand l'agence perd de l'argent inquiétera les futurs investisseurs.</div></div>`;
    html += sec('Vacances');
    html += `<div class="list">${VACATIONS.map((v) => `<div class="item static">${thumb(v.id, '🌴')}<div class="t"><b>${v.name}</b><small>${v.weeks} sem. · +${v.energy} énergie · ${money(v.price)}</small></div>${btn('Partir', 'vacation', v.id, '', b.vacation > 0 || b.cash < v.price)}</div>`).join('')}</div>
      <div class="small muted" style="margin:-4px 4px 10px">Pendant vos vacances, vous n'avez aucun point d'action et les problèmes éclatent plus facilement.</div>`;
    html += sec('Placements');
    if ((b.inv || []).length) {
      html += `<div class="list">${b.inv.map((h, i) => { const d = INVESTMENTS.find((x) => x.id === h.id); const v = E.invValue(S, h); const g = v - h.cost;
        return `<div class="item static"><div class="av">${d.icon}</div><div class="t"><b>${d.name}</b><small class="wrap">Investi ${money(h.cost)} · valeur <b>${money(v)}</b> · <span class="${g >= 0 ? 'pos' : 'neg'}">${g >= 0 ? '+' : ''}${money(g)} (${g >= 0 ? '+' : ''}${(g / h.cost * 100).toFixed(1)} %)</span></small></div>
          ${d.venture ? '<span class="pill">bloqué</span>' : `<div style="display:flex;flex-direction:column;gap:4px">${btn('Tout vendre', 'divest', `${i}|1`, 'ghost')}${btn('Vendre ½', 'divest', `${i}|0.5`, 'ghost')}</div>`}</div>`; }).join('')}</div>`;
    }
    html += `<div class="list">${INVESTMENTS.map((d) => { const ch = S.mkt?.[d.id] ? S.mkt[d.id] / 100 - 1 : 0;
      return `<div class="item" data-act="investSheet" data-a="${d.id}"><div class="av">${d.icon}</div><div class="t"><b>${d.name}</b><small class="wrap">Risque : ${d.risk} · ${d.venture ? 'résultat incertain' : `rendement moyen ${pct(d.mu + (d.rent || 0), 1)}/an`}${!d.venture && d.vol ? ` · depuis le début ${ch >= 0 ? '+' : ''}${(ch * 100).toFixed(1)} %` : ''}</small></div><span class="muted">Investir ›</span></div>`; }).join('')}</div>
      <div class="small muted" style="margin:-4px 4px 10px">Les cours bougent chaque mois. Vous pouvez revendre à tout moment au prix du marché (sauf les start-ups). Votre argent personnel vient de votre salaire de PDG.</div>`;
    if (b.items.length) {
      html += sec('Vos biens');
      html += `<div class="list">${b.items.map((it, i) => { const d = PURCHASES.find((x) => x.id === it.id); const cost = it.cost ?? it.value; const g = it.value - cost;
        return `<div class="item static">${thumb(d.id, d.icon)}<div class="t"><b>${d.name}</b><small class="wrap">Acheté ${money(cost)} · cote actuelle <b>${money(it.value)}</b> <span class="${g >= 0 ? 'pos' : 'neg'}">(${g >= 0 ? '+' : ''}${(g / cost * 100).toFixed(1)} %)</span><br>Revente : ${money(E.itemSalePrice(it))} (5 % de frais) · image +${d.image}</small></div>${btn('Vendre', 'askSell', String(i), 'ghost')}</div>`; }).join('')}</div>`;
    }
    html += sec('Achats');
    html += `<div class="list">${PURCHASES.map((it) => `<div class="item static">${thumb(it.id, it.icon)}<div class="t"><b>${it.name}</b><small>${money(it.price)} · image +${it.image} · ${it.appreciate >= 0 ? `prend ${pct(it.appreciate)}/an` : `perd ${pct(-it.appreciate)}/an`}</small></div>${btn('Acheter', 'buy', it.id, '', b.cash < it.price)}</div>`).join('')}</div>`;
    return html;
  },

  // ---------- Sous-écrans ----------
  news() { return back() + sec('Fil d\'actualité') + newsList(S.news); },

  player(pid) {
    const p = S.players[pid];
    if (!p) return back() + '<div class="empty">Ce sportif n\'existe plus (retraite).</div>';
    const mine = p.ag === 'P';
    const c = E.clubOf(S, p); const lg = E.leagueOf(S, p);
    const k = knownLabel(p);
    const pitch = S.pitches.find((x) => x.pid === pid);
    const combat = SPORTS[p.sp].combat;
    const homePill = c ? `<span class="pill" data-act="push" data-a="club:${c.id}" style="cursor:pointer">${esc(c.name)} · ${esc(lg.name)} ›</span>`
      : p.ind ? `<span class="pill" data-act="push" data-a="league:${p.lg}" style="cursor:pointer">${esc(lg.name)}${combat ? ` · ${esc(p.org || '')}` : p.rank ? ` · ${rk(p)}` : ''} ›</span>`
        : `<span class="pill bad">${p.college ? 'Université (draft)' : whereLabel(p)}</span>`;
    let html = back() + `<div class="hero">${photo(p.sp) ? `<div class="ph-hero" style="background-image:linear-gradient(180deg,rgba(8,14,26,.1),var(--bg)),url(${photo(p.sp)})"><span class="ini">${esc(p.n.split(' ').map((x) => x[0]).slice(0, 2).join(''))}</span></div>` : `<div class="big">${SPORTS[p.sp].icon}</div>`}<h1>${esc(p.n)}</h1>
      <div class="muted">${flag(p.nat)} ${NAT_LABEL[p.nat] || ''} · ${p.age} ans · ${POS_LABEL[p.pos] || p.pos}</div>
      <div style="margin-top:6px">${homePill}
      ${mine ? '<span class="pill gold">Client</span>' : p.ag ? `<span class="pill">${esc(S.rivals[p.ag].name)}</span>` : '<span class="pill good">Sans agent</span>'}
      ${p.belts?.length ? `<span class="pill gold">🏆 Champion ${p.belts.join(' / ')}</span>` : ''}
      ${p.inj ? `<span class="pill bad">🚑 ${p.inj} sem.</span>` : ''}
      ${p.intl?.caps ? `<span class="pill info">🌍 International · ${p.intl.caps} sél.</span>` : ''}</div></div>`;
    const kv = (l, v) => `<div class="kv"><small>${l}</small><b>${v}</b></div>`;
    html += `<div class="card"><div class="grid2">
      ${kv('Niveau', lvl(k.ab, k.txt))}${kv('Potentiel', k.pot)}
      ${kv('Valeur marchande', money(p.val))}
      ${p.ind ? kv(combat ? 'Bilan' : 'Classement', combat ? IND.recText(p) : p.rank ? `${rk(p)} (${IND.rankPts(p, S.week)} pts)` : '—') + kv('Gains attendus', `${money(expectedEarnings(p))}/an`)
        : kv('Salaire', p.sal ? money(p.sal) + '/an' : '—') + kv('Fin de contrat', p.club ? fmtDate(p.cEnd) : '—')}
      ${kv('Forme', `<span class="${p.form > 2 ? 'pos' : p.form < -2 ? 'neg' : ''}">${p.form > 0 ? '+' : ''}${p.form.toFixed(1)}</span>`)}
    </div>${!mine && !S.known[pid] ? '<div class="small muted" style="margin-top:8px">Niveau inconnu : envoyez un recruteur pour obtenir un rapport.</div>' : ''}
    ${!mine && S.known[pid] ? `<div class="small muted" style="margin-top:8px">Rapport du ${fmtDate(S.known[pid].w)}. La précision dépend du recruteur et des analystes.</div>` : ''}</div>`;
    if (p.fight) {
      const o = S.players[p.fight.opp];
      html += sec('Prochain combat') + `<div class="card"><div class="row"><span style="font-size:28px">${SPORTS[p.sp].icon}</span><div class="grow"><b>${esc(p.fight.ev)}</b><div class="small muted">contre ${o ? `<a data-act="push" data-a="player:${o.id}" style="cursor:pointer;text-decoration:underline">${esc(o.n)}</a> (${IND.recText(o)})` : '?'} · ${fmtDate(p.fight.w)} · ${esc(p.fight.venue)}</div>
        <div class="small">${p.fight.title ? `🏆 Titre ${p.fight.belts.join(' / ')} en jeu · ` : ''}Bourse ${money(p.fight.purse)}${p.fight.bonus ? ` + ${money(p.fight.bonus)} si victoire` : ''}</div></div></div></div>`;
    }
    html += sec(`Saison ${SE.seasonName(p.sp, S.week)}${c ? ` · ${esc(c.name)}` : ''}`);
    html += `<div class="card"><div class="grid2">${seasonStats(p)}</div>${p.joined != null && c ? `<div class="small muted" style="margin-top:8px">Arrivé à ${esc(c.name)} le ${fmtDate(p.joined)}.${E.transferLocked(S, p) && SPORTS[p.sp].fees ? ` Ne peut pas être transféré avant le ${E.unlockLabel(S, p)} (une saison minimum).` : ''}</div>` : ''}</div>`;
    html += historyBlock(p);
    if (mine) {
      const ag = S.staff[p.mand.agent];
      const rate = E.salaryCommissionRate(S, p);
      const monthly = (p.ind ? expectedEarnings(p) * E.salaryCommissionRate(S, p, 0) / 12 : p.sal * rate / 12) + sum(p.spons, (s) => s.amt * s.pct / 12);
      html += sec('Mandat');
      html += `<div class="card"><div class="grid2">
        ${kv(`Commission sur ${COMMISSION_RULES[p.sp].base || 'le salaire'}`, pct(rate, 1))}
        ${kv(p.ind ? 'Rapporte (estimation)' : 'Rapporte', `${money(monthly)}/mois`)}
        ${kv('Fin du mandat', fmtDate(p.mand.end))}
        ${kv('Agent référent', ag ? esc(ag.n) : '<span class="neg">Aucun</span>')}
      </div>
      <div style="margin-top:10px" class="row"><div class="grow small">Satisfaction</div><b>${Math.round(p.sat)}/100</b></div>${bar(p.sat, satCls(p.sat))}
      <div class="small muted" style="margin-top:8px">Objectif : <b>${GOALS[p.goal]}</b> · Personnalité : ${PERSONALITIES[p.pers].name}</div>
      ${p.sp === 'foot' && p.sal > COMMISSION_RULES.foot.richThreshold && p.mand.pct > COMMISSION_RULES.foot.salaryCapRich ? '<div class="small muted" style="margin-top:6px">Plafond appliqué : 5 % au-delà de 200 000 €/an de salaire.</div>' : ''}
      ${p.ind ? `<div class="small muted" style="margin-top:6px">${combat ? 'La commission est prélevée sur chaque bourse (et prime de victoire), le jour du combat.' : 'La commission est prélevée sur les gains de chaque tournoi.'}</div>` : ''}</div>`;
      html += sec(`Sponsoring (${p.spons.length}/${E.maxSponsors(p)})`);
      html += p.spons.length ? `<div class="list">${p.spons.map((s) => `<div class="item static"><div class="av">💼</div><div class="t"><b>${s.brand}</b><small>jusqu'au ${fmtDate(s.end)} · commission ${money(s.amt * s.pct)}/an</small></div><div class="r"><b>${money(s.amt)}</b><small>/an · ${pct(s.pct)} pour nous</small></div></div>`).join('')}</div>` : '<div class="card small muted">Aucun sponsor pour l\'instant.</div>';
      {
        const fame = Math.round(E.fameOf(S, p)); const wait = (p.sponsAsk ?? -99) + E.SPONSOR_COOLDOWN - S.week; const pending = (S.sponsorSearch || []).some((r) => r.pid === pid);
        html += `<div class="small muted" style="margin:6px 4px">Notoriété : <b>${fame}</b> ${fame <= 52 ? '(encore trop peu connu pour attirer les marques : il doit progresser ou jouer plus haut)' : fame <= 64 ? '(partenaires locaux, petits contrats)' : '(grandes marques)'}. Les marques font aussi des offres d'elles-mêmes ; à la fin d'un contrat, elles proposent souvent de prolonger.</div>
        <div class="btns" style="margin-top:4px">${btn(pending ? '💼 Démarches en cours…' : wait > 0 ? `💼 Nouvelle recherche dans ${wait} sem.` : '💼 Chercher un sponsor', 'sponsorSearch', pid, '', pending || wait > 0 || p.spons.length >= E.maxSponsors(p))}</div>`;
      }
      html += sec('Actions');
      html += `<div class="btns" style="margin-top:0">
        ${btn('🍽️ Rencontrer (1 PA)', 'meetClient', pid, 'primary', S.boss.ap < 1)}
        ${btn('🔄 Changer d\'agent', 'pickAgent', pid)}
        ${c ? btn('🤝 Déjeuner avec le club (1 PA)', 'clubLunch', c.id, '', S.boss.ap < 1) : ''}
        ${p.ind ? '' : btn('📨 Proposer à un club', 'offerPick', pid)}
        ${combat ? btn('🥊 Chercher un combat', 'seekFight', pid, '', !!p.fight) : ''}
        ${p.sp === 'foot' && c ? btn(p.wantsMove ? '✋ Retirer du marché' : '🔁 Demander un transfert', 'toggleMove', pid) : ''}
        ${btn('Rompre le mandat', 'askRelease', pid, 'danger')}
      </div>
      ${c ? `<div class="small muted" style="margin-top:8px">Relation avec ${esc(c.name)} : ${relLabel(c.rel)}</div>` : ''}
      ${p.sp === 'tennis' ? '<div class="small muted" style="margin-top:8px">Il dispute automatiquement les tournois auxquels son classement lui donne accès (Grands Chelems, Masters 1000, ATP/WTA 500 et 250).</div>' : ''}`;
    } else {
      html += sec('Actions');
      if (pitch) html += `<div class="card"><b>Démarchage en cours</b><div class="small muted">${esc(S.staff[pitch.agent]?.n)} · réponse dans ${pitch.weeks} sem. · chance ${Math.round(E.pitchChance(S, pitch) * 100)} %</div>
        <div class="btns">${btn(pitch.boss ? '🕶️ Vous l\'accompagnez' : '🕶️ L\'accompagner (1 PA)', 'joinPitch', pid, 'primary', pitch.boss || S.boss.ap < 1)}</div></div>`;
      else {
        const div = S.agency.divisions.includes(p.sp);
        const sreq = (S.scoutRequests || []).some((r) => r.pid === pid);
        html += `<div class="btns" style="margin-top:0">
          ${btn(sreq ? '🔭 Rapport en préparation' : '🔭 Envoyer un recruteur', 'scoutReq', pid, '', sreq || !E.staffList(S, 'scout').length)}
          ${btn('🤝 Démarcher', 'pitchPick', pid, 'primary', !div)}
        </div>${div ? '' : `<div class="small muted" style="margin-top:6px">Ouvrez la division ${SPORTS[p.sp].name} pour démarcher ce sportif.</div>`}`;
      }
      html += `<div class="small muted" style="margin-top:10px">Objectif connu : ${S.known[pid] ? GOALS[p.goal] : '?'} · ${p.ag ? 'Le démarcher chez un rival est plus difficile.' : 'Libre de tout mandat.'}</div>`;
    }
    return html;
  },

  search() {
    if (!F.sSport) F.sSport = S.agency.divisions[0];
    const ind = SPORTS[F.sSport].ind;
    const lgOf = (p) => (p.club ? S.clubs[p.club].lg : p.lg);
    let list = Object.values(S.players).filter((p) => p.sp === F.sSport && p.ag !== 'P' && p.age <= F.sAge);
    if (F.sLeague === 'free') list = list.filter((p) => !p.club && !p.college && !p.ind);
    else if (F.sLeague === 'college') list = list.filter((p) => p.college);
    else if (F.sLeague === 'known') list = list.filter((p) => S.known[p.id]);
    else if (F.sLeague.startsWith('cls:')) list = list.filter((p) => p.pos === F.sLeague.slice(4));
    else if (F.sLeague) list = list.filter((p) => lgOf(p) === F.sLeague);
    if (F.sFree) list = list.filter((p) => !p.ag);
    if (F.sQ) { const q = F.sQ.toLowerCase(); list = list.filter((p) => p.n.toLowerCase().includes(q) || (E.clubOf(S, p)?.name || '').toLowerCase().includes(q)); }
    const sorters = { val: (a, b) => b.val - a.val, young: (a, b) => a.age - b.age || b.val - a.val, known: (a, b) => (knownLabel(b).ab - knownLabel(a).ab) };
    list.sort(sorters[F.sSort]);
    const total = list.length;
    list = list.slice(0, 80);
    const leagues = LEAGUES.filter((l) => l.sport === F.sSport);
    const classes = leagues.flatMap((l) => l.classes || []);
    return back() + `<div class="card">
      ${sportChips('sSport', F.sSport)}
      <input type="text" placeholder="Nom ou club…" value="${esc(F.sQ)}" data-in="sQ">
      <label class="f">${ind ? (classes.length ? 'Catégorie' : 'Circuit') : 'Championnat'}</label>
      <select data-in="sLeague"><option value="">Tous</option><option value="known" ${F.sLeague === 'known' ? 'selected' : ''}>Déjà supervisés</option>${ind ? '' : `<option value="free" ${F.sLeague === 'free' ? 'selected' : ''}>${F.sSport === 'auto' ? 'Sans volant' : 'Sans club'}</option>`}${SPORTS[F.sSport].draft ? `<option value="college" ${F.sLeague === 'college' ? 'selected' : ''}>Universitaires (draft)</option>` : ''}${classes.length ? classes.map((c) => `<option value="cls:${c}" ${F.sLeague === `cls:${c}` ? 'selected' : ''}>${POS_LABEL[c]}</option>`).join('') : leagues.map((l) => `<option value="${l.id}" ${F.sLeague === l.id ? 'selected' : ''}>${l.name}</option>`).join('')}</select>
      <label class="f">Âge maximum : ${F.sAge} ans</label><input type="range" min="17" max="44" value="${F.sAge}" data-in="sAge">
      <div class="chips" style="margin-top:8px">
        <button class="chip ${F.sFree ? 'on' : ''}" data-act="f" data-a="sFree:${!F.sFree}">Sans agent uniquement</button>
        ${[['val', 'Valeur'], ['young', 'Plus jeunes'], ['known', 'Niveau connu']].map(([k, l]) => `<button class="chip ${F.sSort === k ? 'on' : ''}" data-act="f" data-a="sSort:${k}">${l}</button>`).join('')}
      </div></div>
      <div class="small muted" style="margin:0 4px 8px">${total} sportif(s)${total > 80 ? ' · 80 premiers affichés' : ''}. « ? » = jamais supervisé.</div>
      <div class="list">${list.map((p) => playerItem(p)).join('') || '<div class="empty">Aucun sportif.</div>'}</div>`;
  },

  org() {
    const o = S.org;
    const slot = (post) => {
      const h = ORG.holder(S, post);
      const P = POSTS[ORG.postKind(post)];
      return h ? `<div class="item" data-act="push" data-a="staffd:${h.id}"><div class="av">${ROLES[h.role].icon}<span class="fl">${flag(h.nat)}</span></div><div class="t"><b>${esc(ORG.postLabel(post))}</b><small>${esc(h.n)} · compétence ${staffSkill(h).toFixed(1)}/20 · moral ${Math.round(h.mor)}${h.course ? ' · 🎓 en formation' : ''}</small></div><div class="r"><small>${money(h.sal)}/m</small></div></div>`
        : `<div class="item" data-act="assignSheet" data-a="${post}"><div class="av">➕</div><div class="t"><b>${esc(ORG.postLabel(post))}</b><small class="neg">Poste vacant · nommer en interne ou recruter</small></div><div class="r"><small>›</small></div></div>`;
    };
    const unread = o.reports.filter((r) => !r.read).length;
    let html = back() + `<div class="card"><b>🕶️ ${esc(S.boss.name)} · PDG</b><div class="small muted" style="margin-top:4px">Vous gardez la décision finale. Chaque dossier passe d'abord par le directeur concerné : il l'analyse, négocie, puis vous le transmet avec sa recommandation. Il ne décide seul que des types de dossiers que vous lui confiez (par défaut, les basiques). Les agents peuvent toujours s'adresser à vous directement.</div></div>`;
    html += `<div class="card tap" data-act="push" data-a="seminar"><div class="row"><span style="font-size:24px">🏛️</span><div class="grow"><b>Réunion annuelle au siège</b><div class="small muted">${ORG.seminarDone(S) ? `Tenue cette saison · vision : ${VISIONS[ORG.visionOf(S)]?.name || '-'}` : 'À tenir cette saison : bilan des divisions, stratégie et vision'}</div></div><span class="muted">›</span></div></div>`;
    html += sec('Rapports', unread ? `${unread} non lu(s)` : '', 'push', 'reports') + `<div class="card tap" data-act="push" data-a="reports"><div class="small">${o.reports.length ? o.reports.slice(0, 3).map((r) => `${r.read ? '' : '🔵 '}${esc(r.title)}`).join('<br>') : 'Aucun rapport pour l\'instant. Nommez des directeurs : ils vous écriront chaque mois.'}</div></div>`;
    html += sec('Direction générale') + `<div class="list">${slot('coo')}</div><div class="small muted" style="margin:4px 4px 10px">${POSTS.coo.desc}</div>`;
    if (ORG.coo(S)) html += `<div class="card"><b>Directeur des opérations</b><div class="small muted">Il traite les dossiers des divisions sans directeur et les enquêtes de la fédération. ${valLine('coo')}</div>${authBlock('coo', 'coo')}</div>`;
    html += sec('Divisions');
    for (const sp of S.agency.divisions) {
      const h = ORG.headOf(S, sp);
      const y = ORG.divPL(S, sp, 12);
      html += `<div class="card"><div class="row"><div class="grow"><b>${SPORTS[sp].icon} ${SPORTS[sp].name}</b><div class="small muted">${E.clients(S, sp).length} client(s) · contribution 12 mois <b class="${y.res >= 0 ? 'pos' : 'neg'}">${money(y.res, { plus: true })}</b></div></div></div>
        <div class="list" style="margin-top:8px">${slot(`div:${sp}`)}</div>
        ${h ? `<div class="small muted" style="margin-top:6px">${valLine(`div:${sp}`)}</div>${authBlock(sp, 'div', sp)}<div class="small" style="margin-top:8px"><b>Objectif</b></div><div class="chips">${Object.entries(DIV_GOALS).map(([k, g]) => `<button class="chip ${(o.goal[sp] || 'balanced') === k ? 'on' : ''}" data-act="setGoal" data-a="${sp}|${k}">${g.icon} ${g.name}</button>`).join('')}</div><div class="small muted">${DIV_GOALS[o.goal[sp] || 'balanced'].desc}</div>` : ''}</div>`;
    }
    html += sec('Départements') + `<div class="list">${['cmo', 'cfo', 'drh'].map(slot).join('')}</div>`;
    html += `<div class="card"><b>📣 Budget marketing</b><div class="small muted">${ORG.holder(S, 'cmo') ? 'Géré par votre directeur marketing.' : 'Sans directeur marketing, une agence externe s\'en charge, moins efficacement.'}</div>
      <div class="negk"><span>Budget mensuel</span><b id="mkt-v">${money(o.mkt.budget || 0)}</b></div>
      <input type="range" min="0" max="100000" step="2500" value="${o.mkt.budget || 0}" data-in="mktBudget">
      <div class="chips">${Object.entries(MKT_FOCUS).map(([k, f]) => `<button class="chip ${o.mkt.focus === k ? 'on' : ''}" data-act="setFocus" data-a="${k}">${f.icon} ${f.name}</button>`).join('')}</div><div class="small muted">${MKT_FOCUS[o.mkt.focus].desc}</div></div>`;
    if (ORG.holder(S, 'drh')) html += `<div class="card"><b>🧑‍💼 DRH : contrats et augmentations</b><div class="small muted">${valLine('drh')}</div>${authBlock('rh', 'rh')}</div>`;
    if (ORG.holder(S, 'cfo')) html += `<div class="card"><b>💹 Directeur financier</b><div class="small muted">${valLine('cfo')}</div></div>`;
    if (S.agency.branches.length) html += sec('Bureaux régionaux') + `<div class="list">${S.agency.branches.map((b) => slot(`br:${b.city}`)).join('')}</div>`;
    const loose = E.staffList(S).filter((s) => ROLES[s.role].exec && !s.post);
    if (loose.length) html += sec('Cadres sans affectation') + `<div class="list">${loose.map((s) => staffItem(s)).join('')}</div>`;
    return html;
  },

  reports() {
    const list = S.org?.reports || [];
    return back() + (list.length ? `<div class="btns">${btn('Tout marquer comme lu', 'readReports', '', 'ghost')}</div><div class="list">${list.map((r) => `<div class="item" data-act="openReport" data-a="${r.id}"><div class="av">${r.read ? '📄' : '📩'}</div><div class="t"><b>${esc(r.title)}</b><small>${esc(S.staff[r.by]?.n || 'Ancien directeur')} · ${fmtDate(r.w)}</small></div></div>`).join('')}</div>` : '<div class="empty"><div class="e">📑</div>Aucun rapport.<br><span class="small">Nommez des directeurs pour recevoir des rapports.</span></div>');
  },

  seminar() {
    const done = ORG.seminarDone(S);
    const g = ORG.groupPL(S, 12);
    let html = back() + `<div class="hero"><div class="big">🏛️</div><h1>Réunion annuelle au siège</h1><div class="muted">Saison ${seasonLabel(S.week)} · ${Object.keys(S.staff).length} participants</div></div>`;
    html += sec('Bilan des 12 derniers mois') + `<div class="card"><table class="t">${S.agency.divisions.map((sp) => { const d = g.divs[sp]; const h = ORG.headOf(S, sp); return `<tr><td>${SPORTS[sp].icon} ${SPORTS[sp].name}<br><small class="muted">${h ? esc(h.n) : 'sans directeur'} · CA ${money(d.inc)}</small></td><td class="${d.res >= 0 ? 'pos' : 'neg'}">${money(d.res, { plus: true })}</td></tr>`; }).join('')}
      <tr><td>🏢 Siège (holding)<br><small class="muted">loyers, direction, PDG, marketing, impôts…</small></td><td class="${g.hold.res >= 0 ? 'pos' : 'neg'}">${money(g.hold.res, { plus: true })}</td></tr>
      <tr class="tot"><td>Résultat consolidé</td><td class="${g.res >= 0 ? 'pos' : 'neg'}">${money(g.res, { plus: true })}</td></tr></table></div>`;
    const props = ORG.seminarProposals(S);
    html += sec('Ce que proposent vos directeurs') + `<div class="card small">${props.length ? props.map((x) => `• ${esc(x)}`).join('<br>') : 'Rien à signaler : tout le monde est satisfait.'}</div>`;
    html += sec('Objectifs des divisions') + `<div class="card small">${S.agency.divisions.map((sp) => `${SPORTS[sp].icon} ${SPORTS[sp].name} : ${ORG.headOf(S, sp) ? `${DIV_GOALS[S.org.goal[sp] || 'balanced'].icon} ${DIV_GOALS[S.org.goal[sp] || 'balanced'].name}` : 'pas de directeur'}`).join('<br>')}<div class="muted" style="margin-top:6px">Modifiables dans Organisation.</div></div>`;
    if (done) return html + `<div class="tip">Réunion déjà tenue cette saison. Vision en cours : <b>${VISIONS[ORG.visionOf(S)].icon} ${VISIONS[ORG.visionOf(S)].name}</b> — ${VISIONS[ORG.visionOf(S)].desc}</div>`;
    html += sec('Vision pour la saison') + `<div class="list">${Object.entries(VISIONS).map(([k, v]) => `<div class="item" data-act="askSeminar" data-a="${k}"><div class="av">${v.icon}</div><div class="t"><b>${v.name}</b><small class="wrap">${v.desc}</small></div></div>`).join('')}</div>
      <div class="small muted" style="margin:6px 4px">Coût : ${money(ORG.seminarCost(S))} et 1 PA. Toute l'équipe gagne du moral, la vision dure jusqu'à la fin de la saison.</div>`;
    return html;
  },

  staff() {
    const groups = Object.keys(ROLES).map((r) => [r, E.staffList(S, r)]).filter(([, l]) => l.length);
    let html = back() + `<div class="card"><div class="row"><div class="grow"><b>${E.office(S).name}${S.agency.branches.length ? ` + ${S.agency.branches.length} bureau(x) régional(aux)` : ''}</b><div class="small muted">${Object.keys(S.staff).length}/${B.staffCapacity(S)} places occupées · masse salariale ${money(sum(E.staffList(S), (s) => s.sal))}/mois</div></div></div>
      ${bar(Object.keys(S.staff).length / B.staffCapacity(S) * 100)}</div>`;
    const PDG = `<div class="list"><div class="item" data-act="push" data-a="org"><div class="av">🕶️</div><div class="t"><b>${esc(S.boss.name)}</b><small>PDG · voir l'organigramme ›</small></div></div></div>`;
    html += sec('Direction') + PDG;
    for (const [r, l] of groups) {
      html += sec(ROLES[r].plural);
      html += `<div class="list">${l.map((s) => staffItem(s)).join('')}</div>`;
    }
    html += `<div class="btns">${btn('📣 Recruter', 'push', 'hire', 'primary')}</div>`;
    return html;
  },

  staffd(sid) {
    const s = S.staff[sid];
    if (!s) return back() + '<div class="empty">Cette personne a quitté l\'agence.</div>';
    const cl = E.agentClients(S, sid);
    let html = back() + `<div class="hero"><div class="big">${ROLES[s.role].icon}</div><h1>${esc(s.n)}</h1><div class="muted">${flag(s.nat)} ${ROLES[s.role].name} ${s.level} · ${s.age} ans</div>
      <div style="margin-top:6px">${s.lic.map((l) => `<span class="pill gold">Licence ${SPORTS[l].name}</span>`).join(' ')}${s.training ? `<span class="pill info">Formation ${SPORTS[s.training.sport].name} jusqu'au ${fmtDate(s.training.until)}</span>` : ''}</div></div>`;
    html += `<div class="card"><div class="grid2">
      ${s.role === 'agent' ? `<div class="kv"><small>Rémunération</small><b>${s.sal ? `${money(s.sal)}/mois (stage)` : 'Commission seule'}</b></div>` : `<div class="kv"><small>Salaire</small><b>${money(s.sal)}/mois</b></div>`}
      ${s.role === 'agent' ? `<div class="kv"><small>Note globale</small><b>${staffSkill(s).toFixed(1)}/20</b></div><div class="kv"><small>Part des commissions</small><b>${pct(s.share)}</b></div><div class="kv"><small>Gagné cette saison</small><b>${money(ORG.agentIncome(s))}</b></div>` : `<div class="kv"><small>Compétence</small><b>${staffSkill(s).toFixed(1)}/20</b></div>`}
      <div class="kv"><small>Moral</small><b class="${s.mor < 35 ? 'neg' : s.mor > 70 ? 'pos' : ''}">${Math.round(s.mor)}/100</b></div>
      <div class="kv"><small>Contrat</small><b>${ORG.ctLabel(s)}</b></div>
      <div class="kv"><small>Poste</small><b>${s.post ? esc(ORG.postLabel(s.post)) : ROLES[s.role].exec ? '<span class="neg">Sans affectation</span>' : ROLES[s.role].name}</b></div>
      <div class="kv"><small>${s.role === 'agent' ? 'Rapporté (saison)' : 'Arrivé le'}</small><b>${s.role === 'agent' ? money(s.perfYear || 0) : fmtDate(s.hired)}</b></div>
      ${s.role === 'agent' ? `<div class="kv"><small>Clients</small><b>${cl.length}/${E.agentCapacity(s)}</b></div><div class="kv"><small>Démarchages</small><b>${S.pitches.filter((x) => x.agent === sid).length}/3</b></div>` : ''}
    </div></div>`;
    html += sec('Attributs') + `<div class="card">${attrRows(s, false)}</div>`;
    if (s.course) html += `<div class="tip">🎓 En formation : ${COURSES[s.course.id].name}, jusqu'au ${fmtDate(s.course.until)} (${COURSES[s.course.id].desc}).</div>`;
    if (s.role === 'agent') html += `<div class="small muted" style="margin:0 4px 10px">Rémunération : uniquement sa part des commissions (salaires des clients, transferts, primes de signature, sponsoring), sans salaire fixe. Clause de non-sollicitation : s'il part, ses clients restent à l'agence.</div>`;
    html += sec('Carrière') + `<div class="btns">${btn('⬆️ Promouvoir / nommer', 'promoSheet', sid, 'primary')}${btn('📄 Contrat', 'ctSheet', sid)}${!s.course && !s.training ? btn('🎓 Formation', 'courseSheet', sid) : ''}${s.post ? btn('Retirer du poste', 'askUnassign', sid, 'ghost') : ''}</div>`;
    if (cl.length) html += sec('Portefeuille') + `<div class="list">${cl.map((p) => playerItem(p)).join('')}</div>`;
    if (s.role === 'analyst') {
      const isBest = AN.best(S)?.id === sid;
      const last = (S.org?.reports || []).find((r) => r.post === 'an');
      html += sec('Son travail') + `<div class="card small">${isBest ? '⭐ Analyste principal : c\'est sa note qui fixe la qualité des analyses.' : `Analyste en renfort (l'analyste principal est ${esc(AN.best(S)?.n || '-')}).`}<br><br>
        • <b>Données de performance</b> : chaque mois, un rapport sur vos clients (forme, notes, blessures, valeur en hausse ou en baisse, bon moment pour transférer, contrats à prolonger, clients mécontents).<br>
        • <b>Analyse des offres</b> : dans chaque dossier de transfert, contrat, prolongation ou sponsoring, valeur estimée, salaire du marché et avis.<br>
        • <b>Détection statistique</b> : chaque mois, des joueurs sous-cotés repérés dans les données (une piste par analyste, trois au maximum).<br>
        • <b>Préparation des négociations</b> : plus de marge obtenue et de meilleurs résultats pour vous, vos agents et vos directeurs.<br>
        • <b>Rapports des recruteurs</b> plus précis (niveau et potentiel estimés plus serrés).</div>
        ${last ? `<div class="btns">${btn('📊 Dernier rapport de performance', 'openReport', last.id, 'primary')}</div>` : '<div class="small muted" style="margin:6px 4px">Premier rapport de performance à la fin du mois.</div>'}`;
    }
    if (s.role === 'scout' || s.role === 'analyst') {
      const fd = scoutFinds(sid);
      html += sec(`Ses recrues au club (${fd.length})`) + (fd.length ? `<div class="list">${fd.map((p) => playerItem(p)).join('')}</div>` : '<div class="card small muted">Aucun client actuel n\'a été repéré par lui.</div>')
        + `<div class="small muted" style="margin:6px 4px 10px">Joueurs repérés par ${esc(s.n)} et signés par l'agence, encore sous mandat aujourd'hui. Total depuis son arrivée : <b>${s.found || 0}</b> signature(s).</div>`;
    }
    const other = SPORT_IDS.filter((x) => !s.lic.includes(x));
    html += `<div class="btns">${(s.role === 'agent' || s.role === 'scout' || s.role === 'director') && other.length && !s.training ? other.map((o) => btn(`🎓 Licence ${SPORTS[o].name} (18 k€)`, 'train', `${sid}:${o}`)).join('') : ''}
      ${btn(s.ct?.t === 'stage' ? 'Arrêter le stage' : `Licencier (${money(ORG.severance(S, s))})`, 'askFire', sid, 'danger')}</div>`;
    return html;
  },

  hire() {
    if (!S.market.length) E.refreshMarket(S, 'free');
    let list = S.market;
    if (F.hire !== 'all') list = list.filter((c) => c.role === F.hire);
    return back() + `<div class="card"><b>Canaux de recrutement</b>
      <div class="small muted" style="margin:4px 0 8px">Petites annonces : gratuit, renouvelé chaque mois. Chasseur de têtes : 5 000 € par poste recherché, 4 profils de haut niveau par poste, dans les sports de votre choix. Un entretien (1 PA) révèle les vraies compétences.</div>
      <div class="btns">${btn('🎯 Chasseur de têtes', 'hunter', '', 'primary')}</div></div>
      <div class="chips">${[['all', 'Tous'], ...Object.entries(ROLES).map(([k, r]) => [k, r.plural])].map(([k, l]) => `<button class="chip ${F.hire === k ? 'on' : ''}" data-act="f" data-a="hire:${k}">${l}</button>`).join('')}</div>
      <div class="list">${list.map((c) => `<div class="item" data-act="cand" data-a="${c.id}"><div class="av">${ROLES[c.role].icon}<span class="fl">${flag(c.nat)}</span></div>
        <div class="t"><b>${esc(c.n)}${c.interviewed ? ' ✔︎' : ''}</b><small>note ${candNote(c)} · ${c.ct?.t === 'stage' ? '<span class="pill info">stage 6 mois</span> ' : ''}${c.from ? `<span class="pill">chez ${esc(c.from)}</span> ` : ''}${ROLES[c.role].name} ${c.level} · ${c.lic.map((l) => SPORTS[l].icon).join('')} · ${c.age} ans · ${c.ct?.t === 'cdd' ? `CDD ${Math.round((c.ct.len || 104) / 52)} ans` : c.ct?.t === 'stage' ? 'stage' : 'CDI'}</small></div>
        <div class="r">${c.role === 'agent' && !c.sal ? `<b>${pct(c.share)}</b><small>commission</small>` : `<b>${money(c.sal)}</b><small>/mois${c.role === 'agent' ? ` · ${pct(c.share)}` : ''}</small>`}</div></div>`).join('') || '<div class="empty">Aucun candidat.</div>'}</div>`;
  },

  divisions() {
    return back() + sec('Divisions sportives') + `<div class="small muted" style="margin:0 4px 10px">Ouvrir une division coûte 120 k€ et démarre avec une réputation faible. Il faut ensuite des agents et des recruteurs licenciés dans ce sport (formation de 8 semaines, 18 k€, depuis la fiche d'un membre du staff).</div>` +
      `<div class="list">${Object.values(SPORTS).map((s) => {
        const open = S.agency.divisions.includes(s.id);
        const lic = E.staffList(S).filter((x) => x.lic.includes(s.id)).length;
        return `<div class="item static">${thumb(s.id, s.icon)}<div class="t"><b>${s.icon} ${s.name}</b><small class="wrap">${open ? `Ouverte · ${E.clients(S, s.id).length} clients · réputation ${Math.round(E.agencyRep(S, s.id))} · ${lic} licencié(s)` : s.desc}</small></div>
          ${open ? '<span class="pill good">Ouverte</span>' : btn('Ouvrir', 'askDivision', s.id, 'primary')}</div>`;
      }).join('')}</div>` + sec('Règles de commission') + `<div class="card small muted">${SPORT_IDS.map((sp) => `<b>${SPORTS[sp].icon} ${SPORTS[sp].name}</b> : ${COMMISSION_RULES[sp].note}`).join('<br><br>')}</div>`;
  },

  offices() {
    const c = E.city(S);
    const own = S.agency.owned;
    let html = back() + banner('city_' + c.id, `<div class="bn-t"><b>${c.name}</b><span>${c.country} · siège social</span></div>`) + sec(`Locaux à ${c.name}`) + `<div class="list">${OFFICES.map((o) => {
      const cur = S.agency.office === o.lvl;
      const rent = Math.round(o.rent * c.rent);
      return `<div class="item static">${thumb('office' + o.lvl, ['🏠', '🏬', '🏢', '🏙️', '🗼'][o.lvl - 1])}<div class="t"><b>${o.name}</b><small>${o.cap} places · ${money(rent)}/mois · prestige +${o.prestige}<br>${o.desc}</small></div>
        ${cur ? `<span class="pill good">${own ? 'Propriétaire' : 'Actuel'}</span>` : btn(o.lvl > S.agency.office ? 'Emménager' : 'Réduire', 'askOffice', String(o.lvl), o.lvl > S.agency.office ? 'primary' : 'ghost')}</div>`;
    }).join('')}</div><div class="small muted" style="margin:0 4px 10px">Déménager coûte deux mois du nouveau loyer${own ? ' et entraîne la revente de vos locaux actuels' : ''}.</div>`;
    const price = B.buildingPrice(S);
    html += sec('Acheter ses locaux') + `<div class="card">${own ? `<div class="grid2">
        <div class="kv"><small>Prix d'achat</small><b>${money(own.cost)}</b></div><div class="kv"><small>Valeur actuelle</small><b class="${own.value >= own.cost ? 'pos' : 'neg'}">${money(own.value)}</b></div>
        <div class="kv"><small>Entretien</small><b>${money(own.value * 0.009 / 12)}/mois</b></div><div class="kv"><small>Loyer économisé</small><b>${money(E.office(S).rent * c.rent)}/mois</b></div></div>
        <div class="btns">${btn(`Revendre (${money(own.value * 0.95)})`, 'askSellBuilding', '', 'ghost')}</div>`
      : `<div class="small">Devenir propriétaire de « ${E.office(S).name} » à ${c.name} : <b>${money(price)}</b> (environ ${13} ans de loyer) + 7 % de frais de notaire. Plus de loyer, seulement l'entretien (0,9 %/an). Le bien suit le marché immobilier et compte dans la valeur de l'agence.</div>
        <div class="btns">${btn('💶 Payer comptant', 'buyBuilding', 'cash', 'primary', S.agency.cash < price * 1.07 + 50000)}${btn('🏦 Prêt immobilier (20 % d\'apport, 15 ans)', 'buyBuilding', 'loan', '', S.agency.cash < price * 0.27 + 50000)}</div>`}</div>`;
    html += sec('Bureaux régionaux') + `<div class="small muted" style="margin:0 4px 8px">Un bureau régional ajoute ${B.BRANCH_CAP} places pour le staff, étend la détection aux championnats de sa ville et donne +3 de réputation dans ces sports. Ouverture : ${money(B.BRANCH_SETUP)} + 3 mois de loyer.</div>`;
    html += `<div class="list">${CITIES.filter((x) => x.id !== c.id).map((x) => {
      const open = S.agency.branches.some((b) => b.city === x.id);
      return `<div class="item static">${thumb('city_' + x.id, '📍')}<div class="t"><b>${x.name}</b><small class="wrap">${money(B.branchRent(x))}/mois · ${x.markets.map((m) => leagueById[m]?.name).filter(Boolean).join(', ')}</small></div>
        ${open ? btn('Fermer', 'askCloseBranch', x.id, 'ghost') : btn('Ouvrir', 'askBranch', x.id, 'primary')}</div>`;
    }).join('')}</div>`;
    return html;
  },

  finances() {
    const cur = monthKey(S.week);
    const keys = Object.keys(S.ledger).map(Number).sort((a, b) => a - b).slice(-12);
    const L = S.ledger[cur] || { in: {}, out: {} };
    const prev = S.ledger[cur - 1];
    const recurring = sum(E.clients(S), (p) => (p.club ? p.sal * E.salaryCommissionRate(S, p) / 12 : 0) + sum(p.spons, (s) => s.amt * s.pct / 12));
    const fixed = sum(E.staffList(S), (s) => s.sal) + (S.agency.owned ? 0 : E.office(S).rent * E.city(S).rent) + S.boss.salary + sum(S.agency.branches, (b) => B.branchRent(CITIES.find((c) => c.id === b.city))) + sum(S.loans, (l) => l.pay);
    const max = Math.max(1, ...keys.map((k) => Math.max(sum(Object.values(S.ledger[k].in)), sum(Object.values(S.ledger[k].out)))));
    let html = back() + `<div class="kpis">
      <div class="kpi"><small>Trésorerie</small><b class="${S.agency.cash < 0 ? 'neg' : ''}">${money(S.agency.cash)}</b></div>
      <div class="kpi"><small>CA 12 mois</small><b>${money(E.last12Revenue(S))}</b><span class="muted">résultat ${money(B.profit12(S), { plus: true })}</span></div>
      <div class="kpi"><small>Revenus récurrents</small><b>${money(recurring)}</b><span class="muted">/mois (salaires + sponsors)</span></div>
      <div class="kpi"><small>Charges fixes</small><b>${money(fixed)}</b><span class="muted">/mois (staff, loyers, PDG, prêts)</span></div>
    </div>`;
    html += sec('Bilan simplifié') + `<div class="card"><table class="t">
      <tr><td>Trésorerie</td><td>${money(S.agency.cash)}</td></tr>
      ${S.agency.owned ? `<tr><td>Immobilier (locaux)</td><td>${money(B.buildingValue(S))}</td></tr>` : ''}
      ${S.loans.length ? `<tr><td>Emprunts restant dus</td><td class="neg">${money(-B.debt(S))}</td></tr>` : ''}
      <tr class="tot"><td>Valeur estimée de l'agence</td><td>${money(B.valuation(S))}</td></tr></table>
      <div class="small muted" style="margin-top:6px">La valorisation tient compte du chiffre d'affaires, de la réputation, du portefeuille de mandats, de la trésorerie et de l'immobilier, moins les dettes.</div></div>`;
    const g = ORG.groupPL(S, 12);
    html += sec('Holding et divisions (12 mois)') + `<div class="card"><table class="t"><tr><td class="muted small">Entité</td><td class="muted small">CA · charges · résultat</td></tr>${S.agency.divisions.map((sp) => { const d = g.divs[sp]; return `<tr><td>${SPORTS[sp].icon} ${SPORTS[sp].name}</td><td><small class="muted">${money(d.inc)} · ${money(-d.out)}</small><br><b class="${d.res >= 0 ? 'pos' : 'neg'}">${money(d.res, { plus: true })}</b></td></tr>`; }).join('')}
      <tr><td>🏢 Siège (holding)</td><td><small class="muted">${money(g.hold.inc)} · ${money(-g.hold.out)}</small><br><b class="${g.hold.res >= 0 ? 'pos' : 'neg'}">${money(g.hold.res, { plus: true })}</b></td></tr>
      <tr class="tot"><td>Consolidé (agence)</td><td class="${g.res >= 0 ? 'pos' : 'neg'}">${money(g.res, { plus: true })}</td></tr></table>
      <div class="small muted" style="margin-top:6px">Chaque division a ses comptes : commissions de ses clients, salaires, déplacements et formations de son staff. Le siège porte les loyers, la direction (opérations, finance, marketing, RH), le salaire du PDG, les emprunts et les impôts. Tout est regroupé dans les comptes de l'agence.</div></div>`;
    html += S.agency.divisions.map((sp) => { const d = ORG.divPL(S, sp, 1); const cats = Object.entries(d.cats.in).map(([k, v]) => `<tr><td>${k}</td><td class="pos">${money(v, { plus: true })}</td></tr>`).concat(Object.entries(d.cats.out).map(([k, v]) => `<tr><td>${k}</td><td class="neg">${money(-v)}</td></tr>`)).join('');
      return cats ? `<details class="card"><summary><b>${SPORTS[sp].icon} Comptes ${SPORTS[sp].name} · mois en cours</b></summary><table class="t">${cats}<tr class="tot"><td>Contribution</td><td class="${d.res >= 0 ? 'pos' : 'neg'}">${money(d.res, { plus: true })}</td></tr></table></details>` : ''; }).join('');
    html += sec('12 derniers mois') + `<div class="card"><div class="chart">${keys.map((k) => { const i = sum(Object.values(S.ledger[k].in)); const o = sum(Object.values(S.ledger[k].out)); return `<div class="c"><div class="pair" style="height:100%"><i style="height:${i / max * 100}%"></i><i class="o" style="height:${o / max * 100}%"></i></div><small>${fmtMonthShort(k).split(' ')[0]}</small></div>`; }).join('')}</div>
      <div class="small muted" style="margin-top:6px"><span class="pos">■</span> encaissements · <span class="neg">■</span> dépenses</div></div>`;
    const tbl = (t, LL) => {
      if (!LL) return '';
      const ti = sum(Object.values(LL.in)); const to = sum(Object.values(LL.out));
      const cap = Object.entries(LL.cap || {}).filter(([, v]) => v);
      return sec(t) + `<div class="card"><table class="t">${Object.entries(LL.in).map(([k, v]) => `<tr><td>${k}</td><td class="pos">${money(v, { plus: true })}</td></tr>`).join('')}
        ${Object.entries(LL.out).map(([k, v]) => `<tr><td>${k}</td><td class="neg">${money(-v)}</td></tr>`).join('')}
        <tr class="tot"><td>Résultat</td><td class="${ti - to >= 0 ? 'pos' : 'neg'}">${money(ti - to, { plus: true })}</td></tr>
        ${cap.length ? `<tr><td colspan="2" class="small muted" style="padding-top:10px">Hors exploitation (non imposé)</td></tr>${cap.map(([k, v]) => `<tr><td>${k}</td><td class="${v >= 0 ? 'pos' : 'neg'}">${money(v, { plus: true })}</td></tr>`).join('')}` : ''}</table></div>`;
    };
    html += tbl(`Mois en cours (${fmtMonthKey(cur)})`, L) + tbl(`Mois précédent (${fmtMonthKey(cur - 1)})`, prev);
    const ags = E.staffList(S, 'agent');
    if (ags.length) html += sec('Rentabilité par agent (saison)') + `<div class="card"><table class="t">${ags.map((a) => `<tr><td>${esc(a.n)}</td><td>${money((a.perfYear || 0) * (1 - a.share) - a.sal * Math.max(1, weekOfYear(S.week)) / 4.33, { plus: true })}</td></tr>`).join('')}</table><div class="small muted" style="margin-top:6px">Commissions gardées par l'agence (les agents n'ont pas de fixe).</div></div>`;
    return html;
  },

  monde() {
    if (!F.wSport) F.wSport = S.agency.divisions[0];
    const sp = F.wSport;
    let html = sportChips('wSport', sp);
    const now = SE.currentEvents(S, sp).filter((e) => e.type !== 'rest' || SE.currentEvents(S, sp).length === 1);
    const next = SE.nextEvents(S, sp, 3);
    html += sec('Calendrier', 'Tout voir', 'push', `calendar:${sp}`);
    html += `<div class="card" style="padding:0">${now.map((e) => calRow(e)).join('')}${next.map((e) => calRow(e)).join('')}</div>`;
    html += sec(SPORTS[sp].ind ? (SPORTS[sp].combat ? 'Classements par catégorie' : 'Classements mondiaux') : SPORTS[sp].mode === 'race' ? 'Championnats' : 'Championnats');
    html += `<div class="list">${LEAGUES.filter((l) => l.sport === sp).map((l) => {
      const n = E.clients(S).filter((p) => (p.club && S.clubs[p.club].lg === l.id) || p.lg === l.id).length;
      let sub;
      if (l.ind) {
        if (l.classes) { const champs = l.classes.map((c) => IND.classRanking(S, sp, c).find((p) => p.belts?.length)).filter(Boolean); sub = `${l.classes.length} catégories · ${champs.length} champions : ${champs.slice(0, 3).map((p) => esc(p.n)).join(', ')}…`; }
        else { const top = Object.values(S.players).filter((p) => p.lg === l.id && p.rank === 1)[0]; sub = `${Object.values(S.players).filter((p) => p.lg === l.id).length} joueurs${top ? ` · n°1 : ${esc(top.n)}` : ''}`; }
      } else if (SPORTS[sp].mode === 'race') { const d = SE.driverStandings(S, l.id)[0]; sub = `${Object.values(S.clubs).filter((c) => c.lg === l.id).length} écuries${d ? ` · en tête : ${esc(d.n)} (${d.st.pts} pts)` : ''}`; }
      else { const st = SE.standings(S, l.id); const lead = st[0]; sub = `${esc(l.country)} · ${st.length} clubs${lead && lead.r[0] ? ` · 1er : ${esc(S.clubs[lead.id].name)}` : ''}`; }
      return `<div class="item" data-act="push" data-a="league:${l.id}"><div class="av">${SPORTS[l.sport].icon}</div><div class="t"><b>${esc(l.name)}</b><small>${sub}${n ? ` · ${n} client(s)` : ''}</small></div><span class="muted">›</span></div>`;
    }).join('')}</div>`;
    html += sec('Palmarès', 'Tout voir', 'push', 'honours');
    const hon = (S.honours || []).filter((h) => h.sport === sp).slice(0, 5);
    html += hon.length ? `<div class="list">${hon.map((h) => honourItem(h)).join('')}</div>` : '<div class="card small muted">Les premiers titres seront attribués au fil de la saison.</div>';
    html += `<div class="btns">${btn('🔭 Rechercher des sportifs', 'push', 'search', 'primary')}</div>`;
    return html;
  },

  calendar(sport) {
    sport = F.calSport || sport || S.agency.divisions[0];
    const ev = SE.CALENDAR[sport].slice().sort((a, b) => a.from - b.from || a.to - b.to);
    return back() + sportChips('calSport', sport) + `
      <div class="small muted" style="margin:0 4px 8px">Saison ${SE.seasonName(sport, S.week)} · nous sommes le ${fmtDate(S.week)}. ${SPORTS[sport].desc}</div>
      <div class="card" style="padding:0">${ev.map((e) => calRow(e)).join('')}</div>`;
  },

  league(lgId) {
    const lg = leagueById[lgId];
    const mineIds = new Set(E.clients(S).map((p) => p.id));
    if (lg.ind) {
      if (lg.classes) {
        if (!lg.classes.includes(F.cls)) F.cls = lg.classes[0];
        const list = IND.classRanking(S, lg.sport, F.cls);
        return back() + `<div class="hero"><div class="big">${SPORTS[lg.sport].icon}</div><h1>${esc(lg.name)}</h1><div class="muted">Classement par catégorie · ceintures ${IND.BELTS[lg.sport].join(', ')}</div></div>
          <div class="chips">${lg.classes.map((c) => `<button class="chip ${F.cls === c ? 'on' : ''}" data-act="f" data-a="cls:${c}">${POS_LABEL[c]}</button>`).join('')}</div>
          <div class="list">${list.map((p, i) => playerItem(p, `<b>${i + 1}</b><small>${p.belts?.length ? `🏆 ${p.belts.join('/')}` : esc(p.org || '')}</small>`)).join('')}</div>`;
      }
      const list = Object.values(S.players).filter((p) => p.lg === lgId).sort((a, b) => (a.rank || 999) - (b.rank || 999)).slice(0, 100);
      return back() + `<div class="hero"><div class="big">🎾</div><h1>${esc(lg.name)}</h1><div class="muted">Classement mondial (points des 52 dernières semaines)</div></div>
        <div class="list">${list.map((p) => playerItem(p, `<b>${p.rank}</b><small>${IND.rankPts(p, S.week)} pts</small>`)).join('')}</div>`;
    }
    const st = SE.standings(S, lgId);
    const mode = SPORTS[lg.sport].mode;
    const T = S.tables?.[lgId];
    const mine = new Set(E.clients(S).map((p) => p.club));
    if (mode === 'race') {
      const drv = SE.driverStandings(S, lgId);
      return back() + `<div class="hero"><div class="big">🏎️</div><h1>${esc(lg.name)}</h1><div class="muted">Saison ${SE.seasonName('auto', S.week)} · ${T ? `${T.played}/${T.total} courses` : ''}</div></div>
        ${sec('Pilotes')}<div class="card" style="padding:6px 10px"><table class="tbl"><tr><th>#</th><th style="text-align:left">Pilote</th><th style="text-align:left">Écurie</th><th>V</th><th>Pod.</th><th>Pts</th></tr>
        ${drv.map((p, i) => `<tr class="tap ${mineIds.has(p.id) ? 'hl' : ''}" data-act="push" data-a="player:${p.id}"><td>${i + 1}</td><td class="c">${esc(p.n)}</td><td class="c">${esc(S.clubs[p.club]?.name || '')}</td><td>${p.st.g}</td><td>${p.st.a}</td><td><b>${p.st.pts}</b></td></tr>`).join('') || '<tr><td colspan="6" class="muted">Pas encore de course cette saison.</td></tr>'}</table></div>
        ${sec('Constructeurs')}<div class="card" style="padding:6px 10px"><table class="tbl"><tr><th>#</th><th style="text-align:left">Écurie</th><th>V</th><th>Pod.</th><th>Ab.</th><th>Pts</th></tr>
        ${st.map((x, i) => `<tr class="tap ${mine.has(x.id) ? 'hl' : ''}" data-act="push" data-a="club:${x.id}"><td>${i + 1}</td><td class="c">${esc(S.clubs[x.id].name)}</td><td>${x.r[1]}</td><td>${x.r[2]}</td><td>${x.r[3]}</td><td><b>${x.r[6]}</b></td></tr>`).join('')}</table></div>`;
    }
    const foot = mode === 'foot';
    const zone = { ENG: 4, ESP: 4, ITA: 3, GER: 3, FRA: 2, LPA: 0, BEUR: 8, BFRA: 8, BAFR: 4 }[lgId] || 0;
    return back() + `<div class="hero"><div class="big">${SPORTS[lg.sport].icon}</div><h1>${esc(lg.name)}</h1><div class="muted">${esc(lg.country)} · saison ${SE.seasonName(lg.sport, S.week)} · ${T ? `${T.played}/${T.total} journées` : ''}</div></div>
      <div class="card" style="padding:6px 10px"><table class="tbl"><tr><th>#</th><th style="text-align:left">Club</th><th>J</th>${foot ? '<th>G</th><th>N</th><th>P</th><th>Diff</th><th>Pts</th>' : '<th>V</th><th>D</th><th>%</th>'}</tr>
      ${st.map((x, i) => { const r = x.r; return `<tr class="tap ${mine.has(x.id) ? 'hl' : ''} ${i < zone ? 'z' : ''}" data-act="push" data-a="club:${x.id}"><td>${i + 1}</td><td class="c">${esc(S.clubs[x.id].name)}${S.clubs[x.id].conf ? ` <small class="muted">${S.clubs[x.id].conf}</small>` : ''}</td><td>${r[0]}</td>${foot ? `<td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4] - r[5] > 0 ? '+' : ''}${r[4] - r[5]}</td><td><b>${r[6]}</b></td>` : `<td>${r[1]}</td><td>${r[3]}</td><td>${r[0] ? (r[1] / r[0]).toFixed(3).slice(1) : '—'}</td>`}</tr>`; }).join('')}
      </table><div class="small muted" style="margin:6px 0 2px">${zone ? `Trait vert : ${foot ? 'places qualificatives pour la Ligue des champions' : 'qualifiés pour les playoffs'}. ` : ''}En surbrillance : clubs de vos clients.</div></div>`;
  },

  club(cid) {
    const c = S.clubs[cid];
    if (!c) return back() + '<div class="empty">Club introuvable.</div>';
    const lg = leagueById[c.lg];
    const squad = Object.values(S.players).filter((p) => p.club === cid).sort((a, b) => b.ab - a.ab);
    const pos = SE.leaguePos(S, cid);
    const T = S.tables?.[c.lg]?.rows[cid];
    const titles = (S.honours || []).filter((h) => h.club === cid && !h.pid);
    const budget = lg.wealth >= 1.5 ? 'très élevé' : lg.wealth >= 0.9 ? 'élevé' : lg.wealth >= 0.4 ? 'moyen' : 'modeste';
    const mineHere = squad.filter((p) => p.ag === 'P');
    const ptsMode = SPORTS[lg.sport].mode !== 'wpct';
    let html = back() + `<div class="hero"><div class="big">${SPORTS[lg.sport].icon}</div><h1>${esc(c.name)}</h1><div class="muted">${esc(lg.name)}${c.conf ? ` · ${c.conf}` : ''} · ${pos ? `${ord(pos)} du classement` : ''}${T && T[0] ? ` · ${ptsMode ? `${T[6]} pts` : `${T[1]}-${T[3]}`}` : ''}</div></div>
      <div class="card"><div class="grid2">
        <div class="kv"><small>Prestige</small><b>${lvl(c.rep)}</b></div>
        <div class="kv"><small>Budget</small><b>${budget}</b></div>
        <div class="kv"><small>Relation avec l'agence</small><b>${relLabel(c.rel)} (${Math.round(c.rel || 0)})</b></div>
        <div class="kv"><small>Vos clients ici</small><b>${mineHere.length}</b></div>
      </div>${titles.length ? `<div class="small" style="margin-top:8px">🏆 ${titles.map((h) => `${esc(h.comp)} ${seasonTxt(h)}`).join(' · ')}</div>` : ''}</div>
      <div class="btns">${btn('🍽️ Déjeuner avec la direction (1 PA)', 'clubLunch', cid, 'primary', S.boss.ap < 1)}${btn('🤝 Envoyer un agent', 'visitClub', cid)}${btn('📨 Proposer un client', 'offerClub', cid)}</div>
      <div class="small muted" style="margin:0 4px 10px">Une bonne relation augmente les chances que le club accepte vos joueurs et améliore ses offres.</div>`;
    html += sec(`${lg.sport === 'auto' ? 'Pilotes' : 'Effectif'} (${squad.length})`);
    html += `<div class="list">${squad.map((p) => playerItem(p)).join('')}</div>`;
    return html;
  },

  honours() {
    const list = S.honours || [];
    return back() + sec('Palmarès') + (list.length ? `<div class="list">${list.map((h) => honourItem(h)).join('')}</div>` : '<div class="empty">Aucun titre attribué pour l\'instant.</div>');
  },

  rankings() {
    const R = E.computeRankings(S);
    const cats = [['rev', 'Mondial (CA)'], ['aum', 'Valeur sous gestion'], ['clients', 'Nombre de clients'], ['stars', 'Les stars'], ...SPORT_IDS.map((sp) => [`sp:${sp}`, `${SPORTS[sp].icon} ${SPORTS[sp].name}`]), ['agents', 'Agent de l\'année']];
    if (F.rank === 'revFoot') F.rank = 'sp:foot';
    if (F.rank === 'revBask') F.rank = 'sp:bask';
    let html = back() + `<div class="chips">${cats.map(([k, l]) => `<button class="chip ${F.rank === k ? 'on' : ''}" data-act="f" data-a="rank:${k}">${l}</button>`).join('')}</div>`;
    html += `<div class="small muted" style="margin:0 4px 8px">Classement provisoire, calculé en direct. Le palmarès officiel est publié fin décembre. ${S.rankings ? `Dernier classement officiel : ${ord(S.rankings.pos)}.` : ''}</div>`;
    if (F.rank === 'agents') {
      const l = R.agents.slice(0, 20);
      return html + `<div class="list">${l.map((a, i) => `<div class="item static ${a.me ? 'me-row' : ''}"><div class="av"><b>${i + 1}</b></div><div class="t"><b>${esc(a.name)}</b><small>${esc(a.agency)}</small></div><div class="r"><b>${money(a.v)}</b></div></div>`).join('')}</div>`;
    }
    const spk = F.rank.startsWith('sp:') ? F.rank.slice(3) : null;
    const list = spk ? R.sport[spk] : R[F.rank];
    const fmt = (r) => (spk ? money(r.bySp[spk]) : F.rank === 'clients' || F.rank === 'stars' ? String(r[F.rank]) : money(r[F.rank]));
    const meIdx = list.findIndex((r) => r.me);
    const shown = list.slice(0, 15);
    html += `<div class="list">${shown.map((r, i) => rankRow(r, i, fmt)).join('')}${meIdx >= 15 ? `<div class="item static muted" style="justify-content:center">…</div>${rankRow(list[meIdx], meIdx, fmt)}` : ''}</div>`;
    return html;
  },

  rivals() {
    const R = E.computeRankings(S);
    const byId = Object.fromEntries(R.rev.map((r, i) => [r.id, { ...r, pos: i + 1 }]));
    const list = Object.values(S.rivals).sort((a, b) => byId[a.id].pos - byId[b.id].pos);
    const top = (r) => Object.entries(r.rep).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([sp, v]) => `${SPORTS[sp]?.icon || ''} ${Math.round(v)}`).join(' · ');
    return back() + sec('Agences rivales') + `<div class="list">${list.map((r) => `<div class="item static"><div class="av"><b>${byId[r.id].pos}</b></div><div class="t"><b>${esc(r.name)}</b><small>${CITIES.find((c) => c.id === r.city)?.name || ''} · ${byId[r.id].clients} clients · ${top(r)}</small></div><div class="r"><b>${money(byId[r.id].rev)}</b><small>CA estimé</small></div></div>`).join('')}</div>`;
  },

  delegation() {
    const t = S.agency.thresholds; const cm = S.agency.comm;
    const sel = (key, opts) => `<select data-in="th:${key}">${opts.map(([v, l]) => `<option value="${v}" ${String(t[key]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const divs = SPORT_IDS.filter((sp) => S.agency.divisions.includes(sp));
    return back() + sec('Seuils d\'autorisation') + `<div class="card">
      <div class="small muted">Plus l'agence grandit, moins il est possible de tout valider seul : bien déléguer fait partie du jeu.</div>
      <label class="f">Les agents démarchent sans validation les sportifs valant moins de…</label>
      ${sel('reportAuto', [[0, 'Jamais : tout passe par moi'], [100000, '100 k€'], [500000, '500 k€'], [2000000, '2 M€'], [10000000, '10 M€']])}
      <label class="f">Transferts acceptés sans validation (si le joueur est d'accord) sous…</label>
      ${sel('transferAuto', [[0, 'Jamais'], [250000, '250 k€'], [999999, '1 M€ (maximum : au-delà, c\'est toujours le PDG)']])}
      <label class="f">Prolongations à la hausse signées par l'agent</label>
      ${sel('renewAuto', [['false', 'Non, je valide'], ['true', 'Oui']])}
      <label class="f">Sponsors signés automatiquement si notre commission est inférieure à…</label>
      ${sel('sponsorAuto', [[0, 'Jamais'], [10000, '10 k€/an'], [50000, '50 k€/an'], [250000, '250 k€/an']])}
    </div>` + sec('Taux de commission par défaut') + `<div class="card">
      ${divs.map((sp) => rateRow(`${SPORTS[sp].icon} ${SPORTS[sp].name} · ${COMMISSION_RULES[sp].base || 'salaire'}`, sp, cm[sp], 0.01, COMMISSION_RULES[sp].salaryCap, COMMISSION_RULES[sp].note) + (sp === 'foot' ? rateRow('Football · indemnité de transfert', 'footTransfer', cm.footTransfer, 0.10, 0.15, 'Toujours 10 %. Au-delà (jusqu\'à 15 %), le taux ne s\'applique qu\'aux transferts négociés, quand l\'agence a au moins 45 de réputation en football et que le joueur est satisfait (65/100). Un taux plus haut rend les joueurs un peu plus difficiles à convaincre.') : '')).join('')}
      ${rateRow('Sponsoring (tous sports)', 'sponsor', cm.sponsor, 0.10, 0.20, COMMISSION_RULES.sponsor.note)}
      <div class="small muted" style="margin-top:8px">Un taux élevé rapporte plus mais rend le démarchage plus difficile. Il s'applique aux nouveaux mandats. Les taux des divisions fermées apparaîtront à leur ouverture.</div></div>`;
  },

  aide() {
    const q = (t, b) => `<div class="card"><b>${t}</b><div class="small" style="margin-top:6px;line-height:1.5">${b}</div></div>`;
    return back() + sec('Comment ça marche') +
      q('🕶️ Les points d\'action (PA)', `Ce sont les rendez-vous personnels du PDG pour la semaine : rencontrer un client, accompagner un agent en démarchage, déjeuner avec un club, faire passer un entretien, négocier vous-même un contrat.<br><br>
        • Ils se <b>rechargent à chaque nouvelle semaine</b>, quand vous appuyez sur <b>Continuer</b>.<br>
        • Ils <b>ne se cumulent pas</b> : ceux qui restent en fin de semaine sont perdus.<br>
        • Leur nombre dépend de votre <b>énergie</b> : 2 PA + 1 PA par tranche de 25 % d'énergie, jusqu'à 6. Cette semaine : <b>${S.boss.ap} PA</b>, énergie ${Math.round(S.boss.energy)} %.<br>
        • Les <b>vacances</b> (onglet Perso) font remonter l'énergie, mais pendant ce temps vous n'avez aucun PA.<br>
        • Plus de PA ? Embauchez et déléguez (Agence › Délégation) : vos agents, eux, travaillent sans PA.`) +
      q('💶 Les commissions', `Chaque commission est partagée entre l'<b>agence</b> et l'<b>agent référent</b> du sportif, selon la part prévue dans le contrat de l'agent. Le détail s'affiche dans chaque dossier avant que vous décidiez.<br><br>
        • <b>Sports d'équipe</b> (football, basket, NFL, MLB, sport auto) : un pourcentage du salaire, versé chaque mois (football 8 % sous 200 000 €/an de salaire, 3 à 5 % au-dessus ; basket 5 % ; NFL 5 % ; MLB 5 % ; pilotes 10-20 %). En football s'ajoute <b>10 % de l'indemnité de transfert</b>, jusqu'à 15 % pour un transfert négocié si l'agence est réputée (45 en football) et le joueur satisfait.<br>
        • <b>Tennis</b> : un pourcentage des gains de chaque tournoi, encaissé à la fin du tournoi.<br>
        • <b>Boxe et MMA</b> : un pourcentage de la bourse (et de la prime de victoire), encaissé le soir du combat.<br>
        • <b>Sponsoring</b> (tous sports) : 10 à 20 % du contrat, chaque mois. Dès qu'un client devient un peu connu (notoriété 53+), des partenaires locaux le contactent ; les grandes marques arrivent au-delà de 64. Sur sa fiche, « Chercher un sponsor » lance l'agent à la recherche de marques (toutes les 8 semaines), et en fin de contrat la marque propose souvent de prolonger.<br>
        • <b>Primes de signature</b> : un joueur libre ne coûte pas d'indemnité de transfert au club, qui lui verse donc une prime de signature, souvent élevée (selon sa valeur et son salaire). L'agence touche sa commission dessus le jour de la signature, et elle se négocie comme le salaire.<br><br>
        Les <b>agents n'ont pas de salaire fixe</b> : ils vivent uniquement de leur part des commissions, entre 35 et 50 % ; seuls les meilleurs (seniors très compétents) obtiennent 51 à 60 %. Pour en recruter un, on paie une prime d'arrivée, plus une indemnité au concurrent si on le débauche. Ils demandent une revalorisation au plus une fois par an, et seulement après une très bonne saison.`) +
      q('🏟️ Les sports', `• <b>Football</b> : mercatos d'été et d'hiver, transferts avec indemnités, sélections nationales.<br>
        • <b>Basket, NFL, MLB</b> : pas d'indemnités ; les joueurs changent d'équipe en fin de contrat (agence libre). Les jeunes arrivent par la <b>draft</b> (NBA fin juin, NFL fin avril, MLB mi-juillet) : signez des universitaires avant !<br>
        • <b>Sport auto</b> : 22 baquets en F1, 22 en F2, deux par écurie. Les contrats se terminent après le dernier Grand Prix.<br>
        • <b>Tennis</b> : vos joueurs disputent les tournois selon leur classement (52 semaines glissantes). Grands Chelems, Masters 1000, Finales.<br>
        • <b>Boxe et MMA</b> : les promoteurs proposent des combats (dossiers « Proposition de combat ») : bourse négociable, ceintures en jeu, risque de KO et de blessure. Bouton « Chercher un combat » sur la fiche d'un combattant.`) +
      q('🏢 L\'entreprise', `• <b>Actionnariat</b> : levez des fonds auprès de business angels, fonds, groupes de médias, anciennes stars ou fonds souverains. Chaque levée apporte de la trésorerie mais dilue vos parts.<br>
        • <b>Conseil d'administration</b> : dès qu'il y a des actionnaires, ils se réunissent chaque trimestre et jugent la croissance, les résultats et les dividendes. <b>Si vous passez sous 50 %</b> et que leur confiance tombe sous 20/100, ils vous remplacent : fin de partie.<br>
        • <b>Dividendes</b> : l'agence reverse une partie de sa trésorerie aux actionnaires ; votre part arrive dans votre patrimoine personnel après ${pct(DIVIDEND_TAX)} de prélèvement.<br>
        • <b>Rachat de parts</b> : par l'agence (les parts sont annulées) ou avec votre argent personnel.<br>
        • <b>Banque</b> : emprunts sur 2, 3 ou 5 ans, remboursés chaque mois ; les intérêts sont des charges.<br>
        • <b>Locaux</b> : achetez vos bureaux (plus de loyer) et ouvrez des <b>bureaux régionaux</b> pour couvrir d'autres marchés et loger plus de staff.<br><br>
        • <b>Organisation</b> : nommez un directeur des opérations, un directeur par division, des directeurs marketing, financier et RH, et un responsable par bureau régional (promotion interne ou recrutement). Chaque dossier passe d'abord par le directeur concerné : il l'analyse (niveau, potentiel, salaire, rentabilité sur la durée, valeur de revente, risques), négocie les conditions, puis vous le transmet avec sa recommandation. C'est vous qui décidez. Pour chaque type de dossier, vous choisissez s'il peut décider seul (par défaut : seulement les dossiers basiques). Chaque rapport compare ce qu'il rapporte à ce qu'il coûte. Chaque saison, tenez la <b>réunion annuelle au siège</b> pour choisir la vision.<br><br>
        • <b>Contrats du staff</b> : les agents sont en CDD (renouvelables et négociables), les autres en CDI ; les stagiaires coûtent peu et peuvent être embauchés à la fin de leur stage. Les formations (management, Executive MBA, finance, marketing, négociation) préparent aux promotions.<br><br>
        • <b>Analystes</b> : rapport mensuel de performance de vos clients (forme, valeur, blessures, bons moments pour transférer), analyse de chaque offre, détection de joueurs sous-cotés et préparation des négociations. Le meilleur analyste fixe la qualité ; chaque analyste en plus ajoute une piste par mois (trois au maximum).<br>
        • <b>Holding et divisions</b> : chaque division a ses comptes ; le siège porte les frais communs ; tout est consolidé dans les finances de l'agence.<br><br>
        Tout est facultatif : c'est votre stratégie.`) +
      q('✉️ Messagerie et dossiers', `L'onglet <b>Messages</b> a deux parties : <b>À décider</b> (les dossiers qui attendent votre réponse) et <b>Messagerie</b> (tout ce qui est arrivé : signatures, transferts, résultats, combats, tournois, convocations…). Touchez un message pour voir le détail et ouvrir la fiche du sportif.`) +
      q('✅ Contenu du jeu', `Tout le cahier des charges est en place : huit sports (football, basket, football américain, baseball, sport auto, tennis, boxe, MMA), staff, démarchage, négociation, sponsors, finances, actionnariat et conseil d'administration, dividendes, banque, bureaux régionaux, immobilier, vie perso et placements, calendriers, championnats, coupes et palmarès.`);
  },

  credits() {
    return back() + sec('Crédits photos') + `<div class="small muted" style="margin:0 4px 10px">Photos sous licence libre (Wikimedia Commons, via Openverse). Merci à leurs auteurs.</div><div class="list">${Object.entries(PHOTOS).map(([k, c]) => `<a class="item" href="${esc(c.page)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">${thumb(k, '📷')}<div class="t"><b>${esc(c.title || k)}</b><small>${esc(c.author)} · ${esc(c.license)}</small></div></a>`).join('')}</div>`;
  },

  investors() {
    const v = B.valuation(S);
    const H = S.agency.holders;
    const ctrl = B.bossControls(S);
    let html = back() + `<div class="kpis">
      <div class="kpi"><small>Valeur de l'agence</small><b>${money(v)}</b><span class="muted">estimation</span></div>
      <div class="kpi"><small>Vos parts</small><b>${pct(S.agency.owner, 1)}</b><span class="muted">${money(v * S.agency.owner)}</span></div>
    </div>`;
    html += sec('Actionnariat') + `<div class="card"><div class="row"><div class="grow">🕶️ ${esc(S.boss.name)} (PDG)</div><b>${pct(S.agency.owner, 1)}</b></div>${bar(S.agency.owner * 100, ctrl ? 'g' : 'r')}
      ${H.map((h) => { const t = INVESTOR_TYPES.find((x) => x.id === h.type); return `<div class="row" style="margin-top:12px"><div class="grow">${t?.icon || '💼'} <b>${esc(h.name)}</b><div class="small muted">${t?.name || ''} · investi ${money(h.invested)} · dividendes reçus ${money(h.recv || 0)} · ${h.seats || 0} siège(s) · attend : ${t?.demand || '—'}</div></div><b>${pct(h.share, 1)}</b></div>
        <div class="btns" style="margin-top:4px">${btn(`Racheter par l'agence (${money(B.buybackPrice(S, h))})`, 'askBuyback', `${h.id}|agency`, 'ghost')}${btn('Racheter avec mon argent', 'askBuyback', `${h.id}|boss`, 'ghost')}</div>`; }).join('')}
      ${ctrl ? '' : '<div class="small neg" style="margin-top:8px">⚠️ Vous n\'êtes plus majoritaire : le conseil peut vous écarter si sa confiance tombe sous 20/100.</div>'}</div>`;
    if (H.length) {
      html += sec('Conseil d\'administration') + `<div class="card"><div class="row"><div class="grow">Confiance des actionnaires</div><b>${Math.round(S.board.conf)}/100</b></div>${bar(S.board.conf, S.board.conf < 35 ? 'r' : S.board.conf >= 60 ? 'g' : '')}
        <div class="small muted" style="margin-top:6px">${B.totalSeats(S)} sièges (2 pour vous). Réunion à la fin de chaque trimestre. Ils jugent la croissance du chiffre d'affaires, les résultats, les dividendes et le classement.</div>
        ${S.board.log.length ? `<div class="nlog" style="margin-top:8px">${S.board.log.slice(0, 8).map((l) => `<div><small class="muted">${fmtDate(l.w)}</small> · ${esc(l.text)}</div>`).join('')}</div>` : ''}</div>`;
    }
    const offers = B.raiseOffers(S);
    html += sec('Lever des fonds') + `<div class="small muted" style="margin:0 4px 8px">Les investisseurs entrent au capital : l'argent va dans la trésorerie de l'agence, vos parts sont diluées. Nouvelles offres toutes les 8 semaines.</div>`;
    html += offers.length ? `<div class="list">${offers.map((o) => { const t = INVESTOR_TYPES.find((x) => x.id === o.type); return `<div class="item static"><div class="av">${t.icon}</div><div class="t"><b>${esc(o.name)}</b><small class="wrap">${t.name} · ${money(o.amount)} pour ${pct(o.share)} (valorisation ${money(o.pre)}) · ${t.desc}</small></div>${btn('Accepter', 'askRaise', o.id, 'primary')}</div>`; }).join('')}</div>`
      : '<div class="card small muted">Aucune offre pour le moment.</div>';
    html += `<div class="btns">${btn('📞 Démarcher des investisseurs (1 PA)', 'seekInvestors', '', '', S.boss.ap < 1)}</div>`;
    html += sec('Dividendes et parts du PDG') + `<div class="card small">Trésorerie disponible : <b>${money(S.agency.cash)}</b>. Votre part d'un dividende : ${pct(S.agency.owner, 1)}, moins ${pct(DIVIDEND_TAX)} de prélèvement.
      <div class="btns">${btn('💰 Verser un dividende', 'divSheet', '', 'primary', S.agency.cash < 150000)}${btn('Vendre 5 % de mes parts', 'askSellShares', '0.05', 'ghost', S.agency.owner < 0.06)}${btn('Vendre 10 %', 'askSellShares', '0.10', 'ghost', S.agency.owner < 0.11)}</div></div>`;
    return html;
  },

  bank() {
    const offers = B.loanOffers(S);
    let html = back() + sec('Vos emprunts');
    html += S.loans.length ? `<div class="list">${S.loans.map((l) => `<div class="item static"><div class="av">🏦</div><div class="t"><b>${l.mortgage ? 'Prêt immobilier' : 'Prêt professionnel'} · ${money(l.amount)}</b><small>${pct(l.rate, 1)} · ${money(l.pay)}/mois · reste ${money(l.left)}</small></div>${btn('Solder', 'askRepay', l.id, 'ghost')}</div>`).join('')}</div>` : '<div class="card small muted">Aucun emprunt en cours.</div>';
    html += sec('Offres de la banque') + `<div class="small muted" style="margin:0 4px 8px">Le montant maximal dépend de votre chiffre d'affaires et de vos biens immobiliers. Frais de dossier : 1 %. Les intérêts sont des charges ; le capital remboursé ne l'est pas.</div>`;
    html += offers.length ? `<div class="list">${offers.map((o) => `<div class="item" data-act="loanSheet" data-a="${o.years}"><div class="av">📄</div><div class="t"><b>${o.years} ans à ${pct(o.rate, 1)}</b><small>jusqu'à ${money(o.max)}</small></div><span class="muted">Emprunter ›</span></div>`).join('')}</div>` : '<div class="card small muted">La banque ne vous prêtera pas davantage pour l\'instant.</div>';
    return html;
  },

  settings() {
    return back() + sec('Affichage') + `<div class="card">
      <label class="f">Thème</label><select data-in="theme"><option value="dark" ${S.settings.theme === 'dark' ? 'selected' : ''}>Sombre</option><option value="light" ${S.settings.theme === 'light' ? 'selected' : ''}>Clair</option></select>
      <label class="f">Couleur de l'interface</label><div class="colors">${Object.entries(ACCENTS).map(([k, a]) => `<button title="${a.name}" class="${(S.settings.accent || 'emeraude') === k ? 'on' : ''}" style="background:${a.d[0]}" data-act="accent" data-a="${k}"></button>`).join('')}</div>
      <label class="f">Monnaie</label><select data-in="currency">${Object.entries(CURRENCIES).map(([k, c]) => `<option value="${k}" ${S.settings.currency === k ? 'selected' : ''}>${c.name} (${c.symbol})</option>`).join('')}</select>
    </div>` + sec('Sauvegarde') + `<div class="card"><div class="small muted">Sauvegarde automatique chaque semaine (emplacement ${slot}).</div>
      <div class="btns">${btn('💾 Sauvegarder', 'saveNow', '', 'primary')}${btn('📤 Exporter', 'export')}${btn('📋 Copier', 'copySave')}${btn('📥 Importer', 'import')}</div>
      <div class="btns">${btn('Menu principal', 'quit', '', 'ghost')}${btn('Supprimer la partie', 'askDelete', '', 'danger')}</div></div>
      ${sec('Mise à jour')}<div class="card"><div class="small">Version installée : <b>${VERSION}</b></div><div class="small muted" style="margin-top:4px">Le jeu se met à jour tout seul à l'ouverture quand vous avez du réseau. Si une nouveauté n'apparaît pas, forcez la mise à jour : votre partie est conservée.</div>
      <div class="btns">${btn('🔄 Forcer la mise à jour', 'forceUpdate', '', 'primary')}</div></div>
      <div class="btns">${btn('📷 Crédits photos', 'push', 'credits', 'ghost')}</div>
      <div class="small muted" style="margin:10px 4px">Mandat : Sports Agency Empire · version complète. Clubs, pilotes, joueurs et combattants réels (références 2025-26, complétés par des sportifs générés), agences rivales fictives. Règles de commission inspirées des règlements FIFA (2023), des syndicats de joueurs NBA, NFL et MLB et des commissions athlétiques.</div>`;
  },
};

function honourItem(h) {
  const p = h.pid ? S.players[h.pid] : null;
  const act = p ? `data-act="push" data-a="player:${p.id}"` : h.club && S.clubs[h.club] ? `data-act="push" data-a="club:${h.club}"` : '';
  return `<div class="item" ${act}><div class="av">${SPORTS[h.sport]?.icon || '🏆'}</div><div class="t"><b>${esc(h.who || S.clubs[h.club]?.name || '?')}</b><small>${esc(h.comp)} · ${seasonTxt(h)}</small></div><span>🏆</span></div>`;
}
function rankRow(r, i, fmt) {
  return `<div class="item static ${r.me ? 'me-row' : ''}"><div class="av"><b>${i + 1}</b></div><div class="t"><b>${esc(r.name)}${r.me ? ' (vous)' : ''}</b><small>${r.clients} clients · ${r.stars} star(s)</small></div><div class="r"><b>${fmt(r)}</b></div></div>`;
}
function rateRow(label, key, v, min, max, note) {
  return `<label class="f">${label} : <b style="color:var(--text)">${pct(v, 1)}</b></label><input type="range" min="${min * 1000}" max="${max * 1000}" step="5" value="${Math.round(v * 1000)}" data-in="rate:${key}">${note ? `<div class="small muted">${note}</div>` : ''}`;
}
// Note globale d'un candidat : exacte après l'entretien, estimée avant
function candNote(c) {
  const sk = staffSkill(c);
  if (c.interviewed || !c.fuzz) return sk.toFixed(1);
  const h = [...c.id].reduce((t, ch) => t + ch.charCodeAt(0), 0);
  const est = sk + ((h % 5) - 2) * c.fuzz / 3;
  return `~${Math.max(1, Math.round(est - 1))}-${Math.min(20, Math.round(est + 1))}`;
}
// Clients actuels repérés par un recruteur
const scoutFinds = (sid) => E.clients(S).filter((p) => p.mand?.scout === sid).sort((a, b) => b.ab - a.ab);
function relLabel(r = 0) { return r >= 40 ? '<span class="pos">excellente</span>' : r >= 15 ? 'bonne' : r > -10 ? 'neutre' : '<span class="neg">tendue</span>'; }
// Ce qu'un directeur peut décider seul (le reste vous est transmis avec son analyse)
function valLine(who) {
  const h = who === 'coo' ? ORG.coo(S) : ORG.holder(S, who);
  if (!h) return '';
  const v = ORG.valueOf(S, who, 12); const cost = h.sal * Math.min(12, Math.max(1, Math.round((S.week - (h.promoted ?? h.hired ?? 0)) / 4.33)));
  return `Rapporté sur 12 mois : <b class="${v >= cost ? 'pos' : ''}">${money(v)}</b> pour ${money(cost)} de salaire.`;
}
function authBlock(key, scope, sp = null) {
  const types = Object.entries(DECISIONS).filter(([, d]) => (scope === 'coo' ? d.scope === 'div' || d.scope === 'coo' : d.scope === scope) && (!d.combat || !sp || SPORTS[sp].combat));
  const on = types.filter(([t]) => ORG.canDecide(S, key, t)).length;
  return `<details class="auth"><summary class="small"><b>Ce qu'il décide seul</b> · ${on}/${types.length} type(s) de dossiers — le reste vous est transmis, analysé et négocié</summary>
    <div class="list" style="margin-top:6px">${types.map(([t, d]) => { const v = ORG.canDecide(S, key, t); return `<div class="item" data-act="toggleAuth" data-a="${key}|${t}"><div class="av">${v ? '✅' : '📨'}</div><div class="t"><b>${d.name}</b><small class="wrap">${v ? 'Il décide seul' : 'Il analyse, négocie et vous transmet'} · ${d.desc}</small></div></div>`; }).join('')}</div></details>`;
}
function staffItem(s) {
  const cl = s.role === 'agent' ? `note ${staffSkill(s).toFixed(1)} · ${E.agentClients(S, s.id).length}/${E.agentCapacity(s)} clients` : s.role === 'scout' || s.role === 'analyst' ? `note ${staffSkill(s).toFixed(1)} · ${scoutFinds(s.id).length} recrue(s) au club` : `compétence ${staffSkill(s).toFixed(1)}/20`;
  const ct = s.ct?.t === 'stage' ? '<span class="pill info">stage</span>' : s.ct?.t === 'cdd' ? `<span class="pill ${s.ct.end - S.week <= 10 ? 'bad' : ''}">CDD → ${fmtDate(s.ct.end)}</span>` : '';
  return `<div class="item" data-act="push" data-a="staffd:${s.id}"><div class="av">${ROLES[s.role].icon}<span class="fl">${flag(s.nat)}</span></div>
    <div class="t"><b>${esc(s.n)}${s.course ? ' 🎓' : ''}</b><small>${s.post ? `<b>${esc(ORG.postLabel(s.post))}</b> · ` : ROLES[s.role].exec ? '<span class="neg">sans affectation</span> · ' : ''}${s.level} · ${s.lic.map((l) => SPORTS[l].icon).join('')} · ${cl} ${ct}</small></div>
    <div class="r"><b class="${s.mor < 35 ? 'neg' : ''}">${s.mor < 35 ? '😟' : s.mor > 70 ? '😀' : '🙂'} ${Math.round(s.mor)}</b><small>${s.role === 'agent' && !s.sal ? `${pct(s.share)} comm.` : `${money(s.sal)}/m`}</small></div></div>`;
}
function attrRows(s, fuzzy) {
  const keys = ['neg', 'net', 'det', 'rig', 'rel', 'lead', 'amb', 'loy'];
  return keys.map((k) => {
    const v = s.a[k];
    const f = fuzzy ? s.fuzz : 0;
    const lo = clamp(v - f, 1, 20), hi = clamp(v + f, 1, 20);
    return `<div class="attr"><span class="muted">${ATTRS[k]}</span><div class="bar"><i style="width:${(fuzzy ? (lo + hi) / 2 : v) * 5}%"></i></div><b class="right">${fuzzy && f ? `${lo}-${hi}` : v}</b></div>`;
  }).join('');
}
function newsList(items) {
  if (!items.length) return `<div class="card empty">Rien pour l'instant.</div>`;
  return `<div class="list">${items.map((n) => `<div class="news ${n.type}" ${n.ref && S.players[n.ref] ? `data-act="push" data-a="player:${n.ref}" style="cursor:pointer"` : ''}><span class="w">${weekLabel(n.w)}</span><span class="tx">${esc(n.text)}</span></div>`).join('')}</div>`;
}
function commBlock(lines, id = '') {
  if (!lines.length) return '';
  return `<div class="comm" ${id ? `id="${id}"` : ''}>${lines.map((l) => `<div class="cl"><span>${esc(l.label)}</span><b>${money(l.total)}${l.per}</b></div>
    <div class="cs">🏢 Agence <b>${money(l.agency)}${l.per}</b>${l.agentName ? ` · 🤝 ${esc(l.agentName)} <b>${money(l.agent)}${l.per}</b> (${pct(l.share)})` : ' · aucun agent référent'}</div>`).join('')}</div>`;
}
// Statistiques de la saison selon le sport
function seasonStats(p) {
  const st = p.st; const avg = st.m ? (st.r / st.m).toFixed(2) : '—';
  const kv = (l, v) => `<div class="kv"><small>${l}</small><b>${v}</b></div>`;
  const last = kv('Dernier match', p.lastRating ? p.lastRating.toFixed(1) : '—');
  switch (p.sp) {
    case 'foot': return kv('Matchs', st.m) + kv('Buts / passes', `${st.g} / ${st.a}`) + kv('Note moyenne', avg) + last;
    case 'bask': return kv('Matchs', st.m) + kv('Points / match', st.m ? (st.pts / st.m).toFixed(1) : '—') + kv('Note moyenne', avg) + last;
    case 'nfl': {
      const def = ['DL', 'LB', 'CB', 'S'].includes(p.pos);
      return kv('Matchs', st.m) + (def ? kv(p.pos === 'CB' || p.pos === 'S' ? 'Interceptions' : 'Sacks', st.a) : p.pos === 'K' ? kv('Points marqués', st.pts) : kv('Yards / touchdowns', `${st.pts} / ${st.g}`)) + kv('Note moyenne', avg) + last;
    }
    case 'mlb': {
      if (p.pos === 'SP' || p.pos === 'RP') return kv('Matchs', st.m) + kv('Retraits sur prises', st.pts) + kv(p.pos === 'SP' ? 'Victoires' : 'Sauvetages', p.pos === 'SP' ? st.g : st.a) + kv('Note moyenne', avg);
      return kv('Matchs', st.m) + kv('Coups sûrs', st.pts) + kv('Home runs / points produits', `${st.g} / ${st.a}`) + kv('Note moyenne', avg);
    }
    case 'auto': return kv('Courses', st.m) + kv('Victoires / podiums', `${st.g} / ${st.a}`) + kv('Points', st.pts) + kv('Dernière course', p.lastPos ? `${p.lastPos}e` : st.m ? 'abandon' : '—');
    case 'tennis': return kv('Matchs joués', st.m) + kv('Matchs gagnés', st.g) + kv('Titres', st.a) + kv('Gains', money(st.e || 0));
    default: return kv('Combats', st.m) + kv('Victoires (dont KO)', `${st.g} (${st.a})`) + kv('Bilan en carrière', IND.recText(p)) + kv('Bourses', money(st.e || 0));
  }
}
const HIST_COLS = {
  foot: [['B', (h) => h.g], ['Pd', (h) => h.a]],
  bask: [['Pts/m', (h) => (h.m ? (h.pts / h.m).toFixed(1) : '—')]],
  nfl: [['Yds', (h) => h.pts], ['TD', (h) => h.g], ['Sk/Int', (h) => h.a]],
  mlb: [['CS/K', (h) => h.pts], ['HR/V', (h) => h.g], ['PP/Sv', (h) => h.a]],
  auto: [['V', (h) => h.g], ['Pod.', (h) => h.a], ['Pts', (h) => h.pts]],
  tennis: [['V', (h) => h.g], ['Titres', (h) => h.a], ['Gains', (h) => money(h.e || 0)]],
  boxe: [['V', (h) => h.g], ['KO', (h) => h.a], ['Bourses', (h) => money(h.e || 0)]],
};
HIST_COLS.mma = HIST_COLS.boxe;
function historyBlock(p) {
  const rows = (p.hist || []).slice().reverse();
  const cy = SPORTS[p.sp].cy != null;
  const cur = { s: cy ? SE.cyYear(p.sp, S.week) : Number(seasonLabel(S.week).slice(0, 4)), y: cy ? 1 : 0, c: p.club, lg: p.lg, m: p.st.m, g: p.st.g, a: p.st.a, r: p.st.r, pts: p.st.pts, e: p.st.e, cap: p.capsS || 0, f: p.inFee, now: true };
  const all = (p.club || cur.m || p.ind) ? [cur, ...rows] : rows;
  let html = sec('Historique saison par saison');
  if (!all.length) return html + '<div class="card small muted">Pas encore d\'historique.</div>';
  const cols = HIST_COLS[p.sp];
  const rated = !p.ind;
  const team = (h) => (h.c ? esc(S.clubs[h.c]?.name || '?') : h.lg ? esc(leagueById[h.lg]?.name || h.lg) : p.sp === 'auto' ? 'Sans volant' : 'Sans club');
  html += `<div class="card" style="padding:6px 10px;overflow-x:auto"><table class="tbl"><tr><th>Saison</th><th style="text-align:left">${p.ind ? 'Circuit' : p.sp === 'auto' ? 'Écurie' : 'Club'}</th><th>${p.ind ? (SPORTS[p.sp].combat ? 'C' : 'MJ') : p.sp === 'auto' ? 'GP' : 'MJ'}</th>${cols.map(([l]) => `<th>${l}</th>`).join('')}${rated ? '<th>Note</th>' : ''}${p.sp === 'foot' || p.sp === 'bask' ? '<th>Sél.</th>' : ''}</tr>
    ${all.map((h) => `<tr ${h.c ? `class="tap" data-act="push" data-a="club:${h.c}"` : ''}><td>${h.y || cy ? String(h.s) : `${String(h.s).slice(2)}-${String(h.s + 1).slice(2)}`}${h.now ? '*' : ''}</td><td class="c">${team(h)}${h.f != null && h.c ? ` <span class="pill ${h.f > 0 ? 'gold' : ''}" style="font-size:10px;padding:1px 5px">${h.f > 0 ? money(h.f) : h.f < 0 ? 'échange' : 'libre'}</span>` : ''}</td><td>${h.m}</td>${cols.map(([, f]) => `<td>${f(h)}</td>`).join('')}${rated ? `<td>${h.m ? (h.r / h.m).toFixed(1) : '—'}</td>` : ''}${p.sp === 'foot' || p.sp === 'bask' ? `<td>${h.cap || ''}</td>` : ''}</tr>`).join('')}
  </table><div class="small muted" style="margin:6px 0 2px">* saison en cours.${p.sp === 'foot' || p.sp === 'bask' ? ' Sél. = matchs avec la sélection.' : ''}</div></div>`;
  if (p.intl?.caps) html += `<div class="card small">🌍 <b>${NAT_LABEL[p.nat] || p.nat}</b> : ${p.intl.caps} sélection(s)${p.sp === 'foot' ? `, ${p.intl.g} but(s)` : ''} depuis le début de la partie. Dernière convocation : ${fmtDate(p.intl.last)}.</div>`;
  if (p.titles?.length) html += `<div class="card small">🏆 <b>Palmarès</b> : ${p.titles.slice(-30).map(esc).join(' · ')}</div>`;
  return html;
}
function calRow(e, sport) {
  const wy = weekOfYear(S.week);
  const st = wy > e.to ? 'past' : wy >= e.from ? 'now' : '';
  return `<div class="cal ${st}"><span class="ic">${e.ic}</span><div class="t"><b>${e.name}</b><small>${e.desc || ''}</small></div><div class="d">${SE.eventDates(S, e).label}${st === 'now' ? '<br><span class="pill gold">en cours</span>' : st === 'past' ? '<br>terminé' : ''}</div></div>`;
}
function negoSheet(aid) {
  const a = S.approvals.find((x) => x.id === aid);
  if (!a || !a.neg) { closeSheet(); render(); return; }
  const N = a.neg; const p = S.players[a.data.pid];
  const party = E.negoParty(S, a);
  negUI = { aid, ask: {} };
  const info = { fee: ['Indemnité de transfert', 10000], sal: ['Salaire annuel du joueur', 1000], amt: ['Montant annuel du contrat', 1000], purse: ['Bourse du combat', 1000], bonus: ['Prime de signature', 1000], years: ['Durée du contrat', 1] };
  const ref = a.type === 'fight' ? `Bourse habituelle à son niveau : <b>${money(fightPurse(p))}</b>${a.data.title ? ' · combat pour le titre' : ''}` : a.type === 'transfer' ? `Valeur marchande : <b>${money(p.val)}</b> · salaire actuel : <b>${money(p.sal)}</b>/an` : a.type === 'sponsor' ? `Notre commission : ${pct(S.agency.comm.sponsor)}` : p ? `Salaire actuel : <b>${p.sal ? money(p.sal) + '/an' : 'aucun'}</b>` : '';
  const sliders = Object.keys(N.cur).map((k) => {
    const cur = N.cur[k];
    const yrs = k === 'years';
    const max = yrs ? Math.max(5, cur) : Math.max(cur * 1.6, k === 'fee' ? (p?.val || 0) * 1.5 : 0);
    const spons = a.type === 'sponsor';
    const v = yrs ? (spons ? Math.min(5, cur + 1) : cur) : Math.round(cur * 1.1 / info[k][1]) * info[k][1];
    negUI.ask[k] = v;
    const yHint = spons ? 'un engagement plus long sécurise vos commissions'
      : p && p.age >= 31 ? 'à son âge, un contrat long le met à l\'abri ; le club préfère court'
      : p && p.age <= 24 ? 'plus court : il pourra rebondir plus vite ; plus long : sécurité et commissions'
      : 'plus long : sécurité et commissions ; plus court : libre plus tôt';
    return `<div class="negk"><span>${info[k][0]}</span><b id="nv-${k}">${negFmt(k, v)}</b></div>
      <input type="range" min="${yrs && !spons ? 1 : cur}" max="${Math.round(max)}" step="${info[k][1]}" value="${v}" data-in="neg:${k}">
      <div class="small muted">Leur offre : ${negFmt(k, cur)} · ${yrs ? yHint : `demander +${pct(0.1)} par défaut`}</div>`;
  }).join('');
  sheet(`<h2>🤝 Négociation avec ${esc(party)}</h2>
    <div class="small muted">${p ? `${esc(p.n)} · ` : ''}${ref}</div>
    <div class="nlog">${N.log.map((l) => `<div>${esc(l)}</div>`).join('')}</div>
    ${N.last ? '<div class="small neg" style="margin-bottom:6px">⚠️ C\'est leur dernière offre : une nouvelle demande au-dessus risque de tout faire capoter.</div>' : '<div class="small muted">Demandez plus et voyez leur réaction. Trop gourmand ou trop insistant : ils quittent la table.</div>'}
    ${sliders}
    <div class="small muted" style="margin-top:10px">Si ${a.type === 'sponsor' ? 'la marque' : a.type === 'fight' ? 'le promoteur' : 'le club'} accepte cette demande :</div>
    ${commBlock(E.commPreview(S, a.type, p, { ...a.data, ...negUI.ask }), 'nego-comm')}
    <div class="btns">${btn('📤 Proposer', 'negoSend', aid, 'primary')}${btn(`✅ Accepter leur offre`, 'negoAccept', aid)}</div>
    <div class="btns">${btn('Plus tard', 'closeSheet', '', 'ghost')}${btn('Refuser l\'offre', 'negoRefuse', aid, 'danger')}</div>`);
}
const negFmt = (k, v) => (k === 'years' ? `${v} an${v > 1 ? 's' : ''}` : money(v));
let negUI = { aid: null, ask: {} };
let invAmt = 0;
let divAmt = 0;
let loanAmt = 0;
const huntUI = { roles: [], sports: [] };
const ctUI = { sid: null, type: 'cdd', sal: 0, share: 0 };
const ctChance = () => { const s = S.staff[ctUI.sid]; const el = document.getElementById('ct-ch'); if (s && el) el.innerHTML = `Chance qu'il accepte : <b>${Math.round(ORG.acceptChance(S, s, ctUI, ctUI.type) * 100)} %</b>`; };

function apprCard(a) {
  const p = a.data.pid ? S.players[a.data.pid] : null;
  const dl = a.exp - S.week;
  return `<div class="card appr ${a.urgent ? 'urgent' : ''}">
    <div class="hd"><span class="ic">${a.icon}</span><div class="grow"><b>${esc(a.title)}</b><div class="small muted">${esc(a.sub || '')} · ${dl <= 0 ? '<span class="neg">dernière semaine</span>' : `${dl} sem. pour décider`}</div></div>
    ${p ? `<button class="link" data-act="push" data-a="player:${p.id}">Fiche ›</button>` : ''}</div>
    <p>${esc(a.body)}</p>
    ${(() => { const o = E.playerOpinion(S, a); return o ? `<div class="opinion">${o.icon} <b>Avis de ${esc(p.n.split(' ').slice(-1)[0])}</b> : <b class="${o.cls}">${o.label}</b>${o.why.length ? ` <span class="muted">(${esc(o.why.join(', '))})</span>` : ''}</div>` : ''; })()}
    ${(() => { const x = AN.offerAnalysis(S, a); return x ? `<details class="ana" open><summary class="small">📊 Analyse de ${esc(x.who)} (analyste)${x.verdict ? ` : <b>${esc(x.verdict)}</b>` : ''}</summary><div class="small muted" style="margin-top:4px">${x.lines.map((l) => esc(l)).join('<br>')}</div></details>` : ''; })()}
    ${a.direct ? `<div class="small" style="margin:-4px 0 6px">📞 <b>${esc(a.direct)}</b> s'adresse directement à vous.</div>` : ''}
    ${a.preneg ? `<div class="small" style="margin:-4px 0 6px">🤝 <b>${esc(a.preneg.who)}</b> a déjà négocié : ${esc(a.preneg.before)} → <b class="pos">${esc(a.preneg.after)}</b>${a.preneg.gain > 0 ? ` (+${money(a.preneg.gain)} pour l'agence)` : ''}. Vous pouvez encore tenter de faire mieux vous-même.</div>` : ''}
    ${a.ana ? `<details class="ana"${a.type === 'report' || a.type === 'transfer' ? ' open' : ''}><summary class="small">🗂️ Analyse de ${esc(a.ana.who)} (${esc(a.ana.post.toLowerCase())}) : <b>${esc(a.ana.label)}</b> — ${esc(a.ana.verdict)}</summary><div class="small muted" style="margin-top:4px">${a.ana.lines.map((l) => esc(l)).join('<br>')}</div></details>` : ''}
    ${commBlock(E.commPreview(S, a.type, p, a.neg ? { ...a.data, ...a.neg.cur } : a.data))}
    ${a.neg ? `<div class="small" style="margin:-4px 0 6px"><b>Négociation en cours</b> · offre actuelle : ${esc(E.negoText(a, a.neg.cur))}${a.neg.last ? ' (dernière offre)' : ''}</div>` : ''}
    <div class="btns">${a.neg ? btn('🤝 Reprendre la négociation', 'negoOpen', a.id, 'primary') : ''}${a.type === 'report' && S.players[a.data.pid] && S.players[a.data.pid].ag !== 'P' && !S.pitches.some((x) => x.pid === a.data.pid) ? btn('👤 Choisir l\'agent', 'pitchPick', a.data.pid) : ''}${a.options.filter((o) => !(a.neg && o.k === 'boss')).map((o) => btn(o.label, 'appr', `${a.id}|${o.k}`, o.style, (o.ap && S.boss.ap < o.ap) || S.boss.vacation > 0)).join('')}</div>
    ${S.boss.vacation > 0 ? '<div class="small muted" style="margin-top:6px">🌴 Vous êtes en vacances : le dossier attendra ou recevra la décision par défaut.</div>' : ''}
  </div>`;
}

// ---------- Actions ----------
// Navigation : on mémorise la position de défilement de chaque page pour y revenir avec « Retour »
function push(v, a) {
  const top = nav.stack[nav.stack.length - 1];
  if (top) top.y = window.scrollY; else nav.y = window.scrollY;
  nav.stack.push({ v, a }); render(); window.scrollTo(0, 0);
}
function restoreY(y) {
  if (!y) { window.scrollTo(0, 0); return; }
  window.scrollTo(0, y);
  requestAnimationFrame(() => { if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y); });
  setTimeout(() => { if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y); }, 120); // images chargées entre-temps
}
const A = {
  tab(t) { nav = { tab: t, stack: [] }; render(); window.scrollTo(0, 0); },
  push(arg) { const [v, a] = arg.split(':'); push(v, a); },
  back() { nav.stack.pop(); render(); const top = nav.stack[nav.stack.length - 1]; restoreY(top ? top.y : nav.y); },
  closeSheet,
  f(arg) { const [k, v] = arg.split(':'); if (k === 'hire') huntUI.init = false; F[k] = v === 'true' ? true : v === 'false' ? false : v; render(); },
  hideTip() { S.tutorial = false; render(); },

  // Titre & setup
  newGame() {
    const free = [1, 2, 3].find((n) => !store.get(KEY(n)));
    slot = free || 1;
    if (!free) { confirmSheet('Emplacements pleins', 'La partie de l\'emplacement 1 sera écrasée.', 'newGameForce', '', 'Écraser', 'danger'); return; }
    A.newGameForce();
  },
  newGameForce() { closeSheet(); setup = { step: 0, name: '', slogan: 'Des carrières, pas des contrats.', boss: '', icon: '🦁', color: '#10b981', city: 'lome', sport: 'foot', difficulty: 'moyen', currency: 'EUR' }; render(); },
  async load(n) { const s = await loadSlot(Number(n)); if (!s) return toast('Sauvegarde illisible.'); S = E.migrate(s); slot = Number(n); nav = { tab: 'dash', stack: [] }; render(); },
  sIcon(i) { setup.icon = i; render(); },
  sColor(c) { setup.color = c; render(); },
  sCity(c) { setup.city = c; render(); },
  sSport(s) { setup.sport = s; render(); },
  sDiff(d) { setup.difficulty = d; render(); },
  sPrev() { if (setup.step === 0) { setup = null; } else setup.step--; render(); window.scrollTo(0, 0); },
  sNext() { if (setup.step === 0 && !setup.name.trim()) return toast('Donnez un nom à votre agence.'); setup.step++; render(); window.scrollTo(0, 0); },
  sGo() {
    app().innerHTML = '<div class="title"><div class="tag">CRÉATION DU MONDE</div><div class="rule"></div><h1>Génération des ligues, clubs et joueurs…</h1></div>';
    setTimeout(() => {
      S = E.migrate(newGame({ ...setup, name: setup.name.trim(), boss: setup.boss.trim() || 'Le Patron' }));
      setup = null; nav = { tab: 'dash', stack: [] };
      E.addNews(S, `🎉 ${S.agency.name} ouvre ses portes à ${E.city(S).name}. Le mercato d'été bat son plein.`, 'good');
      E.refreshMarket(S, 'free');
      save(); render();
    }, 30);
  },
  quit() { save(); S = null; setup = null; render(); },
  askDelete() { confirmSheet('Supprimer la partie ?', 'Cette action est définitive.', 'doDelete', '', 'Supprimer', 'danger'); },
  doDelete() { closeSheet(); store.del(KEY(slot)); store.del(META(slot)); S = null; render(); },
  saveNow() { save(); toast('Partie sauvegardée.'); },
  async copySave() {
    try { await navigator.clipboard.writeText(JSON.stringify(S)); toast('Sauvegarde copiée dans le presse-papiers.'); }
    catch { toast('Copie refusée par le navigateur.'); }
  },
  export() {
    const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${S.agency.name.replace(/\W+/g, '_')}_S${S.week}.json`; a.click();
  },
  import() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => { try { const s = JSON.parse(await inp.files[0].text()); if (!s.agency || !s.players) throw 0; S = E.migrate(s); save(); nav = { tab: 'dash', stack: [] }; render(); toast('Partie importée.'); } catch { toast('Fichier invalide.'); } };
    inp.click();
  },

  // Semaine
  continue() {
    const urgent = S.approvals.filter((a) => a.exp <= S.week).length;
    const log = E.advanceWeek(S) || [];
    save();
    render();
    if (S.gameOver) return;
    const items = log.slice(0, 14);
    const newAppr = S.approvals.filter((a) => a.w === S.week).length;
    const newMsg = (S.inbox || []).filter((m) => m.w === S.week && !m.read).length;
    sheet(`<h2>Semaine du ${fmtDate(S.week)}</h2>
      ${urgent ? `<div class="small muted">${urgent} dossier(s) ont reçu la décision par défaut.</div>` : ''}
      <div class="list" style="margin-top:10px">${items.length ? items.map((n) => `<div class="news ${n.type}"><span class="tx">${esc(n.text)}</span></div>`).join('') : '<div class="news"><span class="tx muted">Semaine calme.</span></div>'}</div>
      <div class="btns">${newAppr ? btn(`📥 ${newAppr} dossier(s) à décider`, 'goAppr', 'todo', 'primary') : ''}${newMsg ? btn(`✉️ ${newMsg} message(s)`, 'goAppr', 'msg', newAppr ? '' : 'primary') : ''}${btn('OK', 'closeSheet', '', newAppr || newMsg ? 'ghost' : 'primary')}</div>`);
  },
  goAppr(box) { closeSheet(); F.box = box || 'todo'; A.tab('appr'); },
  openMsg(id) {
    const m = (S.inbox || []).find((x) => x.id === id); if (!m) return;
    m.read = true; save(); render();
    const p = m.ref ? S.players[m.ref] : null;
    sheet(`<h2>✉️ Message · ${fmtDate(m.w)}</h2><p>${esc(m.text)}</p>
      ${m.det?.length ? `<div class="comm">${m.det.map((t) => `<div class="cs">${esc(t)}</div>`).join('')}</div>` : ''}
      ${p ? `<div class="list" style="margin-top:10px">${playerItem(p)}</div>` : ''}
      <div class="btns">${p ? btn('Voir la fiche du joueur', 'msgPlayer', p.id, 'primary') : ''}${btn('Fermer', 'closeSheet', '', p ? 'ghost' : 'primary')}</div>`);
  },
  msgPlayer(pid) { closeSheet(); push('player', pid); },
  readAll() { for (const m of S.inbox || []) m.read = true; save(); render(); },
  appr(arg) {
    const [id, k] = arg.split('|');
    if (k === 'boss') return A.negoOpen(id);
    const r = E.resolveApproval(S, id, k);
    toast(r.msg); save();
    if (r.open) { const [v, x] = r.open.split(':'); push(v, x); } else render();
  },
  negoOpen(id) {
    const r = E.negoStart(S, id);
    if (!r.ok) return toast(r.msg);
    save(); render(); negoSheet(id);
  },
  negoSend(id) {
    const r = E.negoPropose(S, id, { ...negUI.ask });
    save(); render();
    if (r.done) { closeSheet(); toast(r.msg); } else negoSheet(id);
  },
  negoAccept(id) { const r = E.negoAccept(S, id); closeSheet(); save(); render(); toast(r.msg); },
  negoRefuse(id) { closeSheet(); const r = E.resolveApproval(S, id, 'refuse'); save(); render(); toast(r.msg); },
  visitClub(cid) { toast(E.agentVisit(S, cid)); save(); render(); },
  offerPick(pid) {
    const p = S.players[pid];
    const lgs = LEAGUES.filter((l) => l.sport === p.sp);
    if (!F.oLeague || !lgs.some((l) => l.id === F.oLeague)) F.oLeague = lgs[0].id;
    const clubs = Object.values(S.clubs).filter((c) => c.lg === F.oLeague && c.id !== p.club).sort((a, b) => b.rep - a.rep);
    sheet(`<h2>📨 Proposer ${esc(p.n)}</h2><div class="small muted">Votre agent présente le joueur au club. Réponse sous 1 à 2 semaines ; si le club est intéressé, une offre arrive dans vos dossiers.</div>
      <div class="chips" style="margin-top:8px">${lgs.map((l) => `<button class="chip ${F.oLeague === l.id ? 'on' : ''}" data-act="offerLeague" data-a="${pid}|${l.id}">${esc(l.name)}</button>`).join('')}</div>
      <div class="list">${clubs.map((c) => { const err = E.offerCheck(S, p, c); const ch = Math.round(E.offerChance(S, p, c) * 100); return `<div class="item" ${err ? '' : `data-act="doOffer" data-a="${pid}|${c.id}"`} style="${err ? 'opacity:.55' : ''}"><div class="av">${SPORTS[p.sp].icon}</div><div class="t"><b>${esc(c.name)}</b><small>prestige ${c.rep} · relation ${Math.round(c.rel || 0)}${err ? ` · ${esc(err)}` : ''}</small></div><div class="r"><b>${ch} %</b><small>intérêt</small></div></div>`; }).join('')}</div>`);
  },
  offerLeague(arg) { const [pid, lg] = arg.split('|'); F.oLeague = lg; A.offerPick(pid); },
  doOffer(arg) { const [pid, cid] = arg.split('|'); closeSheet(); toast(E.offerPlayer(S, pid, cid)); save(); render(); },
  offerClub(cid) {
    const c = S.clubs[cid];
    const cl = E.clients(S, leagueById[c.lg].sport).filter((p) => p.club !== cid);
    sheet(`<h2>📨 Proposer un client à ${esc(c.name)}</h2><div class="list">${cl.map((p) => { const err = E.offerCheck(S, p, c); return `<div class="item" ${err ? '' : `data-act="doOffer" data-a="${p.id}|${cid}"`} style="${err ? 'opacity:.55' : ''}"><div class="av">${SPORTS[p.sp].icon}</div><div class="t"><b>${esc(p.n)}</b><small>${p.age} ans · niveau ${p.ab} · ${E.clubOf(S, p) ? esc(E.clubOf(S, p).name) : 'libre'}${err ? ` · ${esc(err)}` : ''}</small></div><div class="r"><b>${Math.round(E.offerChance(S, p, c) * 100)} %</b><small>intérêt</small></div></div>`; }).join('') || '<div class="empty">Aucun client dans ce sport.</div>'}</div>`);
  },
  teamMeeting() { toast(E.bossTeamMeeting(S)); render(); },
  sponsorSearch(pid) { toast(E.sponsorSearch(S, pid)); save(); render(); },
  meetClient(pid) { toast(E.bossMeetClient(S, pid)); render(); },
  clubLunch(cid) { toast(E.bossClubLunch(S, cid)); render(); },
  joinPitch(pid) { toast(E.bossJoinPitch(S, pid)); render(); },
  toggleMove(pid) {
    const p = S.players[pid];
    if (!p.wantsMove && E.transferLocked(S, p)) return toast(`${p.n} vient d'arriver dans son club : il doit y finir la saison. Transfert possible à partir du ${E.unlockLabel(S, p)}.`);
    p.wantsMove = !p.wantsMove;
    if (p.wantsMove) { const c = E.clubOf(S, p); c.rel = clamp((c.rel || 0) - 4, -50, 100); }
    toast(p.wantsMove ? (E.isWindowOpen(S, 'foot') ? 'Le joueur est placé sur le marché. Les offres vont arriver.' : 'Le joueur sera proposé aux clubs à la prochaine fenêtre de transferts.') : 'Le joueur n\'est plus sur le marché.');
    render();
  },
  askRelease(pid) { confirmSheet('Rompre le mandat ?', `${esc(S.players[pid].n)} quittera l'agence. Vous perdrez toutes les commissions futures.`, 'doRelease', pid, 'Rompre', 'danger'); },
  doRelease(pid) { closeSheet(); E.releaseClient(S, S.players[pid], 'Mandat rompu par l\'agence.'); nav.stack.pop(); render(); },
  pickAgent(pid) {
    const p = S.players[pid];
    const ags = E.staffList(S, 'agent').filter((s) => s.lic.includes(p.sp));
    sheet(`<h2>Agent référent de ${esc(p.n)}</h2><div class="list">${ags.map((s) => `<div class="item" data-act="setAgent" data-a="${pid}|${s.id}"><div class="av">🤝</div><div class="t"><b>${esc(s.n)}${p.mand.agent === s.id ? ' ✔︎' : ''}</b><small>${E.agentClients(S, s.id).length}/${E.agentCapacity(s)} clients · négo ${s.a.neg} · relationnel ${s.a.rel}</small></div></div>`).join('') || '<div class="empty">Aucun agent licencié dans ce sport.</div>'}</div>`);
  },
  setAgent(arg) { const [pid, sid] = arg.split('|'); const p = S.players[pid]; if (p.mand.agent !== sid) { p.mand.agent = sid; p.sat = clamp(p.sat - 2, 0, 100); } closeSheet(); toast('Agent référent modifié.'); render(); },
  scoutReq(pid) {
    const p = S.players[pid];
    const list = E.staffList(S, 'scout').sort((a, b) => b.lic.includes(p.sp) - a.lic.includes(p.sp) || b.a.det - a.a.det);
    if (!list.length) return toast('Aucun recruteur.');
    sheet(`<h2>🔭 Superviser ${esc(p.n)}</h2><div class="small muted" style="margin-bottom:8px">Choisissez le recruteur à envoyer. Plus son sens du détail est élevé, plus le rapport sera précis (fourchette de niveau et de potentiel plus serrée).</div><div class="list">${list.map((s) => {
      const lic = s.lic.includes(p.sp);
      const busy = (S.scoutRequests || []).filter((r) => r.scout === s.id).length;
      const width = Math.max(0, Math.round((22 - s.a.det - (AN.skill(S) / 3)) / 2));
      return `<div class="item" data-act="doScoutReq" data-a="${pid}|${s.id}"><div class="av">🔭<span class="fl">${flag(s.nat)}</span></div><div class="t"><b>${esc(s.n)}</b><small>note ${staffSkill(s).toFixed(1)} · détail ${s.a.det}/20 · ${lic ? `licence ${SPORTS[p.sp].icon}` : '<span class="neg">pas de licence dans ce sport</span>'}${busy ? ` · ${busy} mission(s) en cours` : ''}${s.training ? ' · en formation' : ''}</small></div><div class="r"><b>±${Math.ceil(width / 2)}</b><small>${lic ? '1 semaine' : '2 semaines'}</small></div></div>`;
    }).join('')}</div><div class="small muted">« ±N » : marge d'erreur attendue sur le niveau. Un recruteur sans licence dans ce sport met deux semaines.</div><div class="btns">${btn('Annuler', 'closeSheet', '', 'ghost')}</div>`);
  },
  doScoutReq(arg) {
    const [pid, sid] = arg.split('|'); const scout = S.staff[sid]; const p = S.players[pid];
    if (!scout || !p) return closeSheet();
    const lic = scout.lic.includes(p.sp);
    S.scoutRequests = S.scoutRequests || [];
    S.scoutRequests.push({ pid, scout: scout.id, weeks: lic ? 1 : 2 });
    closeSheet(); save();
    toast(`${scout.n} ira le superviser. Rapport ${lic ? 'la semaine prochaine' : 'dans 2 semaines (pas de licence dans ce sport)'}.`); render();
  },
  pitchPick(pid) {
    const p = S.players[pid];
    const ags = E.staffList(S, 'agent').filter((s) => s.lic.includes(p.sp));
    if (!ags.length) return toast(`Aucun agent licencié en ${SPORTS[p.sp].name}.`);
    sheet(`<h2>Démarcher ${esc(p.n)}</h2><div class="small muted" style="margin-bottom:8px">Choisissez l'agent qui rencontrera le joueur et sa famille.</div><div class="list">${ags.map((s) => {
      const ch = Math.round(E.pitchChance(S, { pid, agent: s.id, boss: false }) * 100);
      return `<div class="item" data-act="doPitch" data-a="${pid}|${s.id}"><div class="av">🤝</div><div class="t"><b>${esc(s.n)}</b><small>${S.pitches.filter((x) => x.agent === s.id).length}/3 démarchages · ${E.agentClients(S, s.id).length}/${E.agentCapacity(s)} clients</small></div><div class="r"><b>${ch} %</b><small>chance</small></div></div>`;
    }).join('')}</div><div class="small muted">Accompagner l'agent (1 PA) ajoute environ 15 points de chance.</div>`);
  },
  doPitch(arg) { const [pid, sid] = arg.split('|'); const r = E.startPitch(S, pid, sid); closeSheet(); toast(r.msg); render(); },
  cand(cid) {
    const c = S.market.find((x) => x.id === cid);
    if (!c) return;
    sheet(`<h2>${ROLES[c.role].icon} ${esc(c.n)}</h2><div class="muted small">${flag(c.nat)} ${ROLES[c.role].name} ${c.level} · ${c.age} ans · ${c.lic.map((l) => `licence ${SPORTS[l].name}`).join(', ') || 'pas de licence requise'}</div>
      <div class="card" style="margin-top:10px"><div class="row"><div class="grow"><b>Note globale</b></div><b>${candNote(c)}/20</b></div>${attrRows(c, !c.interviewed)}</div>
      <div class="grid2">${c.role === 'agent' && !c.sal ? `<div class="kv"><small>Rémunération</small><b>Commission seule</b></div>` : `<div class="kv"><small>Salaire demandé</small><b>${money(c.sal)}/mois</b></div>`}${c.role === 'agent' ? `<div class="kv"><small>Part des commissions</small><b>${pct(c.share)}</b></div>` : ''}${c.prime ? `<div class="kv"><small>Prime d'arrivée</small><b>${money(c.prime)}</b></div>` : ''}${c.from ? `<div class="kv"><small>Indemnité à ${esc(c.from)}</small><b>${money(c.buyout)}</b></div>` : ''}</div>
      ${c.from ? `<div class="small" style="margin-top:6px">🤝 En poste chez ${esc(c.from)} : pour le débaucher, l'agence paie une indemnité de libération.</div>` : ''}
      <div class="small muted" style="margin-top:8px">Contrat : ${c.ct?.t === 'cdd' ? `CDD de ${Math.round((c.ct.len || 104) / 52)} ans, renouvelable` : c.ct?.t === 'stage' ? 'stage de 6 mois, à la fin vous pourrez lui proposer un contrat' : 'CDI'}. ${ROLES[c.role].exec ? `Cadre dirigeant : il prendra un poste vacant de ${ROLES[c.role].name.toLowerCase()} s'il y en a un.` : ''}<br>Frais d'embauche : ${money(E.hireCost(c))}${c.role === 'agent' && c.ct?.t !== 'stage' ? " (aucun salaire fixe ensuite : il touche sa part des commissions)" : ''}. ${!c.interviewed ? 'Les compétences sont estimées tant que vous ne l\'avez pas reçu en entretien.' : ''}</div>
      <div class="btns">${!c.interviewed ? btn('🗣️ Entretien (1 PA)', 'interview', cid, '', S.boss.ap < 1) : ''}${btn('Embaucher', 'hire', cid, 'primary')}</div>`);
  },
  interview(cid) { toast(E.bossInterview(S, cid)); render(); A.cand(cid); },
  hire(cid) { closeSheet(); toast(E.hireStaff(S, cid)); render(); },
  // Chasseur de têtes : choix de plusieurs postes et de plusieurs sports
  hunter() {
    if (!huntUI.init) { huntUI.init = true; huntUI.roles = F.hire && F.hire !== 'all' ? [F.hire] : ['agent']; }
    huntUI.sports = huntUI.sports.filter((x) => SPORT_IDS.includes(x));
    if (!huntUI.sports.length) huntUI.sports = S.agency.divisions.slice(0, 1);
    const R = huntUI.roles; const Sp = huntUI.sports;
    const needLic = R.some((r) => E.LICENSED_ROLES.includes(r));
    const cost = E.HUNTER_COST * R.length;
    const split = (n, k) => Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));
    const preview = R.map((r) => {
      if (!E.LICENSED_ROLES.includes(r)) return `${ROLES[r].icon} ${ROLES[r].plural} : ${E.HUNTER_PER_ROLE} profils`;
      const parts = split(E.HUNTER_PER_ROLE, Math.min(Sp.length, E.HUNTER_PER_ROLE));
      return `${ROLES[r].icon} ${ROLES[r].plural} : ${Sp.slice(0, parts.length).map((sp, i) => `${parts[i]} ${SPORTS[sp].icon}`).join(' · ')}`;
    });
    sheet(`<h2>🎯 Chasseur de têtes</h2><div class="small muted">${money(E.HUNTER_COST)} par poste recherché, ${E.HUNTER_PER_ROLE} profils de haut niveau par poste. Choisissez un ou plusieurs postes.</div>
      <div class="small" style="margin-top:10px"><b>Postes</b></div>
      <div class="chips wrap">${Object.entries(ROLES).map(([k, r]) => `<button class="chip ${R.includes(k) ? 'on' : ''}" data-act="huntRole" data-a="${k}">${r.icon} ${r.plural}</button>`).join('')}</div>
      ${needLic ? `<div class="small"><b>Sports</b> <span class="muted">(pour les agents, recruteurs et directeurs : les ${E.HUNTER_PER_ROLE} profils sont répartis entre les sports choisis, même prix)</span></div>
      <div class="chips wrap">${[...S.agency.divisions, ...SPORT_IDS.filter((x) => !S.agency.divisions.includes(x))].map((sp) => `<button class="chip ${Sp.includes(sp) ? 'on' : ''}" data-act="huntSport" data-a="${sp}">${SPORTS[sp].icon} ${SPORTS[sp].name}</button>`).join('')}</div>` : ''}
      <div class="card small" style="margin-top:8px">${preview.join('<br>')}${needLic && Sp.length > E.HUNTER_PER_ROLE ? `<br><span class="muted">Au-delà de ${E.HUNTER_PER_ROLE} sports, seuls les ${E.HUNTER_PER_ROLE} premiers sont couverts.</span>` : ''}</div>
      <div class="btns">${btn(`Lancer la recherche · ${money(cost)}`, 'doHunt', '', 'primary', !R.length || S.agency.cash < cost)}${btn('Annuler', 'closeSheet', '', 'ghost')}</div>`);
  },
  huntRole(r) { huntUI.roles = huntUI.roles.includes(r) ? huntUI.roles.filter((x) => x !== r) : [...huntUI.roles, r]; A.hunter(); },
  huntSport(sp) { const n = huntUI.sports.includes(sp) ? huntUI.sports.filter((x) => x !== sp) : [...huntUI.sports, sp]; huntUI.sports = n.length ? n : [sp]; A.hunter(); },
  doHunt() {
    const r = E.hunterSearch(S, huntUI.roles, huntUI.sports);
    if (!r.ok) return toast(r.msg);
    closeSheet(); F.hire = huntUI.roles.length === 1 ? huntUI.roles[0] : 'all'; huntUI.init = false;
    save(); toast(r.msg); render();
  },
  askFire(sid) { const s = S.staff[sid]; confirmSheet(s.ct?.t === 'stage' ? 'Arrêter le stage ?' : 'Licencier ?', s.ct?.t === 'stage' ? 'Pas d\'indemnité pour un stage.' : `Indemnités : ${money(ORG.severance(S, s))} (${s.ct?.t === 'cdd' ? 'reste du CDD, plafonné à 6 mois' : ROLES[s.role].exec ? '6 mois pour un cadre dirigeant' : '3 mois de salaire'}). Le reste du staff sera un peu inquiet.`, 'doFire', sid, s.ct?.t === 'stage' ? 'Arrêter' : 'Licencier', 'danger'); },
  doFire(sid) { closeSheet(); toast(E.fireStaff(S, sid)); nav.stack.pop(); render(); },
  train(arg) { const [sid, sp] = arg.split(':'); toast(E.trainLicense(S, sid, sp)); render(); },
  askDivision(sp) { confirmSheet(`Ouvrir la division ${SPORTS[sp].name} ?`, 'Coût : 120 000 €. Il faudra des agents et des recruteurs licenciés dans ce sport.', 'doDivision', sp); },
  doDivision(sp) { closeSheet(); toast(E.openDivision(S, sp)); render(); },
  askOffice(l) { const o = OFFICES[l - 1]; confirmSheet(`Emménager : ${o.name} ?`, `Coût du déménagement : ${money(o.rent * E.city(S).rent * 2)}. Nouveau loyer : ${money(o.rent * E.city(S).rent)}/mois.`, 'doOffice', l); },
  doOffice(l) { closeSheet(); toast(E.moveOffice(S, Number(l))); render(); },
  investSheet(id) {
    const d = INVESTMENTS.find((x) => x.id === id);
    const max = Math.floor(S.boss.cash / 1000) * 1000;
    if (max < d.min) return toast(`Il faut au moins ${money(d.min)} de patrimoine liquide (vous avez ${money(S.boss.cash)}).`);
    invAmt = Math.min(max, Math.max(d.min, Math.round(max / 2 / 1000) * 1000));
    sheet(`<h2>${d.icon} ${d.name}</h2><div class="small muted">${d.desc}<br>Risque : <b>${d.risk}</b>${d.fee ? ` · frais à l'achat ${pct(d.fee, 1)}` : ''}</div>
      <div class="negk"><span>Montant</span><b id="inv-v">${money(invAmt)}</b></div>
      <input type="range" min="${d.min}" max="${max}" step="1000" value="${invAmt}" data-in="invAmt">
      <div class="small muted">Disponible : ${money(S.boss.cash)}</div>
      <div class="btns">${btn('Investir', 'doInvest', id, 'primary')}${btn('Annuler', 'closeSheet', '', 'ghost')}</div>`);
  },
  doInvest(id) { closeSheet(); toast(E.invest(S, id, invAmt)); save(); render(); },
  divest(arg) { const [i, part] = arg.split('|'); toast(E.divest(S, Number(i), Number(part))); save(); render(); },
  askSell(i) { const it = S.boss.items[Number(i)]; const d = PURCHASES.find((x) => x.id === it.id); confirmSheet(`Vendre : ${d.name} ?`, `Prix de revente : ${money(E.itemSalePrice(it))} (cote ${money(it.value)} moins 5 % de frais). Prix d'achat : ${money(it.cost ?? it.value)}. Votre image baissera de ${d.image} points.`, 'sell', String(i), 'Vendre'); },
  buy(id) { toast(E.buyItem(S, id)); render(); },
  accent(k) { S.settings.accent = k; save(); render(); },
  sell(i) { closeSheet(); toast(E.sellItem(S, Number(i))); save(); render(); },
  vacation(id) { toast(E.takeVacation(S, id)); render(); },
  seekFight(pid) { toast(E.requestFight(S, pid)); save(); render(); },

  async forceUpdate() {
    save();
    toast('Mise à jour en cours…');
    try {
      if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
      if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
    } catch (e) { /* rien */ }
    setTimeout(() => location.replace(location.pathname + '?v=' + Date.now()), 400);
  },
  // Organisation
  toggleAuth(arg) { const [k, t] = arg.split('|'); ORG.setAuth(S, k, t, !ORG.canDecide(S, k, t)); save(); render(); const d = document.querySelectorAll('details.auth'); d.forEach((x) => { if (x.innerHTML.includes(`${k}|${t}`)) x.open = true; }); },
  setGoal(arg) { const [sp, g] = arg.split('|'); S.org.goal[sp] = g; save(); render(); },
  setFocus(k) { S.org.mkt.focus = k; save(); render(); },
  readReports() { for (const r of S.org.reports) r.read = true; save(); render(); },
  openReport(id) {
    const r = S.org.reports.find((x) => x.id === id); if (!r) return;
    r.read = true; save(); render();
    sheet(`<h2>${esc(r.title)}</h2><div class="small muted">${esc(S.staff[r.by]?.n || 'Ancien directeur')} · ${fmtDate(r.w)}</div><div class="card small" style="margin-top:10px">${r.lines.map((l) => esc(l)).join('<br>')}</div><div class="btns">${btn('Fermer', 'closeSheet', '', 'ghost')}</div>`);
  },
  askSeminar(k) { confirmSheet(`${VISIONS[k].icon} Vision « ${VISIONS[k].name} » ?`, `${VISIONS[k].desc}<br>Coût de la réunion : ${money(ORG.seminarCost(S))} et 1 PA.`, 'doSeminar', k, 'Tenir la réunion'); },
  doSeminar(k) { closeSheet(); toast(ORG.holdSeminar(S, k)); save(); render(); },
  assignSheet(post) {
    const P = POSTS[ORG.postKind(post)];
    const cands = E.staffList(S).filter((s) => s.post !== post).map((s) => ({ s, sk: ORG.postSkill(s, post), why: ORG.canHold(S, s, post) })).sort((a, b) => (!!a.why - !!b.why) || b.sk - a.sk).slice(0, 12);
    sheet(`<h2>${esc(ORG.postLabel(post))}</h2><div class="small muted">${P.desc}<br>Compétence requise : ${P.req}/20 · management ${P.lead}/20.</div>
      ${sec('Promotion interne')}<div class="list">${cands.map(({ s, sk, why }) => `<div class="item" data-act="${why ? 'push' : 'doAssign'}" data-a="${why ? `staffd:${s.id}` : `${s.id}|${post}`}"><div class="av">${ROLES[s.role].icon}</div><div class="t"><b>${esc(s.n)}</b><small class="wrap">${s.post ? esc(ORG.postLabel(s.post)) : ROLES[s.role].name} · ${why ? `<span class="neg">${esc(why)}</span>` : `compétence pour le poste ${sk.toFixed(1)}/20`}</small></div><div class="r">${why ? '<small>fiche ›</small>' : '<b>Nommer</b>'}</div></div>`).join('') || '<div class="empty">Personne en interne.</div>'}</div>
      <div class="btns">${btn(`📣 Recruter un ${ROLES[P.role].name.toLowerCase()}`, 'hireRole', P.role, 'primary')}${btn('Annuler', 'closeSheet', '', 'ghost')}</div>`);
  },
  hireRole(role) { closeSheet(); F.hire = role; huntUI.init = false; if (!S.market.some((c) => c.role === role)) { const c = E.refreshMarket(S, 'free'); if (!c.some((x) => x.role === role)) toast('Aucun candidat pour ce poste ce mois-ci : essayez le chasseur de têtes ou la promotion interne.'); } push('hire'); },
  doAssign(arg) { closeSheet(); const [sid, post] = arg.split('|'); toast(ORG.assign(S, sid, post)); save(); render(); },
  askUnassign(sid) { confirmSheet('Retirer du poste ?', 'La personne reste dans l\'agence, sans affectation, et sera déçue.', 'doUnassign', sid, 'Retirer', 'danger'); },
  doUnassign(sid) { closeSheet(); toast(ORG.unassign(S, sid)); save(); render(); },
  promoSheet(sid) {
    const s = S.staff[sid]; if (!s) return;
    const posts = ORG.allPosts(S).filter((p) => s.post !== p);
    const next = s.level === 'junior' ? 'confirmé' : s.level === 'confirmé' ? 'senior' : null;
    sheet(`<h2>⬆️ Carrière de ${esc(s.n)}</h2><div class="small muted">${ROLES[s.role].name} ${s.level} · management ${s.a.lead}/20</div>
      ${next ? `${sec('Grade')}<div class="list"><div class="item" data-act="doPromoLevel" data-a="${sid}"><div class="av">🎖️</div><div class="t"><b>Passer ${next}</b><small>Salaire +10 % environ, moral en hausse. Il faut ${next === 'confirmé' ? 8 : 12}/20 de compétence (actuel ${staffSkill(s).toFixed(1)}).</small></div></div></div>` : ''}
      ${sec('Postes de direction')}<div class="list">${posts.map((p) => { const why = ORG.canHold(S, s, p); const h = ORG.holder(S, p); const c = why ? ORG.suggestedCourse(s, p) : null;
        return `<div class="item" data-act="${why ? (c ? 'doCourse' : 'noop') : 'doAssign'}" data-a="${why ? `${sid}|${c}` : `${sid}|${p}`}"><div class="av">${ROLES[POSTS[ORG.postKind(p)].role].icon}</div><div class="t"><b>${esc(ORG.postLabel(p))}</b><small class="wrap">${h ? `Occupé par ${esc(h.n)} (sera remplacé) · ` : 'Vacant · '}compétence pour le poste ${ORG.postSkill(s, p).toFixed(1)}/${POSTS[ORG.postKind(p)].req}${why ? `<br><span class="neg">${esc(why)}</span>${c && !s.course && !s.training ? `<br>👉 Toucher pour l'inscrire : ${COURSES[c].name} (${money(ORG.courseCost(S, c))}, ${COURSES[c].weeks} sem.)` : ''}` : ''}</small></div><div class="r">${why ? '' : '<b>Nommer</b>'}</div></div>`; }).join('')}</div>
      <div class="btns">${btn('Fermer', 'closeSheet', '', 'ghost')}</div>`);
  },
  noop() {},
  doPromoLevel(sid) { closeSheet(); toast(ORG.promoteLevel(S, sid)); save(); render(); },
  courseSheet(sid) {
    const s = S.staff[sid]; if (!s) return;
    sheet(`<h2>🎓 Former ${esc(s.n)}</h2><div class="small muted">Les formations améliorent les compétences et ouvrent l'accès aux postes de direction.${ORG.holder(S, 'drh') ? ' Votre DRH obtient 25 % de remise.' : ''}</div>
      <div class="list" style="margin-top:8px">${Object.entries(COURSES).map(([k, c]) => `<div class="item" data-act="doCourse" data-a="${sid}|${k}"><div class="av">${c.icon}</div><div class="t"><b>${c.name}</b><small>${c.desc} · ${c.weeks} semaines</small></div><div class="r"><b>${money(ORG.courseCost(S, k))}</b></div></div>`).join('')}</div>
      <div class="btns">${btn('Annuler', 'closeSheet', '', 'ghost')}</div>`);
  },
  doCourse(arg) { closeSheet(); const [sid, k] = arg.split('|'); toast(ORG.startCourse(S, sid, k)); save(); render(); },
  ctSheet(sid) {
    const s = S.staff[sid]; if (!s) return;
    const type = s.ct?.t === 'cdi' ? null : ctUI.sid === sid ? ctUI.type : (s.role === 'agent' ? 'cdd' : 'cdi');
    if (!type) return sheet(`<h2>📄 Contrat de ${esc(s.n)}</h2><p class="muted">CDI depuis le ${fmtDate(s.hired)}. ${s.role === 'agent' ? `${pct(s.share)} des commissions, sans fixe` : `${money(s.sal)}/mois`}.<br>Pour une augmentation, utilisez la promotion ou attendez sa demande.</p><div class="btns">${btn('Fermer', 'closeSheet', '', 'ghost')}</div>`);
    const d = ORG.staffDemand(S, s, type);
    if (ctUI.sid !== sid) Object.assign(ctUI, { sid, type, sal: d.sal, share: d.share, bonus: d.bonus || 0 });
    const ag = s.role === 'agent';
    const ch = Math.round(ORG.acceptChance(S, s, ctUI, type) * 100);
    sheet(`<h2>📄 Contrat de ${esc(s.n)}</h2><div class="small muted">Aujourd'hui : ${ORG.ctLabel(s)} · ${ag ? (s.sal ? `${money(s.sal)}/mois de stage + ${pct(s.share)}` : `${pct(s.share)} des commissions`) : `${money(s.sal)}/mois`}.<br>Sa demande : <b>${ORG.payText(s, d)}</b>.</div>
      <div class="chips" style="margin-top:8px">${[['cdd', 'CDD 3 ans'], ['cdi', 'CDI']].map(([k, l]) => `<button class="chip ${type === k ? 'on' : ''}" data-act="ctType" data-a="${sid}|${k}">${l}</button>`).join('')}</div>
      ${ag ? `<div class="negk"><span>Prime de signature</span><b id="ct-bonus">${money(ctUI.bonus)}</b></div>
      <input type="range" min="0" max="${Math.max(5000, Math.round(d.bonus * 1.6 / 500) * 500)}" step="500" value="${ctUI.bonus}" data-in="ctBonus">` : `<div class="negk"><span>Salaire proposé</span><b id="ct-sal">${money(ctUI.sal)}/mois</b></div>
      <input type="range" min="${Math.round(d.sal * 0.7 / 50) * 50}" max="${Math.round(d.sal * 1.3 / 50) * 50}" step="50" value="${ctUI.sal}" data-in="ctSal">`}
      ${s.role === 'agent' ? `<div class="negk"><span>Part des commissions</span><b id="ct-share">${pct(ctUI.share)}</b></div><input type="range" min="${Math.round(agentShareRange(s)[0] * 100)}" max="${Math.round(agentShareRange(s)[1] * 100)}" step="1" value="${Math.round(ctUI.share * 100)}" data-in="ctShare"><div class="small muted">Fourchette : ${pct(agentShareRange(s)[0])} à ${pct(agentShareRange(s)[1])}${isTopAgent(s) ? ' (agent de tout premier plan)' : ' (51-60 % réservés aux meilleurs agents)'}.</div>` : ''}
      <div class="small" id="ct-ch">Chance qu'il accepte : <b>${ch} %</b></div>
      <div class="btns">${btn('Proposer', 'doCt', sid, 'primary')}${btn('Annuler', 'closeSheet', '', 'ghost')}</div>`);
  },
  ctType(arg) { const [sid, t] = arg.split('|'); const s = S.staff[sid]; const d = ORG.staffDemand(S, s, t); Object.assign(ctUI, { sid, type: t, sal: d.sal, share: d.share, bonus: d.bonus || 0 }); A.ctSheet(sid); },
  doCt(sid) { const r = ORG.offerContract(S, sid, { sal: ctUI.sal, share: ctUI.share, bonus: ctUI.bonus || 0, years: 3 }, ctUI.type); ctUI.sid = null; closeSheet(); toast(r.msg); save(); render(); },

  // Entreprise
  askRaise(oid) {
    const o = S.raise?.offers.find((x) => x.id === oid); if (!o) return;
    const after = S.agency.owner * (1 - o.share);
    confirmSheet(`Accepter ${esc(o.name)} ?`, `${money(o.amount)} entrent dans la trésorerie de l'agence. En échange, ${esc(o.name)} reçoit ${pct(o.share)} du capital. Vos parts passent de ${pct(S.agency.owner, 1)} à <b>${pct(after, 1)}</b>.${after < 0.5 ? ' ⚠️ Vous perdriez la majorité : le conseil pourrait vous écarter.' : ''}`, 'doRaise', oid, 'Accepter');
  },
  doRaise(oid) { closeSheet(); toast(B.acceptRaise(S, oid)); save(); render(); },
  seekInvestors() { if (!E.spendAP(S)) return toast('Pas assez de points d\'action.'); B.raiseOffers(S, true); toast('Vous avez fait le tour des investisseurs : nouvelles offres ci-dessous.'); save(); render(); },
  askBuyback(arg) {
    const [hid, payer] = arg.split('|'); const h = S.agency.holders.find((x) => x.id === hid); if (!h) return;
    confirmSheet(`Racheter les parts de ${esc(h.name)} ?`, `Prix : <b>${money(B.buybackPrice(S, h))}</b> (valeur + 15 % de prime) pour ${pct(h.share, 1)}. ${payer === 'agency' ? 'Payé par la trésorerie de l\'agence : les parts sont annulées et votre pourcentage augmente.' : `Payé avec votre patrimoine personnel (${money(S.boss.cash)}) : les parts vous reviennent.`}`, 'doBuyback', arg, 'Racheter');
  },
  doBuyback(arg) { closeSheet(); const [hid, payer] = arg.split('|'); toast(B.buyback(S, hid, payer)); save(); render(); },
  askSellShares(part) { const v = B.valuation(S) * Number(part) * 0.9; confirmSheet(`Vendre ${pct(Number(part))} de vos parts ?`, `Un fonds rachète ${pct(Number(part))} de l'agence pour environ ${money(v)}. L'argent va dans votre patrimoine personnel (impôt sur la plus-value déduit), pas dans l'agence. Vous garderez ${pct(S.agency.owner - Number(part), 1)}.`, 'doSellShares', part, 'Vendre'); },
  doSellShares(part) { closeSheet(); toast(B.sellBossShares(S, Number(part))); save(); render(); },
  divSheet() {
    const max = Math.max(0, Math.floor((S.agency.cash - 100000) / 1000) * 1000);
    if (max < 10000) return toast('Trésorerie insuffisante : il faut garder 100 k€ après versement.');
    divAmt = Math.round(max / 4 / 1000) * 1000;
    sheet(`<h2>💰 Verser un dividende</h2><div class="small muted">Le montant est réparti entre les actionnaires selon leurs parts. La trésorerie doit garder au moins 100 k€.</div>
      <div class="negk"><span>Montant total</span><b id="div-v">${money(divAmt)}</b></div>
      <input type="range" min="10000" max="${max}" step="1000" value="${divAmt}" data-in="divAmt">
      <div class="small" id="div-me">Votre part : ${money(divAmt * S.agency.owner)} → ${money(divAmt * S.agency.owner * (1 - DIVIDEND_TAX))} nets.</div>
      <div class="btns">${btn('Verser', 'doDiv', '', 'primary')}${btn('Annuler', 'closeSheet', '', 'ghost')}</div>`);
  },
  doDiv() { closeSheet(); toast(B.payDividend(S, divAmt)); save(); render(); },
  loanSheet(years) {
    const o = B.loanOffers(S).find((x) => x.years === Number(years)); if (!o) return;
    loanAmt = Math.min(o.max, Math.max(20000, Math.round(o.max / 2 / 10000) * 10000));
    sheet(`<h2>🏦 Emprunt sur ${o.years} ans</h2><div class="small muted">Taux ${pct(o.rate, 1)} · maximum ${money(o.max)} · frais de dossier 1 %.</div>
      <div class="negk"><span>Montant</span><b id="loan-v">${money(loanAmt)}</b></div>
      <input type="range" min="20000" max="${o.max}" step="10000" value="${loanAmt}" data-in="loanAmt" data-years="${o.years}" data-rate="${o.rate}">
      <div class="small" id="loan-m">Mensualité : ${money(B.annuity(loanAmt, o.rate, o.years * 12))}</div>
      <div class="btns">${btn('Emprunter', 'doLoan', String(o.years), 'primary')}${btn('Annuler', 'closeSheet', '', 'ghost')}</div>`);
  },
  doLoan(years) { closeSheet(); toast(B.takeLoan(S, loanAmt, Number(years))); save(); render(); },
  askRepay(id) { const l = S.loans.find((x) => x.id === id); confirmSheet('Solder ce prêt ?', `Il reste ${money(l.left)} à rembourser, plus 1 % de pénalité (${money(l.left * 0.01)}).`, 'doRepay', id, 'Solder'); },
  doRepay(id) { closeSheet(); toast(B.repayLoan(S, id)); save(); render(); },
  buyBuilding(mode) { toast(B.buyBuilding(S, mode)); save(); render(); },
  askSellBuilding() { confirmSheet('Revendre vos locaux ?', `Prix : ${money(S.agency.owned.value * 0.95)} (5 % de frais). Vous redeviendrez locataire${S.loans.some((l) => l.mortgage) ? ' et le prêt immobilier sera soldé' : ''}.`, 'doSellBuilding', '', 'Vendre'); },
  doSellBuilding() { closeSheet(); toast(B.sellBuilding(S)); save(); render(); },
  askBranch(cid) { const c = CITIES.find((x) => x.id === cid); confirmSheet(`Ouvrir un bureau à ${c.name} ?`, `Coût : ${money(B.BRANCH_SETUP + B.branchRent(c) * 3)} puis ${money(B.branchRent(c))}/mois. Marchés couverts : ${c.markets.map((m) => leagueById[m]?.name).filter(Boolean).join(', ')}.`, 'doBranch', cid, 'Ouvrir'); },
  doBranch(cid) { closeSheet(); toast(B.openBranch(S, cid)); save(); render(); },
  askCloseBranch(cid) { confirmSheet('Fermer ce bureau ?', 'Le loyer s\'arrête. Les frais d\'ouverture ne sont pas remboursés.', 'doCloseBranch', cid, 'Fermer', 'danger'); },
  doCloseBranch(cid) {
    closeSheet();
    if (Object.keys(S.staff).length > B.staffCapacity(S) - B.BRANCH_CAP) return toast('Trop de personnel : libérez des places avant de fermer ce bureau.');
    toast(B.closeBranch(S, cid)); save(); render();
  },
};

// Champs de saisie
const IN = {
  sName(v) { setup.name = v; }, sSlogan(v) { setup.slogan = v; }, sBoss(v) { setup.boss = v; }, sCur(v) { setup.currency = v; },
  sQ(v) { F.sQ = v; debounceRender(); }, sLeague(v) { F.sLeague = v; render(); }, sAge(v) { F.sAge = Number(v); debounceRender(); },
  invAmt(v) { invAmt = Number(v); const l = document.getElementById('inv-v'); if (l) l.textContent = money(invAmt); },
  divAmt(v) { divAmt = Number(v); const l = document.getElementById('div-v'); if (l) l.textContent = money(divAmt); const m = document.getElementById('div-me'); if (m) m.textContent = `Votre part : ${money(divAmt * S.agency.owner)} → ${money(divAmt * S.agency.owner * (1 - DIVIDEND_TAX))} nets.`; },
  loanAmt(v) { loanAmt = Number(v); const l = document.getElementById('loan-v'); if (l) l.textContent = money(loanAmt); const el = document.querySelector('[data-in="loanAmt"]'); const m = document.getElementById('loan-m'); if (m && el) m.textContent = `Mensualité : ${money(B.annuity(loanAmt, Number(el.dataset.rate), Number(el.dataset.years) * 12))}`; },
  mktBudget(v) { S.org.mkt.budget = Number(v); const l = document.getElementById('mkt-v'); if (l) l.textContent = money(Number(v)); save(); },
  ctSal(v) { ctUI.sal = Number(v); const l = document.getElementById('ct-sal'); if (l) l.textContent = `${money(ctUI.sal)}/mois`; ctChance(); },
  ctBonus(v) { ctUI.bonus = Number(v); const l = document.getElementById('ct-bonus'); if (l) l.textContent = money(ctUI.bonus); ctChance(); },
  ctShare(v) { ctUI.share = Number(v) / 100; const l = document.getElementById('ct-share'); if (l) l.textContent = pct(ctUI.share); ctChance(); },
  bossSalary(v) { S.boss.salary = Number(v); debounceRender(); },
  theme(v) { S.settings.theme = v; save(); render(); },
  currency(v) { S.settings.currency = v; save(); render(); },
};
let drT;
function debounceRender() {
  clearTimeout(drT);
  drT = setTimeout(() => {
    const active = document.activeElement;
    const key = active?.dataset?.in;
    const pos = active?.selectionStart;
    render();
    if (key) { const el = document.querySelector(`[data-in="${key}"]`); if (el) { el.focus(); if (pos != null && el.setSelectionRange && el.type === 'text') el.setSelectionRange(pos, pos); } }
  }, 250);
}

export function init() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = A[el.dataset.act];
    if (el.closest('.chips')) lastChip = `${el.dataset.act}|${el.dataset.a ?? ''}`;
    if (fn) { e.preventDefault(); fn(el.dataset.a ?? '', el); }
  });
  const onInput = (e) => {
    const el = e.target.closest('[data-in]');
    if (!el) return;
    if (e.type === 'input' && el.tagName === 'SELECT') return;
    const k = el.dataset.in;
    if (k.startsWith('th:')) { const key = k.slice(3); S.agency.thresholds[key] = key === 'renewAuto' ? el.value === 'true' : Number(el.value); save(); return; }
    if (k.startsWith('neg:')) { const key = k.slice(4); negUI.ask[key] = Number(el.value); const lab = document.getElementById(`nv-${key}`); if (lab) lab.textContent = negFmt(key, Number(el.value));
      const a = S.approvals.find((x) => x.id === negUI.aid); const box = document.getElementById('nego-comm');
      if (a && box) box.outerHTML = commBlock(E.commPreview(S, a.type, S.players[a.data.pid], { ...a.data, ...negUI.ask }), 'nego-comm');
      return; }
    if (k.startsWith('rate:')) { S.agency.comm[k.slice(5)] = Number(el.value) / 1000; if (e.type === 'change') { save(); render(); } else { const lab = el.previousElementSibling?.querySelector('b'); if (lab) lab.textContent = pct(Number(el.value) / 1000, 1); } return; }
    IN[k]?.(el.value);
  };
  document.addEventListener('input', onInput);
  document.addEventListener('change', (e) => { const el = e.target.closest('[data-in]'); if (el && (el.tagName === 'SELECT' || el.dataset.in.startsWith('rate:') || el.dataset.in.startsWith('neg:') || el.dataset.in === 'bossSalary')) onInput(e); });
  const last = Number(store.get('bigboss_last'));
  if (last && store.get(KEY(last))) slot = last;
  render();
}
