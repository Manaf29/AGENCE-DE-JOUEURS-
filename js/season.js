// Saison sportive : calendrier par sport, championnats (classements), courses, coupes et playoffs, trêves internationales.
// Semaine de l'année (wy) : 0 = lundi 6 juillet. Chaque saison dure 52 semaines.
import { NAT_LABEL, SPORTS, SPORT_IDS } from './data.js';
import { randi, chance, clamp, gauss, shuffle, sum, weekOfYear, seasonOf, weekDate } from './util.js';
import { leagueById } from './world.js';

// ---------- Tennis : tournois (semaine où le tournoi se termine) ----------
// lvl : GS (Grand Chelem), M (Masters 1000 / WTA 1000), 500, 250, F (Masters de fin d'année) · c : A (ATP), W (WTA), B (les deux)
export const TENNIS_EVENTS = [
  { wy: 0, name: 'Wimbledon', lvl: 'GS', c: 'B' }, { wy: 2, name: 'Hambourg / Bastad', lvl: '250', c: 'B' }, { wy: 3, name: 'Washington', lvl: '500', c: 'B' },
  { wy: 5, name: 'Masters du Canada', lvl: 'M', c: 'B' }, { wy: 7, name: 'Cincinnati', lvl: 'M', c: 'B' }, { wy: 9, name: 'US Open', lvl: 'GS', c: 'B' },
  { wy: 11, name: 'Chengdu / Séoul', lvl: '250', c: 'B' }, { wy: 13, name: 'Pékin / Tokyo', lvl: '500', c: 'B' }, { wy: 15, name: 'Shanghai / Wuhan', lvl: 'M', c: 'B' },
  { wy: 16, name: 'Bâle / Vienne', lvl: '500', c: 'A' }, { wy: 17, name: 'Rolex Paris Masters', lvl: 'M', c: 'A' }, { wy: 17, name: 'WTA Finals', lvl: 'F', c: 'W' },
  { wy: 19, name: 'ATP Finals (Turin)', lvl: 'F', c: 'A' }, { wy: 26, name: 'Brisbane / United Cup', lvl: '250', c: 'B' }, { wy: 27, name: 'Adélaïde / Auckland', lvl: '250', c: 'B' },
  { wy: 29, name: 'Open d\'Australie', lvl: 'GS', c: 'B' }, { wy: 31, name: 'Montpellier / Abu Dhabi', lvl: '250', c: 'B' }, { wy: 32, name: 'Rotterdam / Doha', lvl: '500', c: 'B' },
  { wy: 33, name: 'Dubaï', lvl: '500', c: 'B' }, { wy: 34, name: 'Acapulco / Rio', lvl: '500', c: 'A' }, { wy: 36, name: 'Indian Wells', lvl: 'M', c: 'B' },
  { wy: 38, name: 'Miami Open', lvl: 'M', c: 'B' }, { wy: 40, name: 'Monte-Carlo', lvl: 'M', c: 'A' }, { wy: 40, name: 'Stuttgart', lvl: '500', c: 'W' },
  { wy: 41, name: 'Barcelone / Munich', lvl: '500', c: 'A' }, { wy: 43, name: 'Madrid Open', lvl: 'M', c: 'B' }, { wy: 45, name: 'Internazionali de Rome', lvl: 'M', c: 'B' },
  { wy: 47, name: 'Roland-Garros', lvl: 'GS', c: 'B' }, { wy: 48, name: 'Stuttgart / Bois-le-Duc', lvl: '250', c: 'B' }, { wy: 49, name: 'Halle / Queen\'s / Berlin', lvl: '500', c: 'B' },
  { wy: 50, name: 'Eastbourne / Majorque', lvl: '250', c: 'B' },
];

// ---------- Formule 1 et Formule 2 ----------
export const F1_RACES = [[35, 'Australie'], [36, 'Chine'], [38, 'Japon'], [40, 'Bahreïn'], [41, 'Arabie saoudite'], [43, 'Miami'], [45, 'Canada'], [48, 'Monaco'], [49, 'Barcelone'], [51, 'Autriche'],
  [0, 'Grande-Bretagne'], [2, 'Belgique'], [3, 'Hongrie'], [7, 'Pays-Bas'], [9, 'Italie (Monza)'], [10, 'Madrid'], [12, 'Azerbaïdjan'], [14, 'Singapour'], [16, 'États-Unis (Austin)'], [17, 'Mexique'],
  [18, 'Brésil'], [20, 'Las Vegas'], [21, 'Qatar'], [22, 'Abu Dhabi']];
