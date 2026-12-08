// Interface mobile : rendu des écrans, navigation par onglets, actions.
import { CITIES, SPORTS, DIFFICULTIES, OFFICES, ROLES, ATTRS, POS_LABEL, NAT_FLAG, NAT_LABEL, GOALS, PERSONALITIES, COMMISSION_RULES, PURCHASES, VACATIONS, CURRENCIES, LEAGUES, INVESTMENTS } from './data.js';
import { money, pct, esc, fmtDate, seasonLabel, weekOfYear, monthKey, fmtMonthShort, fmtMonthKey, sum, clamp, setCurrency } from './util.js';
import { newGame, leagueById, staffSkill, expectedSalary } from './world.js';
import * as E from './engine.js';
import { PHOTOS } from './photos.js';
import * as SE from './season.js';

let S = null;
let slot = 1;
let nav = { tab: 'dash', stack: [] };
let setup = null;
const F = { box: null, calSport: null, wSport: null, cSport: 'all', cSort: 'ab', sSport: null, sLeague: '', sAge: 40, sFree: false, sQ: '', sSort: 'val', rank: 'rev', hire: 'all' };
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
function playerItem(p, right = null) {
  const c = E.clubOf(S, p);
  const k = knownLabel(p);
  return `<div class="item" data-act="push" data-a="player:${p.id}">
    <div class="av">${SPORTS[p.sp].icon}<span class="fl">${flag(p.nat)}</span></div>
    <div class="t"><b>${esc(p.n)}${p.inj ? ' 🚑' : ''}${p.wantsMove ? ' 🔁' : ''}</b><small>${POS_LABEL[p.pos]} · ${p.age} ans · ${c ? esc(c.name) : p.college ? 'Université' : 'Sans club'}</small></div>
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
export function render() {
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
    <p class="small muted" style="margin-top:22px">Football et basket · Premier League, LaLiga, Serie A, Bundesliga, Ligue 1, NBA, EuroLeague… · 50 agences rivales · Hors ligne, sauvegarde automatique.</p>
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
    body = `<h2 style="margin:6px 0 10px">Première division</h2><p class="muted small">Un seul sport au départ. Les autres s'ouvrent plus tard.</p><div class="opts">${Object.values(SPORTS).map((s) => `
      <button class="opt ${setup.sport === s.id ? 'on' : ''} ${photo(s.id) ? 'has-img' : ''}" data-act="sSport" data-a="${s.id}" ${s.available ? '' : 'disabled style="opacity:.45"'}>
        ${photo(s.id) ? `<img src="${photo(s.id)}" alt="" loading="lazy">` : ''}<b>${s.icon} ${s.name}</b><small>${s.available ? (s.id === 'foot' ? 'Mercato été/hiver, transferts avec indemnités, commissions plafonnées à 3-5 %.' : 'Draft en juin, agence libre en juillet, contrats énormes, commission plafonnée à 4 %.') : 'Prochaine mise à jour'}</small>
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
        <div class="kv"><small>Premiers clients</small><b>${d.clients} joueurs modestes</b></div>
      </div></div>
      <div class="tip">Vous démarrez le <b>lundi 6 juillet 2026</b>, en plein mercato d'été. Chaque semaine : lisez le tableau de bord, traitez les approbations, utilisez vos points d'action, puis appuyez sur <b>Continuer</b>.</div>`;
  }
  return `${head}<div style="padding:12px 14px 120px">${body}</div>
    <div style="position:fixed;bottom:0;left:0;right:0;background:var(--bg2);border-top:1px solid var(--line);padding:12px 14px calc(12px + var(--safe-b))"><div style="max-width:532px;margin:0 auto" class="row">
      ${btn(st ? '‹ Retour' : 'Annuler', 'sPrev', '', 'ghost')}<div class="grow"></div>${st < 4 ? btn('Suivant ›', 'sNext', '', 'primary') : btn('🚀 Lancer l\'agence', 'sGo', '', 'primary')}
    </div></div>`;
}

function viewGameOver() {
  const g = S.gameOver;
  const sold = g.reason === 'sold';
  return `<div class="title"><div class="tag">FIN DE PARTIE</div><div class="rule"></div>
    <h1>${sold ? 'Agence vendue' : 'Faillite'}</h1>
    <p>${sold ? `Vous avez vendu ${esc(S.agency.name)} pour ${money(g.amount)}. Votre part : ${money(g.amount * S.agency.owner)}.` : `La banque a fermé ${esc(S.agency.name)} après des mois de trésorerie négative.`}</p>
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
    return html + `<div class="small muted" style="margin:0 4px 10px">Rien ne se signe sans vous (sauf seuils de délégation dans Agence › Délégation). Un dossier non traité reçoit la décision par défaut à son échéance.</div>` +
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
        <div class="t"><b>${esc(p.n)}${p.inj ? ' 🚑' : ''}${p.wantsMove ? ' 🔁' : ''}</b><small>${POS_LABEL[p.pos]} · ${p.age} ans · ${E.clubOf(S, p) ? esc(E.clubOf(S, p).name) : '<span class="neg">Sans club</span>'}</small>
        <div style="display:flex;gap:6px;align-items:center;margin-top:4px"><div style="flex:1">${bar(p.sat, satCls(p.sat))}</div><small class="muted" style="flex:none">${ag ? esc(ag.n.split(' ')[0]) : '<span class="neg">sans agent</span>'}</small></div></div>
        <div class="r">${lvl(p.ab)}<small>${money(p.val)}</small></div></div>`;
    }).join('')}</div>`;
    return html;
  },

  ent() {
    const st = E.staffList(S);
    const items = [
      ['staff', '👔', 'Staff et organigramme', `${st.length}/${E.office(S).cap} places · ${E.staffList(S, 'agent').length} agent(s)`],
      ['hire', '📣', 'Recrutement du staff', `${S.market.length} candidat(s) disponible(s)`],
      ['divisions', '🏟️', 'Divisions sportives', S.agency.divisions.map((d) => SPORTS[d].name).join(', ')],
      ['offices', '🏢', 'Locaux', E.office(S).name],
      ['finances', '💶', 'Finances', `Trésorerie ${money(S.agency.cash)}`],
      ['calendar', '📅', 'Calendrier de la saison', 'Mercato, championnats, trêves, congés'],
      ['rankings', '🏆', 'Classements des agences', S.rankings ? `Officiel : ${ord(S.rankings.pos)}` : 'Publication fin décembre'],
      ['rivals', '🦈', 'Agences rivales', `${Object.keys(S.rivals).length} agences`],
      ['delegation', '⚖️', 'Délégation et commissions', 'Seuils d\'autorisation, taux'],
      ['investors', '💼', 'Investisseurs et actionnariat', S.agency.investor ? `${S.agency.investor.name} : ${pct(S.agency.investor.share)}` : 'Vous détenez 100 %'],
      ['aide', '❓', 'Aide : comment ça marche', 'Points d\'action, commissions, mises à jour'],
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
    let html = banner(b.items.length ? b.items[b.items.length - 1].id : 'weekend', `<div class="bn-t"><b>La vie du big boss</b><span>${b.items.length ? 'Votre dernier achat' : 'Profitez de votre réussite'}</span></div>`, 140) + `<div class="card"><div class="row"><span style="font-size:40px">🕶️</span><div class="grow"><b>${esc(b.name)}</b><div class="small muted">PDG et fondateur · ${pct(S.agency.owner)} des parts</div></div></div>
      <div class="grid2" style="margin-top:12px">
        <div class="kv"><small>Patrimoine liquide</small><b>${money(b.cash)}</b></div>
        <div class="kv"><small>Biens</small><b>${money(itemsVal)}</b></div>
        <div class="kv"><small>Placements</small><b>${money(invVal)}</b></div>
        <div class="kv"><small>Patrimoine total</small><b>${money(b.cash + itemsVal + invVal)}</b></div>
        <div class="kv"><small>Image</small><b>${b.image} pts</b></div>
        <div class="kv"><small>Énergie</small><b>${Math.round(b.energy)} %</b></div>
      </div></div>
      <div class="tip">L'argent de l'agence n'est pas le vôtre. Vous vous payez par un <b>salaire de PDG</b> (et plus tard des dividendes). Puiser dans la caisse serait un abus de biens sociaux.</div>`;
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
    if (!p) return back() + '<div class="empty">Ce joueur n\'existe plus (retraite).</div>';
    const mine = p.ag === 'P';
    const c = E.clubOf(S, p); const lg = E.leagueOf(S, p);
    const k = knownLabel(p);
    const pitch = S.pitches.find((x) => x.pid === pid);
    const avg = p.st.m ? (p.st.r / p.st.m).toFixed(2) : '—';
    let html = back() + `<div class="hero">${photo(p.sp) ? `<div class="ph-hero" style="background-image:linear-gradient(180deg,rgba(8,14,26,.1),var(--bg)),url(${photo(p.sp)})"><span class="ini">${esc(p.n.split(' ').map((x) => x[0]).slice(0, 2).join(''))}</span></div>` : `<div class="big">${SPORTS[p.sp].icon}</div>`}<h1>${esc(p.n)}</h1>
      <div class="muted">${flag(p.nat)} ${NAT_LABEL[p.nat] || ''} · ${p.age} ans · ${POS_LABEL[p.pos]}</div>
      <div style="margin-top:6px">${c ? `<span class="pill" data-act="push" data-a="club:${c.id}" style="cursor:pointer">${esc(c.name)} · ${esc(lg.name)} ›</span>` : `<span class="pill bad">${p.college ? 'Université (draft en juin)' : 'Sans club'}</span>`}
      ${mine ? '<span class="pill gold">Client</span>' : p.ag ? `<span class="pill">${esc(S.rivals[p.ag].name)}</span>` : '<span class="pill good">Sans agent</span>'}
      ${p.inj ? `<span class="pill bad">🚑 ${p.inj} sem.</span>` : ''}
      ${p.intl?.caps ? `<span class="pill info">🌍 International · ${p.intl.caps} sél.</span>` : ''}</div></div>`;
    html += `<div class="card"><div class="grid2">
      <div class="kv"><small>Niveau</small><b>${lvl(k.ab, k.txt)}</b></div>
      <div class="kv"><small>Potentiel</small><b>${k.pot}</b></div>
      <div class="kv"><small>Valeur marchande</small><b>${money(p.val)}</b></div>
      <div class="kv"><small>Salaire</small><b>${p.sal ? money(p.sal) + '/an' : '—'}</b></div>
      <div class="kv"><small>Fin de contrat</small><b>${p.club ? fmtDate(p.cEnd) : '—'}</b></div>
      <div class="kv"><small>Forme</small><b class="${p.form > 2 ? 'pos' : p.form < -2 ? 'neg' : ''}">${p.form > 0 ? '+' : ''}${p.form.toFixed(1)}</b></div>
    </div>${!mine && !S.known[pid] ? '<div class="small muted" style="margin-top:8px">Niveau inconnu : envoyez un recruteur pour obtenir un rapport.</div>' : ''}
    ${!mine && S.known[pid] ? `<div class="small muted" style="margin-top:8px">Rapport du ${fmtDate(S.known[pid].w)}. La précision dépend du recruteur et des analystes.</div>` : ''}</div>`;
    html += sec(`Saison ${seasonLabel(S.week)}${c ? ` · ${esc(c.name)}` : ''}`);
    html += `<div class="card"><div class="grid2">
      <div class="kv"><small>Matchs</small><b>${p.st.m}</b></div>
      ${p.sp === 'foot' ? `<div class="kv"><small>Buts / passes</small><b>${p.st.g} / ${p.st.a}</b></div>` : `<div class="kv"><small>Points / match</small><b>${p.st.m ? (p.st.pts / p.st.m).toFixed(1) : '—'}</b></div>`}
      <div class="kv"><small>Note moyenne</small><b>${avg}</b></div>
      <div class="kv"><small>Dernier match</small><b>${p.lastRating ? p.lastRating.toFixed(1) : '—'}</b></div>
    </div>${p.joined != null && c ? `<div class="small muted" style="margin-top:8px">Arrivé à ${esc(c.name)} le ${fmtDate(p.joined)}.${E.transferLocked(S, p) ? ` Ne peut pas être transféré avant le ${E.unlockLabel(S, p)} (une saison minimum).` : ''}</div>` : ''}</div>`;
    html += historyBlock(p);
    if (mine) {
      const ag = S.staff[p.mand.agent];
      const rate = E.salaryCommissionRate(S, p);
      html += sec('Mandat');
      html += `<div class="card"><div class="grid2">
        <div class="kv"><small>Commission salaire</small><b>${pct(rate, 1)}</b></div>
        <div class="kv"><small>Rapporte</small><b>${money(p.sal * rate / 12 + sum(p.spons, (s) => s.amt * s.pct / 12))}/mois</b></div>
        <div class="kv"><small>Fin du mandat</small><b>${fmtDate(p.mand.end)}</b></div>
        <div class="kv"><small>Agent référent</small><b>${ag ? esc(ag.n) : '<span class="neg">Aucun</span>'}</b></div>
      </div>
      <div style="margin-top:10px" class="row"><div class="grow small">Satisfaction</div><b>${Math.round(p.sat)}/100</b></div>${bar(p.sat, satCls(p.sat))}
      <div class="small muted" style="margin-top:8px">Objectif : <b>${GOALS[p.goal]}</b> · Personnalité : ${PERSONALITIES[p.pers].name}</div>
      ${p.sp === 'foot' && p.sal > COMMISSION_RULES.foot.richThreshold && p.mand.pct > COMMISSION_RULES.foot.salaryCapRich ? '<div class="small muted" style="margin-top:6px">Plafond réglementaire appliqué : 3 % au-delà de 200 000 $/an de salaire.</div>' : ''}</div>`;
      if (p.spons.length) {
        html += sec('Sponsors');
        html += `<div class="list">${p.spons.map((s) => `<div class="item static"><div class="av">💼</div><div class="t"><b>${s.brand}</b><small>jusqu'au ${fmtDate(s.end)}</small></div><div class="r"><b>${money(s.amt)}</b><small>/an · ${pct(s.pct)} pour nous</small></div></div>`).join('')}</div>`;
      }
      html += sec('Actions');
      html += `<div class="btns" style="margin-top:0">
        ${btn('🍽️ Rencontrer (1 PA)', 'meetClient', pid, 'primary', S.boss.ap < 1)}
        ${btn('🔄 Changer d\'agent', 'pickAgent', pid)}
        ${c ? btn('🤝 Déjeuner avec le club (1 PA)', 'clubLunch', c.id, '', S.boss.ap < 1) : ''}
        ${btn('📨 Proposer à un club', 'offerPick', pid)}
        ${p.sp === 'foot' && c ? btn(p.wantsMove ? '✋ Retirer du marché' : '🔁 Demander un transfert', 'toggleMove', pid) : ''}
        ${btn('Rompre le mandat', 'askRelease', pid, 'danger')}
      </div>
      ${c ? `<div class="small muted" style="margin-top:8px">Relation avec ${esc(c.name)} : ${relLabel(c.rel)}</div>` : ''}`;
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
        </div>${div ? '' : `<div class="small muted" style="margin-top:6px">Ouvrez la division ${SPORTS[p.sp].name} pour démarcher ce joueur.</div>`}`;
      }
      html += `<div class="small muted" style="margin-top:10px">Objectif connu : ${S.known[pid] ? GOALS[p.goal] : '?'} · ${p.ag ? 'Le démarcher chez un rival est plus difficile.' : 'Joueur libre de tout mandat.'}</div>`;
    }
    return html;
  },

  search() {
    const divs = ['foot', 'bask'];
    if (!F.sSport) F.sSport = S.agency.divisions[0];
    let list = Object.values(S.players).filter((p) => p.sp === F.sSport && p.ag !== 'P' && p.age <= F.sAge);
    if (F.sLeague === 'free') list = list.filter((p) => !p.club && !p.college);
    else if (F.sLeague === 'college') list = list.filter((p) => p.college);
    else if (F.sLeague === 'known') list = list.filter((p) => S.known[p.id]);
    else if (F.sLeague) list = list.filter((p) => p.club && S.clubs[p.club].lg === F.sLeague);
    if (F.sFree) list = list.filter((p) => !p.ag);
    if (F.sQ) { const q = F.sQ.toLowerCase(); list = list.filter((p) => p.n.toLowerCase().includes(q) || (E.clubOf(S, p)?.name || '').toLowerCase().includes(q)); }
    const sorters = { val: (a, b) => b.val - a.val, young: (a, b) => a.age - b.age || b.val - a.val, known: (a, b) => (knownLabel(b).ab - knownLabel(a).ab) };
    list.sort(sorters[F.sSort]);
    const total = list.length;
    list = list.slice(0, 80);
    const leagues = LEAGUES.filter((l) => l.sport === F.sSport);
    return back() + `<div class="card">
      <div class="chips">${divs.map((d) => `<button class="chip ${F.sSport === d ? 'on' : ''}" data-act="f" data-a="sSport:${d}">${SPORTS[d].icon} ${SPORTS[d].name}</button>`).join('')}</div>
      <input type="text" placeholder="Nom ou club…" value="${esc(F.sQ)}" data-in="sQ">
      <label class="f">Championnat</label>
      <select data-in="sLeague"><option value="">Tous</option><option value="known" ${F.sLeague === 'known' ? 'selected' : ''}>Joueurs déjà supervisés</option><option value="free" ${F.sLeague === 'free' ? 'selected' : ''}>Sans club</option>${F.sSport === 'bask' ? `<option value="college" ${F.sLeague === 'college' ? 'selected' : ''}>Universitaires (draft)</option>` : ''}${leagues.map((l) => `<option value="${l.id}" ${F.sLeague === l.id ? 'selected' : ''}>${l.name}</option>`).join('')}</select>
      <label class="f">Âge maximum : ${F.sAge} ans</label><input type="range" min="17" max="40" value="${F.sAge}" data-in="sAge">
      <div class="chips" style="margin-top:8px">
        <button class="chip ${F.sFree ? 'on' : ''}" data-act="f" data-a="sFree:${!F.sFree}">Sans agent uniquement</button>
        ${[['val', 'Valeur'], ['young', 'Plus jeunes'], ['known', 'Niveau connu']].map(([k, l]) => `<button class="chip ${F.sSort === k ? 'on' : ''}" data-act="f" data-a="sSort:${k}">${l}</button>`).join('')}
      </div></div>
      <div class="small muted" style="margin:0 4px 8px">${total} joueur(s)${total > 80 ? ' · 80 premiers affichés' : ''}. « ? » = jamais supervisé.</div>
      <div class="list">${list.map((p) => playerItem(p)).join('') || '<div class="empty">Aucun joueur.</div>'}</div>`;
  },

  staff() {
    const groups = Object.keys(ROLES).map((r) => [r, E.staffList(S, r)]).filter(([, l]) => l.length);
    let html = back() + `<div class="card"><div class="row"><div class="grow"><b>${E.office(S).name}</b><div class="small muted">${Object.keys(S.staff).length}/${E.office(S).cap} places occupées · masse salariale ${money(sum(E.staffList(S), (s) => s.sal))}/mois</div></div></div>
      ${bar(Object.keys(S.staff).length / E.office(S).cap * 100)}</div>`;
    const PDG = `<div class="list"><div class="item static"><div class="av">🕶️</div><div class="t"><b>${esc(S.boss.name)}</b><small>PDG · décide de tout</small></div></div></div>`;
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
      <div class="kv"><small>Salaire</small><b>${money(s.sal)}/mois</b></div>
      ${s.role === 'agent' ? `<div class="kv"><small>Part des commissions</small><b>${pct(s.share)}</b></div>` : `<div class="kv"><small>Compétence</small><b>${staffSkill(s).toFixed(1)}/20</b></div>`}
      <div class="kv"><small>Moral</small><b class="${s.mor < 35 ? 'neg' : s.mor > 70 ? 'pos' : ''}">${Math.round(s.mor)}/100</b></div>
      <div class="kv"><small>${s.role === 'agent' ? 'Rapporté (saison)' : 'Arrivé le'}</small><b>${s.role === 'agent' ? money(s.perfYear || 0) : fmtDate(s.hired)}</b></div>
      ${s.role === 'agent' ? `<div class="kv"><small>Clients</small><b>${cl.length}/${E.agentCapacity(s)}</b></div><div class="kv"><small>Démarchages</small><b>${S.pitches.filter((x) => x.agent === sid).length}/3</b></div>` : ''}
    </div></div>`;
    html += sec('Attributs') + `<div class="card">${attrRows(s, false)}</div>`;
    if (s.role === 'agent') html += `<div class="small muted" style="margin:0 4px 10px">Contrat : salaire fixe + part des commissions. Clause de non-sollicitation : s'il part, ses clients restent à l'agence.</div>`;
    if (cl.length) html += sec('Portefeuille') + `<div class="list">${cl.map((p) => playerItem(p)).join('')}</div>`;
    const other = ['foot', 'bask'].filter((x) => !s.lic.includes(x));
    html += `<div class="btns">${(s.role === 'agent' || s.role === 'scout' || s.role === 'director') && other.length && !s.training ? other.map((o) => btn(`🎓 Licence ${SPORTS[o].name} (18 k€)`, 'train', `${sid}:${o}`)).join('') : ''}
      ${btn(`Licencier (${money(s.sal * 3)})`, 'askFire', sid, 'danger')}</div>`;
    return html;
  },

  hire() {
    if (!S.market.length) E.refreshMarket(S, 'free');
    let list = S.market;
    if (F.hire !== 'all') list = list.filter((c) => c.role === F.hire);
    return back() + `<div class="card"><b>Canaux de recrutement</b>
      <div class="small muted" style="margin:4px 0 8px">Petites annonces : gratuit, renouvelé chaque mois. Chasseur de têtes : payant, meilleurs profils. Un entretien (1 PA) révèle les vraies compétences.</div>
      <div class="btns">${btn('🎯 Chasseur de têtes (15 k€)', 'hunter', '', 'primary')}</div></div>
      <div class="chips">${[['all', 'Tous'], ...Object.entries(ROLES).map(([k, r]) => [k, r.plural])].map(([k, l]) => `<button class="chip ${F.hire === k ? 'on' : ''}" data-act="f" data-a="hire:${k}">${l}</button>`).join('')}</div>
      <div class="list">${list.map((c) => `<div class="item" data-act="cand" data-a="${c.id}"><div class="av">${ROLES[c.role].icon}<span class="fl">${flag(c.nat)}</span></div>
        <div class="t"><b>${esc(c.n)}${c.interviewed ? ' ✔︎' : ''}</b><small>${ROLES[c.role].name} ${c.level} · ${c.lic.map((l) => SPORTS[l].icon).join('')} · ${c.age} ans</small></div>
        <div class="r"><b>${money(c.sal)}</b><small>/mois${c.role === 'agent' ? ` · ${pct(c.share)}` : ''}</small></div></div>`).join('') || '<div class="empty">Aucun candidat.</div>'}</div>`;
  },

  divisions() {
    return back() + sec('Divisions sportives') + `<div class="small muted" style="margin:0 4px 10px">Ouvrir une division coûte 120 k€ et démarre avec une réputation faible. Il faut ensuite des agents et recruteurs licenciés dans ce sport.</div>` +
      `<div class="list">${Object.values(SPORTS).map((s) => {
        const open = S.agency.divisions.includes(s.id);
        return `<div class="item static">${thumb(s.id, s.icon)}<div class="t"><b>${s.name}</b><small>${open ? `Ouverte · ${E.clients(S, s.id).length} clients · réputation ${Math.round(E.agencyRep(S, s.id))}` : s.available ? 'Disponible' : 'Prochaine mise à jour'}</small></div>
          ${open ? '<span class="pill good">Ouverte</span>' : s.available ? btn('Ouvrir', 'askDivision', s.id, 'primary') : '<span class="pill">Bientôt</span>'}</div>`;
      }).join('')}</div>` + `<div class="card small muted">${COMMISSION_RULES.foot.note}<br><br>${COMMISSION_RULES.bask.note}</div>`;
  },

  offices() {
    const c = E.city(S);
    return back() + banner('city_' + c.id, `<div class="bn-t"><b>${c.name}</b><span>${c.country}</span></div>`) + sec(`Locaux à ${c.name}`) + `<div class="list">${OFFICES.map((o) => {
      const cur = S.agency.office === o.lvl;
      const rent = Math.round(o.rent * c.rent);
      return `<div class="item static">${thumb('office' + o.lvl, ['🏠', '🏬', '🏢', '🏙️', '🗼'][o.lvl - 1])}<div class="t"><b>${o.name}</b><small>${o.cap} places · ${money(rent)}/mois · prestige +${o.prestige}<br>${o.desc}</small></div>
        ${cur ? '<span class="pill good">Actuel</span>' : btn(o.lvl > S.agency.office ? 'Emménager' : 'Réduire', 'askOffice', String(o.lvl), o.lvl > S.agency.office ? 'primary' : 'ghost')}</div>`;
    }).join('')}</div><div class="small muted" style="margin:0 4px">Déménager coûte deux mois du nouveau loyer. Les bureaux régionaux et l'achat d'immeubles arriveront dans une prochaine mise à jour.</div>`;
  },

  finances() {
    const cur = monthKey(S.week);
    const keys = Object.keys(S.ledger).map(Number).sort((a, b) => a - b).slice(-12);
    const L = S.ledger[cur] || { in: {}, out: {} };
    const prev = S.ledger[cur - 1];
    const recurring = sum(E.clients(S), (p) => (p.club ? p.sal * E.salaryCommissionRate(S, p) / 12 : 0) + sum(p.spons, (s) => s.amt * s.pct / 12));
    const fixed = sum(E.staffList(S), (s) => s.sal) + E.office(S).rent * E.city(S).rent + S.boss.salary;
    const max = Math.max(1, ...keys.map((k) => Math.max(sum(Object.values(S.ledger[k].in)), sum(Object.values(S.ledger[k].out)))));
    let html = back() + `<div class="kpis">
      <div class="kpi"><small>Trésorerie</small><b class="${S.agency.cash < 0 ? 'neg' : ''}">${money(S.agency.cash)}</b></div>
      <div class="kpi"><small>CA 12 mois</small><b>${money(E.last12Revenue(S))}</b></div>
      <div class="kpi"><small>Revenus récurrents</small><b>${money(recurring)}</b><span class="muted">/mois (salaires + sponsors)</span></div>
      <div class="kpi"><small>Charges fixes</small><b>${money(fixed)}</b><span class="muted">/mois (staff, loyer, PDG)</span></div>
    </div>`;
    html += sec('12 derniers mois') + `<div class="card"><div class="chart">${keys.map((k) => { const i = sum(Object.values(S.ledger[k].in)); const o = sum(Object.values(S.ledger[k].out)); return `<div class="c"><div class="pair" style="height:100%"><i style="height:${i / max * 100}%"></i><i class="o" style="height:${o / max * 100}%"></i></div><small>${fmtMonthShort(k).split(' ')[0]}</small></div>`; }).join('')}</div>
      <div class="small muted" style="margin-top:6px"><span class="pos">■</span> encaissements · <span class="neg">■</span> dépenses</div></div>`;
    const tbl = (t, LL) => {
      if (!LL) return '';
      const ti = sum(Object.values(LL.in)); const to = sum(Object.values(LL.out));
      return sec(t) + `<div class="card"><table class="t">${Object.entries(LL.in).map(([k, v]) => `<tr><td>${k}</td><td class="pos">${money(v, { plus: true })}</td></tr>`).join('')}
        ${Object.entries(LL.out).map(([k, v]) => `<tr><td>${k}</td><td class="neg">${money(-v)}</td></tr>`).join('')}
        <tr class="tot"><td>Résultat</td><td class="${ti - to >= 0 ? 'pos' : 'neg'}">${money(ti - to, { plus: true })}</td></tr></table></div>`;
    };
    html += tbl(`Mois en cours (${fmtMonthKey(cur)})`, L) + tbl(`Mois précédent (${fmtMonthKey(cur - 1)})`, prev);
    // Rentabilité par agent
    const ags = E.staffList(S, 'agent');
    if (ags.length) html += sec('Rentabilité par agent (saison)') + `<div class="card"><table class="t">${ags.map((a) => `<tr><td>${esc(a.n)}</td><td>${money((a.perfYear || 0) * (1 - a.share) - a.sal * Math.max(1, weekOfYear(S.week)) / 4.33, { plus: true })}</td></tr>`).join('')}</table><div class="small muted" style="margin-top:6px">Commissions gardées par l'agence moins le salaire fixe.</div></div>`;
    return html;
  },

  monde() {
    if (!F.wSport) F.wSport = S.agency.divisions[0];
    let html = `<div class="chips">${['foot', 'bask'].map((d) => `<button class="chip ${F.wSport === d ? 'on' : ''}" data-act="f" data-a="wSport:${d}">${SPORTS[d].icon} ${SPORTS[d].name}</button>`).join('')}</div>`;
    const now = SE.currentEvents(S, F.wSport).filter((e) => e.type !== 'rest' || SE.currentEvents(S, F.wSport).length === 1);
    const next = SE.nextEvents(S, F.wSport, 3);
    html += sec('Calendrier', 'Tout voir', 'push', `calendar:${F.wSport}`);
    html += `<div class="card" style="padding:0">${now.map((e) => calRow(e)).join('')}${next.map((e) => calRow(e)).join('')}</div>`;
    html += sec('Championnats');
    html += `<div class="list">${LEAGUES.filter((l) => l.sport === F.wSport).map((l) => {
      const st = SE.standings(S, l.id); const lead = st[0];
      const n = E.clients(S).filter((p) => p.club && S.clubs[p.club].lg === l.id).length;
      return `<div class="item" data-act="push" data-a="league:${l.id}"><div class="av">${SPORTS[l.sport].icon}</div><div class="t"><b>${esc(l.name)}</b><small>${esc(l.country)} · ${st.length} clubs${lead && lead.r[0] ? ` · 1er : ${esc(S.clubs[lead.id].name)}` : ''}${n ? ` · ${n} client(s)` : ''}</small></div><span class="muted">›</span></div>`;
    }).join('')}</div>`;
    html += sec('Palmarès', 'Tout voir', 'push', 'honours');
    const hon = (S.honours || []).filter((h) => h.sport === F.wSport).slice(0, 4);
    html += hon.length ? `<div class="list">${hon.map((h) => `<div class="item" data-act="push" data-a="club:${h.club}"><div class="av">🏆</div><div class="t"><b>${esc(S.clubs[h.club].name)}</b><small>${esc(h.comp)} ${h.s}-${String(h.s + 1).slice(2)}</small></div></div>`).join('')}</div>` : '<div class="card small muted">Les premiers titres seront attribués en fin de saison (mai-juin).</div>';
    html += `<div class="btns">${btn('🔭 Rechercher des joueurs', 'push', 'search', 'primary')}</div>`;
    return html;
  },

  calendar(sport) {
    sport = F.calSport || sport || S.agency.divisions[0];
    const ev = SE.CALENDAR[sport].slice().sort((a, b) => a.from - b.from || a.to - b.to);
    return back() + `<div class="chips">${['foot', 'bask'].map((d) => `<button class="chip ${sport === d ? 'on' : ''}" data-act="f" data-a="calSport:${d}">${SPORTS[d].icon} ${SPORTS[d].name}</button>`).join('')}</div>
      <div class="small muted" style="margin:0 4px 8px">Saison ${seasonLabel(S.week)} · nous sommes le ${fmtDate(S.week)}. ${sport === 'foot' ? 'Un joueur transféré doit finir la saison dans son nouveau club avant de pouvoir repartir.' : 'En NBA, pas d\'indemnités de transfert : les joueurs changent d\'équipe en fin de contrat (agence libre) ou par échange.'}</div>
      <div class="card" style="padding:0">${ev.map((e) => calRow(e)).join('')}</div>`;
  },

  league(lgId) {
    const lg = leagueById[lgId];
    const st = SE.standings(S, lgId);
    const foot = lg.sport === 'foot';
    const T = S.tables?.[lgId];
    const mine = new Set(E.clients(S).map((p) => p.club));
    const zone = { ENG: 4, ESP: 4, ITA: 3, GER: 3, FRA: 2, LPA: 0, BEUR: 8, BFRA: 8, BAFR: 4 }[lgId] || 0;
    return back() + `<div class="hero"><div class="big">${SPORTS[lg.sport].icon}</div><h1>${esc(lg.name)}</h1><div class="muted">${esc(lg.country)} · saison ${seasonLabel(S.week)} · ${T ? `${T.played}/${T.total} journées` : ''}</div></div>
      <div class="card" style="padding:6px 10px"><table class="tbl"><tr><th>#</th><th style="text-align:left">Club</th><th>J</th>${foot ? '<th>G</th><th>N</th><th>P</th><th>Diff</th><th>Pts</th>' : '<th>V</th><th>D</th><th>%</th>'}</tr>
      ${st.map((x, i) => { const r = x.r; return `<tr class="tap ${mine.has(x.id) ? 'hl' : ''} ${i < zone ? 'z' : ''}" data-act="push" data-a="club:${x.id}"><td>${i + 1}</td><td class="c">${esc(S.clubs[x.id].name)}</td><td>${r[0]}</td>${foot ? `<td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4] - r[5] > 0 ? '+' : ''}${r[4] - r[5]}</td><td><b>${r[6]}</b></td>` : `<td>${r[1]}</td><td>${r[3]}</td><td>${r[0] ? (r[1] / r[0]).toFixed(3).slice(1) : '—'}</td>`}</tr>`; }).join('')}
      </table><div class="small muted" style="margin:6px 0 2px">${zone ? `Trait vert : ${foot ? 'places qualificatives pour la Ligue des champions' : 'qualifiés pour les playoffs'}. ` : ''}En surbrillance : clubs de vos clients.</div></div>`;
  },

  club(cid) {
    const c = S.clubs[cid];
    if (!c) return back() + '<div class="empty">Club introuvable.</div>';
    const lg = leagueById[c.lg];
    const squad = Object.values(S.players).filter((p) => p.club === cid).sort((a, b) => b.ab - a.ab);
    const pos = SE.leaguePos(S, cid);
    const T = S.tables?.[c.lg]?.rows[cid];
    const titles = (S.honours || []).filter((h) => h.club === cid);
    const budget = lg.wealth >= 1.5 ? 'très élevé' : lg.wealth >= 0.9 ? 'élevé' : lg.wealth >= 0.4 ? 'moyen' : 'modeste';
    const mineHere = squad.filter((p) => p.ag === 'P');
    let html = back() + `<div class="hero"><div class="big">${SPORTS[lg.sport].icon}</div><h1>${esc(c.name)}</h1><div class="muted">${esc(lg.name)} · ${pos ? `${ord(pos)} du classement` : ''}${T && T[0] ? ` · ${lg.sport === 'foot' ? `${T[6]} pts` : `${T[1]}-${T[3]}`}` : ''}</div></div>
      <div class="card"><div class="grid2">
        <div class="kv"><small>Prestige</small><b>${lvl(c.rep)}</b></div>
        <div class="kv"><small>Budget</small><b>${budget}</b></div>
        <div class="kv"><small>Relation avec l'agence</small><b>${relLabel(c.rel)} (${Math.round(c.rel || 0)})</b></div>
        <div class="kv"><small>Vos clients ici</small><b>${mineHere.length}</b></div>
      </div>${titles.length ? `<div class="small" style="margin-top:8px">🏆 ${titles.map((h) => `${esc(h.comp)} ${h.s}-${String(h.s + 1).slice(2)}`).join(' · ')}</div>` : ''}</div>
      <div class="btns">${btn('🍽️ Déjeuner avec la direction (1 PA)', 'clubLunch', cid, 'primary', S.boss.ap < 1)}${btn('🤝 Envoyer un agent', 'visitClub', cid)}${btn('📨 Proposer un client', 'offerClub', cid)}</div>
      <div class="small muted" style="margin:0 4px 10px">Une bonne relation augmente les chances que le club accepte vos joueurs et améliore ses offres.</div>`;
    html += sec(`Effectif (${squad.length})`);
    html += `<div class="list">${squad.map((p) => playerItem(p)).join('')}</div>`;
    return html;
  },

  honours() {
    const list = S.honours || [];
    return back() + sec('Palmarès') + (list.length ? `<div class="list">${list.map((h) => `<div class="item" data-act="push" data-a="club:${h.club}"><div class="av">${SPORTS[h.sport].icon}</div><div class="t"><b>${esc(S.clubs[h.club].name)}</b><small>${esc(h.comp)} · ${h.s}-${String(h.s + 1).slice(2)}</small></div><span>🏆</span></div>`).join('')}</div>` : '<div class="empty">Aucun titre attribué pour l\'instant.</div>');
  },

  rankings() {
    const R = E.computeRankings(S);
    const cats = [['rev', 'Mondial (CA)'], ['aum', 'Valeur sous gestion'], ['clients', 'Nombre de clients'], ['stars', 'Les stars'], ['revFoot', 'Football'], ['revBask', 'Basket'], ['agents', 'Agent de l\'année']];
    let html = back() + `<div class="chips">${cats.map(([k, l]) => `<button class="chip ${F.rank === k ? 'on' : ''}" data-act="f" data-a="rank:${k}">${l}</button>`).join('')}</div>`;
    html += `<div class="small muted" style="margin:0 4px 8px">Classement provisoire, calculé en direct. Le palmarès officiel est publié fin décembre. ${S.rankings ? `Dernier classement officiel : ${ord(S.rankings.pos)}.` : ''}</div>`;
    if (F.rank === 'agents') {
      const l = R.agents.slice(0, 20);
      return html + `<div class="list">${l.map((a, i) => `<div class="item static" ${a.me ? 'class="me-row"' : ''}><div class="av"><b>${i + 1}</b></div><div class="t"><b>${esc(a.name)}</b><small>${esc(a.agency)}</small></div><div class="r"><b>${money(a.v)}</b></div></div>`).join('')}</div>`;
    }
    const list = R[F.rank];
    const fmt = (r) => (F.rank === 'clients' || F.rank === 'stars' ? String(r[F.rank]) : money(r[F.rank]));
    const meIdx = list.findIndex((r) => r.me);
    const shown = list.slice(0, 15);
    html += `<div class="list">${shown.map((r, i) => rankRow(r, i, fmt)).join('')}${meIdx >= 15 ? `<div class="item static muted" style="justify-content:center">…</div>${rankRow(list[meIdx], meIdx, fmt)}` : ''}</div>`;
    return html;
  },

  rivals() {
    const R = E.computeRankings(S);
    const byId = Object.fromEntries(R.rev.map((r, i) => [r.id, { ...r, pos: i + 1 }]));
    const list = Object.values(S.rivals).sort((a, b) => byId[a.id].pos - byId[b.id].pos);
    return back() + sec('Agences rivales') + `<div class="list">${list.map((r) => `<div class="item static"><div class="av"><b>${byId[r.id].pos}</b></div><div class="t"><b>${esc(r.name)}</b><small>${CITIES.find((c) => c.id === r.city).name} · ${byId[r.id].clients} clients · ⚽ ${Math.round(r.rep.foot)} · 🏀 ${Math.round(r.rep.bask)}</small></div><div class="r"><b>${money(byId[r.id].rev)}</b><small>CA estimé</small></div></div>`).join('')}</div>`;
  },

  delegation() {
    const t = S.agency.thresholds; const cm = S.agency.comm;
    const sel = (key, opts) => `<select data-in="th:${key}">${opts.map(([v, l]) => `<option value="${v}" ${String(t[key]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    return back() + sec('Seuils d\'autorisation') + `<div class="card">
      <div class="small muted">Plus l'agence grandit, moins il est possible de tout valider seul : bien déléguer fait partie du jeu.</div>
      <label class="f">Les agents démarchent sans validation les joueurs valant moins de…</label>
      ${sel('reportAuto', [[0, 'Jamais : tout passe par moi'], [100000, '100 k€'], [500000, '500 k€'], [2000000, '2 M€'], [10000000, '10 M€']])}
      <label class="f">Transferts acceptés sans validation (si le joueur est d'accord) sous…</label>
      ${sel('transferAuto', [[0, 'Jamais'], [250000, '250 k€'], [999999, '1 M€ (maximum : au-delà, c\'est toujours le PDG)']])}
      <label class="f">Prolongations à la hausse signées par l'agent</label>
      ${sel('renewAuto', [['false', 'Non, je valide'], ['true', 'Oui']])}
      <label class="f">Sponsors signés automatiquement si notre commission est inférieure à…</label>
      ${sel('sponsorAuto', [[0, 'Jamais'], [10000, '10 k€/an'], [50000, '50 k€/an'], [250000, '250 k€/an']])}
    </div>` + sec('Taux de commission par défaut') + `<div class="card">
      ${rateRow('Football · salaire', 'foot', cm.foot, 0.01, 0.05, COMMISSION_RULES.foot.note)}
      ${rateRow('Football · indemnité de transfert', 'footTransfer', cm.footTransfer, 0, 0.10, '')}
      ${rateRow('Basket · contrat', 'bask', cm.bask, 0.01, 0.04, COMMISSION_RULES.bask.note)}
      ${rateRow('Sponsoring', 'sponsor', cm.sponsor, 0.10, 0.20, COMMISSION_RULES.sponsor.note)}
      <div class="small muted" style="margin-top:8px">Un taux élevé rapporte plus mais rend le démarchage plus difficile. Il s'applique aux nouveaux mandats.</div></div>`;
  },

  aide() {
    const q = (t, b) => `<div class="card"><b>${t}</b><div class="small" style="margin-top:6px;line-height:1.5">${b}</div></div>`;
    return back() + sec('Comment ça marche') +
      q('🕶️ Les points d\'action (PA)', `Ce sont les rendez-vous personnels du PDG pour la semaine : rencontrer un client, accompagner un agent en démarchage, déjeuner avec un club, faire passer un entretien, négocier vous-même un contrat.<br><br>
        • Ils se <b>rechargent à chaque nouvelle semaine</b>, quand vous appuyez sur <b>Continuer</b>. Il n'y a rien d'autre à faire.<br>
        • Ils <b>ne se cumulent pas</b> : ceux qui restent en fin de semaine sont perdus.<br>
        • Leur nombre dépend de votre <b>énergie</b> : 2 PA + 1 PA par tranche de 25 % d'énergie, jusqu'à 6. Cette semaine : <b>${S.boss.ap} PA</b>, énergie ${Math.round(S.boss.energy)} %.<br>
        • L'énergie baisse un peu chaque semaine, d'autant plus que l'agence est grande. Les <b>vacances</b> (onglet Perso) la font remonter, mais pendant ce temps vous n'avez aucun PA.<br>
        • Plus de PA ? Embauchez et déléguez (Agence › Délégation) : vos agents, eux, travaillent sans PA.`) +
      q('💶 Les commissions', `Chaque commission est partagée entre l'<b>agence</b> et l'<b>agent référent</b> du joueur, selon la part prévue dans le contrat de l'agent (visible sur sa fiche). Le détail agence / agent s'affiche dans chaque dossier (transfert, contrat, prolongation, sponsor) avant que vous décidiez, et dans le message reçu après la signature.<br><br>
        • Salaire : versée chaque mois tant que le joueur est sous contrat (football 5 % sous 200 000 $/an, 3 % au-dessus ; basket 4 %).<br>
        • Transfert : versée une fois, sur l'indemnité (football).<br>
        • Sponsoring : 10 à 20 % du contrat, chaque mois.`) +
      q('✉️ Messagerie et dossiers', `L'onglet <b>Messages</b> a deux parties : <b>À décider</b> (les dossiers qui attendent votre réponse) et <b>Messagerie</b> (tout ce qui est arrivé : signatures, transferts, résultats des missions de vos agents, convocations, blessures…). Touchez un message pour voir le détail et ouvrir la fiche du joueur.`) +
      q('🧩 Les « prochaines mises à jour »', `Le jeu est construit par étapes, comme prévu dans le cahier des charges. Ce n'est pas un niveau à débloquer en jouant : ce sont des fonctions qui n'existent pas encore et qui arriveront dans de prochaines versions de l'application.<br><br>
        • <b>Disponible maintenant</b> : football et basket, staff, démarchage, transferts, négociation, sponsors, finances, vie perso et placements, calendrier, championnats.<br>
        • <b>Prochaine étape</b> : football américain et tennis, levées de fonds et investisseurs, conseil d'administration, dividendes.<br>
        • <b>Étape suivante</b> : boxe, MMA, sport auto, bureaux régionaux, achat d'immeubles.`);
  },

  credits() {
    return back() + sec('Crédits photos') + `<div class="small muted" style="margin:0 4px 10px">Photos sous licence libre (Wikimedia Commons, via Openverse). Merci à leurs auteurs.</div><div class="list">${Object.entries(PHOTOS).map(([k, c]) => `<a class="item" href="${esc(c.page)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">${thumb(k, '📷')}<div class="t"><b>${esc(c.title || k)}</b><small>${esc(c.author)} · ${esc(c.license)}</small></div></a>`).join('')}</div>`;
  },
  investors() {
    const inv = S.agency.investor;
    return back() + sec('Actionnariat') + `<div class="card"><div class="row"><div class="grow">🕶️ ${esc(S.boss.name)}</div><b>${pct(S.agency.owner)}</b></div>${bar(S.agency.owner * 100)}
      ${inv ? `<div class="row" style="margin-top:10px"><div class="grow">💼 ${esc(inv.name)}</div><b>${pct(inv.share)}</b></div>` : ''}</div>
      <div class="tip">Levées de fonds (business angels, fonds, grands groupes, anciennes stars), conseil d'administration trimestriel, dividendes et rachat de parts arriveront dans une <b>prochaine mise à jour</b>.</div>`;
  },

  settings() {
    return back() + sec('Affichage') + `<div class="card">
      <label class="f">Thème</label><select data-in="theme"><option value="dark" ${S.settings.theme === 'dark' ? 'selected' : ''}>Sombre</option><option value="light" ${S.settings.theme === 'light' ? 'selected' : ''}>Clair</option></select>
      <label class="f">Couleur de l'interface</label><div class="colors">${Object.entries(ACCENTS).map(([k, a]) => `<button title="${a.name}" class="${(S.settings.accent || 'emeraude') === k ? 'on' : ''}" style="background:${a.d[0]}" data-act="accent" data-a="${k}"></button>`).join('')}</div>
      <label class="f">Monnaie</label><select data-in="currency">${Object.entries(CURRENCIES).map(([k, c]) => `<option value="${k}" ${S.settings.currency === k ? 'selected' : ''}>${c.name} (${c.symbol})</option>`).join('')}</select>
    </div>` + sec('Sauvegarde') + `<div class="card"><div class="small muted">Sauvegarde automatique chaque semaine (emplacement ${slot}).</div>
      <div class="btns">${btn('💾 Sauvegarder', 'saveNow', '', 'primary')}${btn('📤 Exporter', 'export')}${btn('📋 Copier', 'copySave')}${btn('📥 Importer', 'import')}</div>
      <div class="btns">${btn('Menu principal', 'quit', '', 'ghost')}${btn('Supprimer la partie', 'askDelete', '', 'danger')}</div></div>
      <div class="btns">${btn('📷 Crédits photos', 'push', 'credits', 'ghost')}</div>
      <div class="small muted" style="margin:10px 4px">Mandat : Sports Agency Empire · Phase 1 (socle). Clubs et joueurs réels (effectifs de référence 2025-26, complétés par des joueurs générés), agences rivales fictives. Règles de commission inspirées des règlements FIFA (2023) et du syndicat des joueurs NBA.</div>`;
  },
};

function rankRow(r, i, fmt) {
  return `<div class="item static" ${r.me ? 'class="me-row"' : ''}><div class="av"><b>${i + 1}</b></div><div class="t"><b>${esc(r.name)}${r.me ? ' (vous)' : ''}</b><small>${r.clients} clients · ${r.stars} star(s)</small></div><div class="r"><b>${fmt(r)}</b></div></div>`;
}
function rateRow(label, key, v, min, max, note) {
  return `<label class="f">${label} : <b style="color:var(--text)">${pct(v, 1)}</b></label><input type="range" min="${min * 1000}" max="${max * 1000}" step="5" value="${Math.round(v * 1000)}" data-in="rate:${key}">${note ? `<div class="small muted">${note}</div>` : ''}`;
}
function relLabel(r = 0) { return r >= 40 ? '<span class="pos">excellente</span>' : r >= 15 ? 'bonne' : r > -10 ? 'neutre' : '<span class="neg">tendue</span>'; }
function staffItem(s) {
  const cl = s.role === 'agent' ? `${E.agentClients(S, s.id).length}/${E.agentCapacity(s)} clients` : `compétence ${staffSkill(s).toFixed(0)}/20`;
  return `<div class="item" data-act="push" data-a="staffd:${s.id}"><div class="av">${ROLES[s.role].icon}<span class="fl">${flag(s.nat)}</span></div>
    <div class="t"><b>${esc(s.n)}</b><small>${s.level} · ${s.lic.map((l) => SPORTS[l].icon).join('')} · ${cl}</small></div>
    <div class="r"><b class="${s.mor < 35 ? 'neg' : ''}">${s.mor < 35 ? '😟' : s.mor > 70 ? '😀' : '🙂'} ${Math.round(s.mor)}</b><small>${money(s.sal)}/m</small></div></div>`;
}
function attrRows(s, fuzzy) {
  const keys = ['neg', 'net', 'det', 'rig', 'rel', 'amb', 'loy'];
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
function historyBlock(p) {
  const rows = (p.hist || []).slice().reverse();
  const cur = { s: Number(seasonLabel(S.week).slice(0, 4)), c: p.club, m: p.st.m, g: p.st.g, a: p.st.a, r: p.st.r, pts: p.st.pts, cap: p.capsS || 0, now: true };
  const all = (p.club || cur.m) ? [cur, ...rows] : rows;
  let html = sec('Historique saison par saison');
  if (!all.length) return html + '<div class="card small muted">Pas encore d\'historique.</div>';
  const foot = p.sp === 'foot';
  html += `<div class="card" style="padding:6px 10px;overflow-x:auto"><table class="tbl"><tr><th>Saison</th><th style="text-align:left">Club</th><th>MJ</th>${foot ? '<th>B</th><th>Pd</th>' : '<th>Pts/m</th>'}<th>Note</th><th>Sél.</th></tr>
    ${all.map((h) => `<tr ${h.c ? `class="tap" data-act="push" data-a="club:${h.c}"` : ''}><td>${String(h.s).slice(2)}-${String(h.s + 1).slice(2)}${h.now ? '*' : ''}</td><td class="c">${h.c ? esc(S.clubs[h.c]?.name || '?') : 'Sans club'}</td><td>${h.m}</td>${foot ? `<td>${h.g}</td><td>${h.a}</td>` : `<td>${h.m ? (h.pts / h.m).toFixed(1) : '—'}</td>`}<td>${h.m ? (h.r / h.m).toFixed(1) : '—'}</td><td>${h.cap || ''}</td></tr>`).join('')}
  </table><div class="small muted" style="margin:6px 0 2px">* saison en cours. Sél. = matchs avec la sélection.</div></div>`;
  if (p.intl?.caps) html += `<div class="card small">🌍 <b>${NAT_LABEL[p.nat] || p.nat}</b> : ${p.intl.caps} sélection(s)${p.sp === 'foot' ? `, ${p.intl.g} but(s)` : ''} depuis le début de la partie. Dernière convocation : ${fmtDate(p.intl.last)}.</div>`;
  if (p.titles?.length) html += `<div class="card small">🏆 <b>Palmarès</b> : ${p.titles.map(esc).join(' · ')}</div>`;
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
  const info = { fee: ['Indemnité de transfert', 10000], sal: ['Salaire annuel du joueur', 1000], amt: ['Montant annuel du contrat', 1000] };
  const ref = a.type === 'transfer' ? `Valeur marchande : <b>${money(p.val)}</b> · salaire actuel : <b>${money(p.sal)}</b>/an` : a.type === 'sponsor' ? `Notre commission : ${pct(S.agency.comm.sponsor)}` : p ? `Salaire actuel : <b>${p.sal ? money(p.sal) + '/an' : 'aucun'}</b>` : '';
  const sliders = Object.keys(N.cur).map((k) => {
    const cur = N.cur[k];
    const max = Math.max(cur * 1.6, k === 'fee' ? (p?.val || 0) * 1.5 : 0);
    const v = Math.round(cur * 1.1 / info[k][1]) * info[k][1];
    negUI.ask[k] = v;
    return `<div class="negk"><span>${info[k][0]}</span><b id="nv-${k}">${money(v)}</b></div>
      <input type="range" min="${cur}" max="${Math.round(max)}" step="${info[k][1]}" value="${v}" data-in="neg:${k}">
      <div class="small muted">Leur offre : ${money(cur)} · demander +${pct(0.1)} par défaut</div>`;
  }).join('');
  sheet(`<h2>🤝 Négociation avec ${esc(party)}</h2>
    <div class="small muted">${p ? `${esc(p.n)} · ` : ''}${ref}</div>
    <div class="nlog">${N.log.map((l) => `<div>${esc(l)}</div>`).join('')}</div>
    ${N.last ? '<div class="small neg" style="margin-bottom:6px">⚠️ C\'est leur dernière offre : une nouvelle demande au-dessus risque de tout faire capoter.</div>' : '<div class="small muted">Demandez plus et voyez leur réaction. Trop gourmand ou trop insistant : ils quittent la table.</div>'}
    ${sliders}
    <div class="small muted" style="margin-top:10px">Si le club accepte cette demande :</div>
    ${commBlock(E.commPreview(S, a.type, p, { ...a.data, ...negUI.ask }), 'nego-comm')}
    <div class="btns">${btn('📤 Proposer', 'negoSend', aid, 'primary')}${btn(`✅ Accepter leur offre`, 'negoAccept', aid)}</div>
    <div class="btns">${btn('Plus tard', 'closeSheet', '', 'ghost')}${btn('Refuser l\'offre', 'negoRefuse', aid, 'danger')}</div>`);
}
let negUI = { aid: null, ask: {} };
let invAmt = 0;

function apprCard(a) {
  const p = a.data.pid ? S.players[a.data.pid] : null;
  const dl = a.exp - S.week;
  return `<div class="card appr ${a.urgent ? 'urgent' : ''}">
    <div class="hd"><span class="ic">${a.icon}</span><div class="grow"><b>${esc(a.title)}</b><div class="small muted">${esc(a.sub || '')} · ${dl <= 0 ? '<span class="neg">dernière semaine</span>' : `${dl} sem. pour décider`}</div></div>
    ${p ? `<button class="link" data-act="push" data-a="player:${p.id}">Fiche ›</button>` : ''}</div>
    <p>${esc(a.body)}</p>
    ${commBlock(E.commPreview(S, a.type, p, a.neg ? { ...a.data, ...a.neg.cur } : a.data))}
    ${a.neg ? `<div class="small" style="margin:-4px 0 6px"><b>Négociation en cours</b> · offre actuelle : ${esc(E.negoText(a, a.neg.cur))}${a.neg.last ? ' (dernière offre)' : ''}</div>` : ''}
    <div class="btns">${a.neg ? btn('🤝 Reprendre la négociation', 'negoOpen', a.id, 'primary') : ''}${a.options.filter((o) => !(a.neg && o.k === 'boss')).map((o) => btn(o.label, 'appr', `${a.id}|${o.k}`, o.style, (o.ap && S.boss.ap < o.ap) || S.boss.vacation > 0)).join('')}</div>
    ${S.boss.vacation > 0 ? '<div class="small muted" style="margin-top:6px">🌴 Vous êtes en vacances : le dossier attendra ou recevra la décision par défaut.</div>' : ''}
  </div>`;
}

// ---------- Actions ----------
function push(v, a) { nav.stack.push({ v, a }); render(); window.scrollTo(0, 0); }
const A = {
  tab(t) { nav = { tab: t, stack: [] }; render(); window.scrollTo(0, 0); },
  push(arg) { const [v, a] = arg.split(':'); push(v, a); },
  back() { nav.stack.pop(); render(); },
  closeSheet,
  f(arg) { const [k, v] = arg.split(':'); F[k] = v === 'true' ? true : v === 'false' ? false : v; render(); },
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
    toast(r.msg); save(); render();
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
    const sc = E.staffList(S, 'scout').filter((s) => s.lic.includes(S.players[pid].sp));
    const scout = sc.sort((a, b) => b.a.det - a.a.det)[0] || E.staffList(S, 'scout')[0];
    if (!scout) return toast('Aucun recruteur.');
    S.scoutRequests = S.scoutRequests || [];
    S.scoutRequests.push({ pid, scout: scout.id, weeks: sc.length ? 1 : 2 });
    toast(`${scout.n} ira le superviser. Rapport ${sc.length ? 'la semaine prochaine' : 'dans 2 semaines (pas de licence dans ce sport)'}.`); render();
  },
  pitchPick(pid) {
    const p = S.players[pid];
    const ags = E.staffList(S, 'agent').filter((s) => s.lic.includes(p.sp));
    if (!ags.length) return toast(`Aucun agent licencié en ${SPORTS[p.sp].name}.`);
    sheet(`<h2>Démarcher ${esc(p.n)}</h2><div class="small muted" style="margin-bottom:8px">Choisissez l'agent qui rencontrera le joueur et sa famille.</div><div class="list">${ags.map((s) => {
      const ch = Math.round(E.pitchChance(S, { pid, agent: s.id, boss: false }) * 100);
      return `<div class="item" data-act="doPitch" data-a="${pid}|${s.id}"><div class="av">🤝</div><div class="t"><b>${esc(s.n)}</b><small>${S.pitches.filter((x) => x.agent === s.id).length}/3 démarchages · ${E.agentClients(S, s.id).length} clients</small></div><div class="r"><b>${ch} %</b><small>chance</small></div></div>`;
    }).join('')}</div><div class="small muted">Accompagner l'agent (1 PA) ajoute environ 15 points de chance.</div>`);
  },
  doPitch(arg) { const [pid, sid] = arg.split('|'); const r = E.startPitch(S, pid, sid); closeSheet(); toast(r.msg); render(); },
  cand(cid) {
    const c = S.market.find((x) => x.id === cid);
    if (!c) return;
    sheet(`<h2>${ROLES[c.role].icon} ${esc(c.n)}</h2><div class="muted small">${flag(c.nat)} ${ROLES[c.role].name} ${c.level} · ${c.age} ans · ${c.lic.map((l) => `licence ${SPORTS[l].name}`).join(', ') || 'pas de licence requise'}</div>
      <div class="card" style="margin-top:10px">${attrRows(c, !c.interviewed)}</div>
      <div class="grid2"><div class="kv"><small>Salaire demandé</small><b>${money(c.sal)}/mois</b></div>${c.role === 'agent' ? `<div class="kv"><small>Part des commissions</small><b>${pct(c.share)}</b></div>` : ''}</div>
      <div class="small muted" style="margin-top:8px">Frais d'embauche : ${money(c.sal * 0.5)}. ${!c.interviewed ? 'Les compétences sont estimées tant que vous ne l\'avez pas reçu en entretien.' : ''}</div>
      <div class="btns">${!c.interviewed ? btn('🗣️ Entretien (1 PA)', 'interview', cid, '', S.boss.ap < 1) : ''}${btn('Embaucher', 'hire', cid, 'primary')}</div>`);
  },
  interview(cid) { toast(E.bossInterview(S, cid)); render(); A.cand(cid); },
  hire(cid) { closeSheet(); toast(E.hireStaff(S, cid)); render(); },
  hunter() {
    if (S.agency.cash < 15000) return toast('Trésorerie insuffisante.');
    E.spend(S, 'Recrutement', 15000); E.refreshMarket(S, 'hunter'); toast('Le chasseur de têtes vous présente 5 profils de haut niveau.'); render();
  },
  askFire(sid) { confirmSheet('Licencier ?', `Indemnités : ${money(S.staff[sid].sal * 3)}. Le reste du staff sera un peu inquiet.`, 'doFire', sid, 'Licencier', 'danger'); },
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
};

// Champs de saisie
const IN = {
  sName(v) { setup.name = v; }, sSlogan(v) { setup.slogan = v; }, sBoss(v) { setup.boss = v; }, sCur(v) { setup.currency = v; },
  sQ(v) { F.sQ = v; debounceRender(); }, sLeague(v) { F.sLeague = v; render(); }, sAge(v) { F.sAge = Number(v); debounceRender(); },
  invAmt(v) { invAmt = Number(v); const l = document.getElementById('inv-v'); if (l) l.textContent = money(invAmt); },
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
    if (fn) { e.preventDefault(); fn(el.dataset.a ?? '', el); }
  });
  const onInput = (e) => {
    const el = e.target.closest('[data-in]');
    if (!el) return;
    if (e.type === 'input' && el.tagName === 'SELECT') return;
    const k = el.dataset.in;
    if (k.startsWith('th:')) { const key = k.slice(3); S.agency.thresholds[key] = key === 'renewAuto' ? el.value === 'true' : Number(el.value); save(); return; }
    if (k.startsWith('neg:')) { const key = k.slice(4); negUI.ask[key] = Number(el.value); const lab = document.getElementById(`nv-${key}`); if (lab) lab.textContent = money(Number(el.value));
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