const F2_WEEKS = [35, 40, 41, 48, 49, 51, 0, 2, 3, 9, 12, 21, 22];
export const raceName = (wy) => (F1_RACES.find(([w]) => w === wy) || [0, ''])[1];
export const RACE_POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

// ---------- Calendrier ----------
// type : mercato | season | cup | final | intl | break | rest | prep | draft | info
const tennisCal = TENNIS_EVENTS.filter((e) => e.lvl === 'GS' || e.lvl === 'M' || e.lvl === 'F').map((e) => ({
  k: 't' + e.wy + e.c, ic: e.lvl === 'GS' ? '🏆' : e.lvl === 'F' ? '⭐' : '🎾', name: e.name, from: e.lvl === 'GS' && e.wy ? e.wy - 1 : e.wy, to: e.wy,
  type: e.lvl === 'GS' || e.lvl === 'F' ? 'final' : 'cup', desc: e.lvl === 'GS' ? 'Grand Chelem : 2 000 points, 3,5 M€ au vainqueur.' : e.lvl === 'F' ? 'Les 8 meilleurs de la saison.' : `${e.c === 'W' ? 'WTA 1000' : e.c === 'A' ? 'Masters 1000' : 'Masters 1000 / WTA 1000'} : 1 000 points.`,
}));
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
    { k: 'deadline', ic: '⏰', name: 'Date limite des échanges NBA', from: 30, to: 30, type: 'info', desc: 'Dernière semaine pour les échanges entre franchises.' },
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
  nfl: [
    { k: 'fa_fin', ic: '🔁', name: 'Agence libre NFL (fin)', from: 0, to: 8, type: 'mercato', desc: 'Derniers agents libres avant la saison.' },
    { k: 'conges', ic: '🌴', name: 'Vacances des joueurs', from: 0, to: 2, type: 'rest', desc: 'Pause avant les camps.' },
    { k: 'camp', ic: '🏃', name: 'Camps d\'entraînement', from: 3, to: 6, type: 'prep', desc: 'Fin juillet : les vétérans rejoignent les rookies.' },
    { k: 'pre', ic: '🏈', name: 'Matchs de présaison', from: 5, to: 8, type: 'prep', desc: 'Trois matchs amicaux.' },
    { k: 'cut', ic: '✂️', name: 'Réduction des effectifs à 53 joueurs', from: 8, to: 8, type: 'info', desc: 'Les joueurs libérés deviennent agents libres.' },
    { k: 'season', ic: '🏈', name: 'Saison régulière NFL', from: 9, to: 26, type: 'season', desc: '17 matchs en 18 semaines (une semaine de repos).' },
    { k: 'deadline', ic: '⏰', name: 'Date limite des échanges', from: 17, to: 17, type: 'info', desc: 'Début novembre.' },
    { k: 'po', ic: '🏆', name: 'Playoffs NFL', from: 27, to: 29, type: 'cup', desc: 'Wild card, tour de division, finales de conférence AFC et NFC.' },
    { k: 'probowl', ic: '⭐', name: 'Pro Bowl', from: 30, to: 30, type: 'break', desc: 'Semaine de repos avant le Super Bowl.' },
    { k: 'sb', ic: '🏆', name: 'Super Bowl', from: 31, to: 31, type: 'final', desc: 'Champion AFC contre champion NFC.' },
    { k: 'combine', ic: '📏', name: 'NFL Combine', from: 34, to: 34, type: 'prep', desc: 'Tests physiques des prospects à Indianapolis.' },
    { k: 'fa', ic: '🔁', name: 'Agence libre NFL', from: 35, to: 51, type: 'mercato', desc: 'Ouverture mi-mars : les joueurs en fin de contrat signent où ils veulent.' },
    { k: 'draft', ic: '🎓', name: 'Draft NFL', from: 42, to: 42, type: 'draft', desc: '7 tours. Les universitaires deviennent pros.' },
    { k: 'ota', ic: '🏃', name: 'Entraînements de printemps (OTA)', from: 46, to: 49, type: 'prep', desc: 'Minicamps obligatoires en juin.' },
  ],
  mlb: [
    { k: 'season', ic: '⚾', name: 'Saison régulière MLB (suite)', from: 0, to: 12, type: 'season', desc: '162 matchs par équipe, presque tous les jours.' },
    { k: 'allstar', ic: '⭐', name: 'Match des étoiles', from: 1, to: 1, type: 'break', desc: 'Mi-juillet.' },
    { k: 'draft', ic: '🎓', name: 'Draft MLB', from: 1, to: 1, type: 'draft', desc: 'Les meilleurs lycéens et universitaires sont choisis.' },
    { k: 'deadline', ic: '⏰', name: 'Date limite des échanges', from: 4, to: 4, type: 'info', desc: 'Fin juillet.' },
    { k: 'po', ic: '🏆', name: 'Séries éliminatoires', from: 13, to: 15, type: 'cup', desc: 'Séries de division puis de championnat (AL et NL).' },
    { k: 'ws', ic: '🏆', name: 'World Series', from: 16, to: 16, type: 'final', desc: 'Champion de la Ligue américaine contre champion de la Ligue nationale.' },
    { k: 'fa', ic: '🔁', name: 'Agence libre MLB', from: 18, to: 36, type: 'mercato', desc: 'Les agents libres signent pendant l\'hiver.' },
    { k: 'meetings', ic: '🤝', name: 'Winter Meetings', from: 22, to: 22, type: 'info', desc: 'Grand rendez-vous des dirigeants et des agents.' },
    { k: 'spring', ic: '🌴', name: 'Entraînement de printemps', from: 32, to: 36, type: 'prep', desc: 'Floride et Arizona.' },
    { k: 'season2', ic: '⚾', name: 'Saison régulière MLB', from: 37, to: 51, type: 'season', desc: 'Journée d\'ouverture fin mars.' },
  ],
  auto: [
    { k: 'f1', ic: '🏎️', name: 'Saison de Formule 1 (suite)', from: 0, to: 22, type: 'season', desc: '24 Grands Prix au total.' },
    { k: 'silly', ic: '🔁', name: 'Marché des pilotes (été)', from: 0, to: 10, type: 'mercato', desc: 'Les écuries annoncent leurs pilotes pour la saison suivante.' },
    { k: 'pause', ic: '🌴', name: 'Pause estivale', from: 4, to: 6, type: 'break', desc: 'Usines fermées trois semaines.' },
    { k: 'monza', ic: '🏁', name: 'Grand Prix d\'Italie (Monza)', from: 9, to: 9, type: 'info', desc: 'Le temple de la vitesse.' },
    { k: 'final', ic: '🏆', name: 'Dernier Grand Prix, sacre des champions', from: 22, to: 22, type: 'final', desc: 'Abu Dhabi.' },
    { k: 'winter', ic: '🔁', name: 'Marché des pilotes (hiver)', from: 23, to: 32, type: 'mercato', desc: 'Derniers baquets à pourvoir.' },
    { k: 'tests', ic: '🔧', name: 'Essais hivernaux', from: 32, to: 33, type: 'prep', desc: 'Bahreïn.' },
    { k: 'f1b', ic: '🏎️', name: 'Saison de Formule 1', from: 35, to: 51, type: 'season', desc: 'Ouverture en Australie.' },
    { k: 'monaco', ic: '🏁', name: 'Grand Prix de Monaco', from: 48, to: 48, type: 'info', desc: 'La course la plus prestigieuse.' },
  ],
  tennis: [
    ...tennisCal,
    { k: 'off', ic: '🌴', name: 'Intersaison', from: 20, to: 25, type: 'rest', desc: 'Préparation physique. La Coupe Davis se joue fin novembre.' },
    { k: 'gazon', ic: '🌱', name: 'Saison sur gazon', from: 48, to: 51, type: 'season', desc: 'Jusqu\'à Wimbledon.' },
    { k: 'terre', ic: '🟠', name: 'Saison sur terre battue', from: 39, to: 47, type: 'season', desc: 'Jusqu\'à Roland-Garros.' },
  ],
  boxe: [
    { k: 'fights', ic: '🥊', name: 'Saison des combats', from: 0, to: 51, type: 'season', desc: 'Un boxeur monte sur le ring 2 à 3 fois par an. Les combats se négocient avec les promoteurs.' },
    { k: 'mex', ic: '🇲🇽', name: 'Week-end de la fête nationale mexicaine', from: 10, to: 10, type: 'cup', desc: 'Grands combats à Las Vegas.' },
    { k: 'riyadh', ic: '🇸🇦', name: 'Riyadh Season', from: 13, to: 24, type: 'cup', desc: 'Méga-galas en Arabie saoudite : bourses record.' },
    { k: 'conv', ic: '🏛️', name: 'Conventions WBC / WBA / IBF / WBO', from: 18, to: 20, type: 'info', desc: 'Classements officiels et désignation des challengers.' },
    { k: 'mayo', ic: '🎰', name: 'Week-end du Cinco de Mayo', from: 43, to: 43, type: 'cup', desc: 'Traditionnel grand combat à Las Vegas.' },
  ],
  mma: [
    { k: 'ufc', ic: '🥋', name: 'Événements UFC et PFL', from: 0, to: 51, type: 'season', desc: 'Presque chaque semaine : Fight Nights et événements numérotés.' },
    { k: 'ifw', ic: '⭐', name: 'International Fight Week (Las Vegas)', from: 1, to: 1, type: 'cup', desc: 'Le plus grand rendez-vous de l\'été.' },
    { k: 'paris', ic: '🇫🇷', name: 'UFC Paris', from: 9, to: 9, type: 'info', desc: 'Événement à l\'Accor Arena.' },
    { k: 'dec', ic: '⭐', name: 'Grand événement de décembre', from: 23, to: 23, type: 'cup', desc: 'Carte avec plusieurs combats pour un titre.' },
    { k: 'pfl', ic: '🏆', name: 'Saison régulière PFL', from: 43, to: 51, type: 'cup', desc: 'Tournois par catégorie.' },
  ],
};

export const INTL_WEEKS = { foot: [9, 14, 19, 37, 48], bask: [20, 33] };
const WINTER_BREAK = { ENG: [], GER: [24, 25, 26] };

// Semaines de championnat (saison régulière) par ligue, dans l'ordre de la saison
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const SEASON_WEEKS = {
  LPA: () => range(15, 40).filter((w) => w !== 32), BEUR: () => range(13, 40).filter((w) => !INTL_WEEKS.bask.includes(w)), BFRA: () => range(12, 40).filter((w) => !INTL_WEEKS.bask.includes(w)), BAFR: () => range(36, 47),
  NFL: () => range(9, 26), MLB: () => [...range(37, 51), ...range(0, 12)].filter((w) => w !== 1),
  F1: () => F1_RACES.map(([w]) => w), F2: () => F2_WEEKS,
};
export function leagueWeeks(lgId) {
  const lg = leagueById[lgId];
  if (SEASON_WEEKS[lgId]) return SEASON_WEEKS[lgId]();
  if (lg.sport !== 'foot') return range(12, 40).filter((w) => !INTL_WEEKS.bask.includes(w));
  const off = new Set([...INTL_WEEKS.foot, ...(WINTER_BREAK[lgId] || [25])]);
  return range(6, 45).filter((w) => !off.has(w));
}
const WEEKS_CACHE = {};
const lgWeeks = (id) => (WEEKS_CACHE[id] = WEEKS_CACHE[id] || leagueWeeks(id));
export const isLeagueWeek = (lgId, w) => !!leagueById[lgId] && !leagueById[lgId].ind && lgWeeks(lgId).includes(weekOfYear(w));

export function isWindowOpen(sport, w) {
  const wy = weekOfYear(w);
  switch (sport) {
    case 'foot': return wy <= 8 || (wy >= 26 && wy <= 30);
    case 'bask': return wy <= 8;
    case 'nfl': return wy >= 35 || wy <= 8;
    case 'mlb': return wy >= 18 && wy <= 36;
    case 'auto': return wy <= 10 || (wy >= 23 && wy <= 32);
    default: return false;
  }
}

// Date réelle d'une semaine de la saison en cours (jour = décalage dans la semaine)
export const seasonBase = (w) => w - weekOfYear(w);
// Saison sur l'année civile : année de la dernière reprise
export function cyYear(sport, w) {
  const r = SPORTS[sport].cy;
  if (r == null) return seasonOf(w);
  let w0 = seasonBase(w) + r;
  if (w0 > w) w0 -= 52;
  return weekDate(w0).getUTCFullYear();
}
export const seasonName = (sport, w) => (SPORTS[sport].cy != null ? String(cyYear(sport, w)) : `${seasonOf(w)}-${String(seasonOf(w) + 1).slice(2)}`);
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
  const n = SPORTS[sport].xi;
  const top = list.filter((p) => !p.inj).sort((a, b) => b.ab - a.ab).slice(0, n);
  if (!top.length) return 40;
  return sum(top, (p) => p.ab + p.form * 0.3) / top.length;
}
export function clubStrengths(S) {
  const sq = squads(S);
  const out = {};
  for (const c of Object.values(S.clubs)) {
    const sport = leagueById[c.lg].sport;
    // Sport auto : la voiture compte autant que les pilotes
    out[c.id] = sport === 'auto' ? c.rep * 0.55 + strength(sq[c.id] || [], sport) * 0.45 : strength(sq[c.id] || [], sport);
  }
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
const RR_CACHE = new Map();
const rrFor = (T) => { const k = T.sched.join(','); if (!RR_CACHE.has(k)) RR_CACHE.set(k, roundRobin(T.sched)); return RR_CACHE.get(k); };
const ROUNDS_PER_TEAM = { LPA: 82, NFL: 17, MLB: 162 };
// Réinitialise les classements (toutes les ligues, ou seulement celles des sports donnés)
export function resetTables(S, sports = null) {
  S.tables = S.tables || {};
  for (const lg of Object.values(leagueById)) {
    if (lg.ind || (sports && !sports.includes(lg.sport))) continue;
    const ids = shuffle(Object.values(S.clubs).filter((c) => c.lg === lg.id).map((c) => c.id));
    if (!ids.length) continue;
    const total = SPORTS[lg.sport].mode === 'race' ? lgWeeks(lg.id).length : ROUNDS_PER_TEAM[lg.id] || roundRobin(ids).length * 2;
    S.tables[lg.id] = { s: seasonOf(S.week), y: SPORTS[lg.sport].cy != null ? cyYear(lg.sport, S.week) : null, sched: ids, total, played: 0, rows: Object.fromEntries(ids.map((id) => [id, [0, 0, 0, 0, 0, 0, 0]])) };
  }
}
function roundPairs(T, r) {
  const rr = rrFor(T);
  const cyc = Math.floor(r / rr.length);
  return rr[r % rr.length].map(([a, b]) => (cyc % 2 ? [b, a] : [a, b]));
}
const poisson = (l) => { let k = 0, p = 1; const L = Math.exp(-l); do { k++; p *= Math.random(); } while (p > L); return k - 1; };

function score(sport, d) {
  if (sport === 'foot') return [poisson(clamp(1.35 * Math.exp(d / 18), 0.2, 4)), poisson(clamp(1.1 * Math.exp(-d / 18), 0.2, 4))];
  let gh, ga;
  if (sport === 'nfl') { gh = Math.max(0, Math.round(23 + d * 0.8 + gauss() * 9)); ga = Math.max(0, Math.round(21 - d * 0.8 + gauss() * 9)); }
  else if (sport === 'mlb') { gh = poisson(clamp(4.5 * Math.exp(d / 30), 1, 9)); ga = poisson(clamp(4.3 * Math.exp(-d / 30), 1, 9)); }
  else { gh = Math.round(98 + d * 0.9 + gauss() * 11); ga = Math.round(98 - d * 0.9 + gauss() * 11); }
  if (gh === ga) { if (chance(0.5 + d / 40)) gh += sport === 'mlb' ? 1 : 3; else ga += sport === 'mlb' ? 1 : 3; }
  return [gh, ga];
}

// Course : classement des pilotes d'une ligue (F1 ou F2)
function runRace(S, lgId, T, wy) {
  const drivers = Object.values(S.players).filter((p) => p.club && S.clubs[p.club]?.lg === lgId);
  const perf = drivers.map((p) => {
    const car = S.clubs[p.club].rep;
    const dnf = !!p.inj || chance(0.07);
    return { p, dnf, v: car * 0.6 + p.ab * 0.4 + p.form * 0.3 + gauss() * 2.6 };
  }).sort((a, b) => (a.dnf - b.dnf) || b.v - a.v);
  perf.forEach(({ p, dnf }, i) => {
    const row = T.rows[p.club];
    if (!row) return;
    p.st.m++;
    const pts = dnf ? 0 : RACE_POINTS[i] || 0;
    p.st.pts += pts;
    if (!dnf && i === 0) p.st.g++;
    if (!dnf && i < 3) p.st.a++;
    const rating = dnf ? 5 : clamp(10 - i * 0.3 + gauss() * 0.3, 3, 10);
    p.st.r += rating; p.lastRating = Math.round(rating * 10) / 10; p.lastPos = dnf ? 0 : i + 1;
    row[6] += pts; if (!dnf && i === 0) row[1]++; if (!dnf && i < 3) row[2]++; if (dnf) row[3]++;
    if (dnf && chance(0.15)) p.inj = randi(1, 3);
  });
  for (const id of Object.keys(T.rows)) T.rows[id][0]++;
  const rn = raceName(wy);
  return { lgId, race: lgId === 'F1' ? `Grand Prix ${/^[AEIOUÉÂ]/.test(rn) ? 'd\'' : 'de '}${rn}` : `Formule 2 : manche de ${rn}`, order: perf.map((x) => ({ id: x.p.id, dnf: x.dnf })) };
}

// Joue les journées de la semaine. rows : [J, G, N, P, bp, bc, pts] (course : [courses, victoires, podiums, abandons, -, -, pts])
export function playLeagueWeek(S, str) {
  if (!S.tables) resetTables(S);
  const wy = weekOfYear(S.week);
  const races = [];
  for (const [lgId, T] of Object.entries(S.tables)) {
    const lg = leagueById[lgId];
    if (!lg) continue;
    const W = lgWeeks(lgId);
    const i = W.indexOf(wy);
    if (i < 0) continue;
    const sport = lg.sport;
    if (SPORTS[sport].mode === 'race') { races.push(runRace(S, lgId, T, wy)); T.played++; continue; }
    const nRounds = Math.floor((i + 1) * T.total / W.length) - Math.floor(i * T.total / W.length);
    for (let k = 0; k < nRounds; k++) {
      for (const [h, a] of roundPairs(T, T.played)) {
        const d = (str[h] || 50) + 1.5 - (str[a] || 50);
        const [gh, ga] = score(sport, d);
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
  return races;
}
export function standings(S, lgId) {
  const T = S.tables?.[lgId];
  if (!T) return [];
  const mode = SPORTS[leagueById[lgId].sport].mode;
  return Object.entries(T.rows).map(([id, r]) => ({ id, r }))
    .sort((x, y) => (mode === 'foot' ? y.r[6] - x.r[6] || (y.r[4] - y.r[5]) - (x.r[4] - x.r[5]) || y.r[4] - x.r[4]
      : mode === 'race' ? y.r[6] - x.r[6] || y.r[1] - x.r[1]
        : (y.r[1] / Math.max(1, y.r[0])) - (x.r[1] / Math.max(1, x.r[0])) || (y.r[4] - y.r[5]) - (x.r[4] - x.r[5])));
}
// Classement des pilotes (points de la saison)
export function driverStandings(S, lgId) {
  return Object.values(S.players).filter((p) => p.sp === 'auto' && p.club && S.clubs[p.club]?.lg === lgId && p.st.m > 0)
    .sort((a, b) => b.st.pts - a.st.pts || b.st.g - a.st.g);
}
export const leaguePos = (S, cid) => { const c = S.clubs[cid]; return standings(S, c.lg).findIndex((x) => x.id === cid) + 1; };

// ---------- Coupes et playoffs ----------
// Chaque compétition : semaine du tirage (seed), puis tours à des semaines données.
const NBA_EAST = ['Atlanta Hawks', 'Boston Celtics', 'Brooklyn Nets', 'Charlotte Hornets', 'Chicago Bulls', 'Cleveland Cavaliers', 'Detroit Pistons', 'Indiana Pacers', 'Miami Heat', 'Milwaukee Bucks', 'New York Knicks', 'Orlando Magic', 'Philadelphia 76ers', 'Toronto Raptors', 'Washington Wizards'];
const top = (S, lgId, n) => standings(S, lgId).slice(0, n).map((x) => x.id);
const byConf = (S, lgId, a, n) => { const st = standings(S, lgId).map((x) => x.id); return [...st.filter((id) => S.clubs[id].conf === a).slice(0, n), ...st.filter((id) => S.clubs[id].conf && S.clubs[id].conf !== a).slice(0, n)]; };
const CUP_LEAGUE = { ucl: 'ENG', nba: 'LPA', eur: 'BEUR', bfra: 'BFRA', bal: 'BAFR', sb: 'NFL', ws: 'MLB' };
export const CUPS = [
  { id: 'ucl', title: 'Ligue des champions', sport: 'foot', name: 'Ligue des champions', ic: '⭐', win: 'la Ligue des champions', seed: 32, rounds: [[36, 'Huitièmes de finale'], [41, 'Quarts de finale'], [44, 'Demi-finales'], [46, 'Finale']], bestOf: 2,
    pick: (S, str) => [...top(S, 'ENG', 4), ...top(S, 'ESP', 4), ...top(S, 'ITA', 3), ...top(S, 'GER', 3), ...top(S, 'FRA', 2)].sort((a, b) => str[b] - str[a]).slice(0, 16) },
  { id: 'nba', title: 'Titre NBA', sport: 'bask', name: 'Playoffs NBA', ic: '🏀', win: 'les Finales NBA', conf: true, seed: 41, rounds: [[43, 'Premier tour'], [45, 'Demi-finales de conférence'], [47, 'Finales de conférence'], [49, 'Finales NBA']], bestOf: 7,
    pick: (S) => { const st = standings(S, 'LPA').map((x) => x.id); const east = st.filter((id) => NBA_EAST.includes(S.clubs[id].name)).slice(0, 8); const west = st.filter((id) => !NBA_EAST.includes(S.clubs[id].name)).slice(0, 8); return [...east, ...west]; } },
  { id: 'eur', title: 'EuroLeague', sport: 'bask', name: 'EuroLeague', ic: '🏀', seed: 41, rounds: [[43, 'Playoffs'], [46, 'Final Four : demi-finales'], [46, 'Finale']], bestOf: 5, pick: (S) => top(S, 'BEUR', 8) },
  { id: 'bfra', title: 'Betclic Élite', sport: 'bask', name: 'Betclic Élite (playoffs)', ic: '🏀', seed: 41, rounds: [[43, 'Quarts de finale'], [44, 'Demi-finales'], [46, 'Finale']], bestOf: 3, pick: (S) => top(S, 'BFRA', 8) },
  { id: 'bal', title: 'Basketball Africa League', sport: 'bask', name: 'Basketball Africa League', ic: '🏀', seed: 47, rounds: [[48, 'Demi-finales'], [48, 'Finale']], bestOf: 1, pick: (S) => top(S, 'BAFR', 4) },
  { id: 'sb', title: 'Super Bowl', sport: 'nfl', name: 'Playoffs NFL', ic: '🏈', win: 'le Super Bowl', conf: true, seed: 27, rounds: [[27, 'Wild card'], [28, 'Tour de division'], [29, 'Finales de conférence'], [31, 'Super Bowl']], bestOf: 1,
    pick: (S) => byConf(S, 'NFL', 'AFC', 8) },
  { id: 'ws', title: 'World Series', sport: 'mlb', name: 'Séries éliminatoires MLB', ic: '⚾', win: 'les World Series', conf: true, cy: true, seed: 13, rounds: [[13, 'Séries de division'], [15, 'Séries de championnat'], [16, 'World Series']], bestOf: 7,
    pick: (S) => byConf(S, 'MLB', 'AL', 4) },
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
    if (!S.tables?.[CUP_LEAGUE[cup.id]]) continue;
    const cur = cup.cy ? cyYear(cup.sport, S.week) : seasonOf(S.week);
    if (wy === cup.seed) {
      const alive = cup.pick(S, str);
      if (alive.length < 2) continue;
      S.cups[cup.id] = { s: cur, alive, stage: 0, out: [] };
      if (cup.id === 'ucl') out.push({ cup, text: `⭐ Tirage de la Ligue des champions : ${alive.length} clubs qualifiés pour les huitièmes, dont ${alive.slice(0, 4).map((id) => S.clubs[id].name).join(', ')}.` });
      if (cup.id === 'nba') out.push({ cup, text: '🏀 Début des playoffs NBA : 8 franchises par conférence.' });
      if (cup.id === 'sb') out.push({ cup, text: `🏈 Début des playoffs NFL : ${S.clubs[alive[0]].name} et ${S.clubs[alive[alive.length / 2]].name} en tête de leur conférence.` });
      if (cup.id === 'ws') out.push({ cup, text: '⚾ Début des séries éliminatoires MLB : 4 équipes par ligue.' });
    }
    const C = S.cups[cup.id];
    if (!C || C.s !== cur) continue;
    cup.rounds.forEach(([w, label], idx) => {
      if (w !== wy || C.stage !== idx || C.alive.length < 2) return;
      const al = C.alive;
      const next = [];
      if (cup.conf && al.length > 2) {
        const half = al.length / 2;
        for (const conf of [al.slice(0, half), al.slice(half)]) for (let i = 0; i < conf.length / 2; i++) next.push(winTie(conf[i], conf[conf.length - 1 - i], str, cup.bestOf));
      } else for (let i = 0; i < al.length / 2; i++) next.push(winTie(al[i], al[al.length - 1 - i], str, cup.bestOf));
      C.out.push(...al.filter((id) => !next.includes(id)));
      C.alive = next; C.stage = idx + 1;
      if (next.length === 1) {
        const loser = al.find((id) => id !== next[0]);
        C.winner = next[0];
        (S.honours = S.honours || []).unshift({ s: C.s, ...(cup.cy ? { cy: true } : {}), comp: cup.title, club: next[0], sport: cup.sport });
        out.push({ cup, winner: next[0], text: `🏆 ${S.clubs[next[0]].name} remporte ${cup.win || cup.name.replace(' (playoffs)', '')} ${cup.cy ? C.s : seasonLabelS(C.s)} face à ${S.clubs[loser].name} !` });
      } else if (next.length <= 4) out.push({ cup, text: `${cup.ic} ${cup.name} · ${cup.rounds[idx + 1]?.[1] || 'suite'} : ${next.map((id) => S.clubs[id].name).join(', ')}.` });
    });
  }
  return out;
}
export const seasonLabelS = (s) => `${s}-${String(s + 1).slice(2)}`;

// Champions nationaux (fin de saison régulière) et champions du monde de sport auto
export function crownChampions(S) {
  const wy = weekOfYear(S.week);
  const out = [];
  for (const lgId of Object.keys(S.tables || {})) {
    const lg = leagueById[lgId];
    if (!lg) continue;
    const W = lgWeeks(lgId);
    if ((W[W.length - 1] + 1) % 52 !== wy) continue;
    const st = standings(S, lgId);
    if (!st.length || !st[0].r[0]) continue;
    const T = S.tables[lgId];
    const champ = st[0].id;
    if (lg.sport === 'foot') {
      (S.honours = S.honours || []).unshift({ s: T.s, comp: lg.name, club: champ, sport: lg.sport });
      out.push({ lgId, winner: champ, text: `🏆 ${S.clubs[champ].name} est sacré champion ${lg.name === 'Ligue des clubs africains' ? 'de la Ligue des clubs africains' : `de ${lg.name}`} ${seasonLabelS(T.s)} (${st[0].r[6]} pts).` });
    } else if (lg.sport === 'auto') {
      const drv = driverStandings(S, lgId)[0];
      (S.honours = S.honours || []).unshift({ s: T.y, cy: true, comp: `${lg.name} (constructeurs)`, club: champ, sport: 'auto' });
      if (drv) S.honours.unshift({ s: T.y, cy: true, comp: `${lg.name} (pilotes)`, pid: drv.id, who: drv.n, club: drv.club, sport: 'auto' });
      out.push({ lgId, winner: champ, driver: drv?.id, text: `🏆 ${drv ? `${drv.n} est champion de ${lg.name} ${T.y} (${drv.st.pts} pts). ` : ''}${S.clubs[champ].name} remporte le titre des constructeurs.` });
    } else {
      const lead = st[0].r;
      out.push({ lgId, text: `${SPORTS[lg.sport].icon} Fin de la saison régulière en ${lg.name} : ${S.clubs[champ].name} termine 1er (${lead[1]}-${lead[3]}).` });
    }
  }
  if (S.honours && S.honours.length > 120) S.honours.length = 120;
  return out;
}

// ---------- Sélections nationales ----------
export function isIntlWeek(sport, w) { return (INTL_WEEKS[sport] || []).includes(weekOfYear(w)); }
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
// Ligne d'historique : { s: saison (ou année), y: saison civile, c: club, lg: circuit, m, g, a, r, pts, e: gains, cap }
export function closeStint(S, p, season) {
  const st = p.st || {};
  if (!p.club && !st.m && !p.capsS) { if (p.ind) p.st = { m: 0, g: 0, a: 0, r: 0, pts: 0, e: 0 }; return; }
  p.hist = p.hist || [];
  const cy = SPORTS[p.sp].cy != null;
  p.hist.push({ s: season, ...(cy ? { y: 1 } : {}), c: p.club, ...(p.ind ? { lg: p.lg, e: Math.round(st.e || 0) } : {}), m: st.m || 0, g: st.g || 0, a: st.a || 0, r: Math.round((st.r || 0) * 10) / 10, pts: st.pts || 0, cap: p.capsS || 0, ...(p.inFee != null && p.club ? { f: p.inFee } : {}) });
  delete p.inFee;
  if (p.hist.length > 20) p.hist.shift();
  p.st = { m: 0, g: 0, a: 0, r: 0, pts: 0, ...(p.ind ? { e: 0 } : {}) };
  p.capsS = 0;
}

// Nombre de journées jouées cette semaine par une ligue (0 si pas de match)
export function roundsThisWeek(S, lgId) {
  const T = S.tables?.[lgId];
  const W = lgWeeks(lgId);
  const i = W.indexOf(weekOfYear(S.week));
  if (i < 0 || !T || SPORTS[leagueById[lgId].sport].mode === 'race') return 0;
  return Math.floor((i + 1) * T.total / W.length) - Math.floor(i * T.total / W.length);
}
export { SPORT_IDS };
