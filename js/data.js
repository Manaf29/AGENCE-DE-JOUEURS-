import { REAL_LEAGUES, EXTRA_NATS } from './realdata.js';
import { REAL_LEAGUES_2, REAL_INDIVIDUAL, EXTRA_NATS_2 } from './realdata2.js';
// Données de référence du jeu : noms, villes, ligues, constantes économiques.
// Tous les joueurs, clubs et agences sont fictifs (seuls les pays et les villes sont réels).

export const NAMES = {
  FRA: {
    f: ['Lucas','Hugo','Théo','Nathan','Enzo','Mathis','Louis','Raphaël','Maxime','Antoine','Kylian','Yanis','Rayan','Adrien','Julien','Baptiste','Clément','Romain','Quentin','Bastien','Mehdi','Sofiane','Ilyes','Noah','Tom'],
    l: ['Martin','Bernard','Dubois','Moreau','Laurent','Lefèvre','Roux','Fournier','Girard','Bonnet','Mercier','Lambert','Faure','Rousseau','Blanc','Garnier','Chevalier','Perrin','Morel','Gauthier','Benali','Haddad','Traoré','Camara','Diallo'],
  },
  TGO: {
    f: ['Komlan','Kossi','Kodjo','Yao','Koffi','Edem','Sena','Elom','Mawuli','Kwami','Dodzi','Folly','Akim','Ismaïl','Fousseni','Abdou','Kafui','Selom','Yawo','Messan'],
    l: ['Agbéko','Adjovi','Amouzou','Kpodar','Laba','Ayité','Dossevi','Adebayor','Gakpé','Akakpo','Sowou','Tchakei','Mensah','Kodjovi','Atsu','Bodjona','Djené','Ouro','Tchagnirou','Koudoussou'],
  },
  CIV: {
    f: ['Yao','Kouassi','Serge','Wilfried','Didier','Franck','Salomon','Ibrahim','Seko','Jean-Michaël','Hamed','Odilon','Max-Alain','Christian','Simon','Oumar','Lassina','Nicolas','Jérémie','Sébastien'],
    l: ['Kouamé','Koné','Bamba','Touré','Gbamin','Kessié','Zaha','Aurier','Seri','Sangaré','Coulibaly','Gradel','Boli','Doumbia','Diomandé','Fofana','Kanga','Konan','Yapi','Agoh'],
  },
  SEN: {
    f: ['Moussa','Sadio','Ismaïla','Cheikhou','Idrissa','Kalidou','Pape','Abdou','Mamadou','Ibrahima','Babacar','Famara','Youssouf','Nampalys','Krépin','Boulaye','Lamine','Iliman','Pathé','Habib'],
    l: ['Diop','Ndiaye','Sarr','Gueye','Mendy','Sow','Cissé','Faye','Diatta','Dieng','Niang','Kouyaté','Seck','Sané','Ba','Thiam','Fall','Mbaye','Ndour','Diagne'],
  },
  NGA: {
    f: ['Victor','Samuel','Ahmed','Kelechi','Wilfred','Alex','Moses','Chidera','Emeka','Tolu','Ademola','Femi','Olamide','Chukwuemeka','Joe','Taiwo','Kenneth','Calvin','Frank','Terem'],
    l: ['Okafor','Adeyemi','Eze','Iwobi','Onyeka','Ndidi','Osimhen','Chukwueze','Aribo','Lookman','Ekong','Balogun','Uzoho','Okoye','Musa','Bassey','Onuachu','Simon','Ajayi','Nwankwo'],
  },
  GHA: {
    f: ['Kwame','Kofi','Kwabena','Thomas','Mohammed','Jordan','Andre','Daniel','Antoine','Inaki','Abdul','Joseph','Ernest','Osman','Kamaldeen','Tariq','Ransford','Gideon','Elisha','Baba'],
    l: ['Mensah','Asamoah','Boateng','Partey','Ayew','Kudus','Amartey','Owusu','Djiku','Salisu','Lamptey','Semenyo','Fatawu','Sulemana','Yirenkyi','Baidoo','Ofori','Nuamah','Addo','Antwi'],
  },
  CMR: {
    f: ['Samuel','Vincent','André','Eric','Karl','Bryan','Martin','Christian','Pierre','Georges','Jean-Charles','Nicolas','Olivier','Frank','Moumi','Ignatius','Collins','Clinton','Léandre','Arthur'],
    l: ['Eto\'o','Aboubakar','Onana','Choupo','Toko','Anguissa','Mbeumo','Castelletto','Ngamaleu','Tolo','Nkoulou','Bassogog','Hongla','Ekambi','Fai','Wooh','Kunde','Njie','Ondoa','Mbarga'],
  },
  ESP: {
    f: ['Pablo','Sergio','Álvaro','Javier','Marcos','Diego','Adrián','Iván','Rubén','Hugo','Mario','Raúl','Dani','Pedro','Gavi','Nico','Ferran','Mikel','Unai','Iker'],
    l: ['García','Rodríguez','González','Fernández','López','Martínez','Sánchez','Pérez','Gómez','Ruiz','Díaz','Moreno','Álvarez','Romero','Navarro','Torres','Domínguez','Gil','Vázquez','Serrano'],
  },
  ENG: {
    f: ['Harry','Jack','Oliver','George','Charlie','James','Mason','Declan','Jude','Bukayo','Phil','Marcus','Jordan','Kieran','Reece','Trent','Conor','Cole','Ollie','Jarrod'],
    l: ['Smith','Jones','Taylor','Brown','Wilson','Evans','Walker','Wright','Robinson','Thompson','White','Hughes','Edwards','Green','Hall','Wood','Harris','Clarke','Jackson','Turner'],
  },
  ITA: {
    f: ['Lorenzo','Federico','Nicolò','Alessandro','Matteo','Gianluca','Andrea','Davide','Giacomo','Sandro','Marco','Riccardo','Stefano','Manuel','Bryan','Ciro','Domenico','Mattia','Simone','Leonardo'],
    l: ['Rossi','Russo','Ferrari','Esposito','Bianchi','Romano','Colombo','Ricci','Marino','Greco','Bruno','Gallo','Conti','De Luca','Mancini','Costa','Giordano','Rizzo','Lombardi','Moretti'],
  },
  GER: {
    f: ['Leon','Jonas','Lukas','Florian','Kai','Joshua','Niklas','Timo','Leroy','Serge','Julian','Jamal','Marc','Thomas','Maximilian','Felix','Robin','Kevin','Benjamin','Nico'],
    l: ['Müller','Schmidt','Schneider','Fischer','Weber','Meyer','Wagner','Becker','Schulz','Hoffmann','Koch','Richter','Klein','Wolf','Schröder','Neumann','Schwarz','Zimmermann','Braun','Krüger'],
  },
  POR: {
    f: ['João','Rafael','Bernardo','Rúben','Diogo','Gonçalo','Pedro','Vitinha','Nuno','André','Bruno','Francisco','Tiago','Ricardo','Rui'],
    l: ['Silva','Santos','Ferreira','Pereira','Oliveira','Costa','Rodrigues','Martins','Jesus','Sousa','Fernandes','Gonçalves','Gomes','Lopes','Marques'],
  },
  BRA: {
    f: ['Gabriel','Vinícius','Rodrygo','Lucas','Matheus','Bruno','Thiago','Raphael','Endrick','Éder','Casemiro','Fabinho','Richarlison','Antony','Danilo','Marquinhos','Neymar','Paulinho','Igor','Wesley'],
    l: ['Silva','Souza','Oliveira','Santos','Lima','Pereira','Carvalho','Almeida','Ribeiro','Gomes','Martins','Rocha','Alves','Barbosa','Araújo','Cardoso','Teixeira','Moura','Batista','Correia'],
  },
  USA: {
    f: ['Tyler','Brandon','Jalen','Marcus','DeAndre','Jaylen','Christian','Josh','Zach','Malik','Trey','Devin','Isaiah','Cameron','Darius','Andre','Kevin','Anthony','Chris','Jordan','Tre','Cade','Jaden','Donovan','Kawhi'],
    l: ['Johnson','Williams','Brown','Jones','Davis','Miller','Wilson','Moore','Taylor','Anderson','Thomas','Jackson','White','Harris','Thompson','Robinson','Walker','Young','Allen','King','Green','Mitchell','Carter','Brooks','Bell'],
  },
  SRB: {
    f: ['Nikola','Bogdan','Vasilije','Nemanja','Aleksa','Stefan','Marko','Luka','Filip','Dušan','Miloš','Uroš'],
    l: ['Jović','Bogdanović','Micić','Nedović','Avramović','Petrović','Marković','Lučić','Davidović','Milutinov','Ristić','Pokuševski'],
  },
  KSA: {
    f: ['Salem','Mohammed','Fahad','Abdullah','Saud','Firas','Saleh','Hassan','Sultan','Nasser','Ali','Yasser'],
    l: ['Al-Dawsari','Al-Shehri','Al-Faraj','Al-Buraikan','Al-Owais','Kanno','Al-Ghannam','Al-Breik','Tambakti','Al-Malki','Al-Amri','Al-Najei'],
  },
};

// Prénoms et noms supplémentaires (Amérique latine, Japon, Russie / Europe de l'Est)
Object.assign(NAMES, {
  LAT: {
    f: ['José','Luis','Carlos','Juan','Miguel','Ángel','Rafael','Pedro','Julio','Ramón','Yordan','Wander','Elly','Ronald','Eugenio','Jeremy','Ketel','Junior','Andrés','Diego','Alejandro','Javier','Emmanuel','Starling','Yandy'],
    l: ['Rodríguez','Martínez','Pérez','Ramírez','Hernández','García','Sánchez','Díaz','Reyes','Cruz','Morales','Ortiz','Castillo','Jiménez','Vargas','Peña','Guerrero','Álvarez','Rosario','Tejada','Mejía','Soto','Marte','Alcántara','Domínguez'],
  },
  JPN: {
    f: ['Shohei','Yoshinobu','Kodai','Seiya','Shota','Roki','Yusei','Naoya','Junto','Takuma','Kenshiro','Yuki','Kei','Taro','Haruto','Ren','Sota','Daiki','Kenta','Ryo'],
    l: ['Sato','Suzuki','Takahashi','Tanaka','Watanabe','Ito','Yamamoto','Nakamura','Kobayashi','Kato','Yoshida','Yamada','Inoue','Kimura','Hayashi','Shimizu','Mori','Ikeda','Hashimoto','Ishikawa'],
  },
  RUS: {
    f: ['Daniil','Andrey','Karen','Aslan','Magomed','Islam','Petr','Umar','Movsar','Ruslan','Timur','Dmitry','Artem','Ivan','Alexei','Nikita','Sergei','Roman','Kirill','Zaur'],
    l: ['Ivanov','Smirnov','Kuznetsov','Popov','Volkov','Petrov','Sokolov','Morozov','Novikov','Fedorov','Abdulaev','Gadzhiev','Aliev','Magomedov','Nurmagomedov','Khabilov','Evloev','Yandiev','Pavlov','Orlov'],
  },
  EEU: {
    f: ['Jakub','Tomas','Jiří','Hubert','Kamil','Piotr','Oleksandr','Vasyl','Marek','Lukas','Filip','Mateusz','Ondřej','Viktor','Dominik','Adam','Martin','Pavel','Bogdan','Andrii'],
    l: ['Novák','Svoboda','Dvořák','Kowalski','Nowak','Wiśniewski','Kovalenko','Shevchenko','Bondarenko','Horvat','Kovač','Babić','Novotný','Procházka','Zieliński','Lewandowski','Melnyk','Tkachenko','Krejčí','Marek'],
  },
});
export const NAME_ALIAS = {
  DOM: 'LAT', VEN: 'LAT', CUB: 'LAT', MEX: 'LAT', PUR: 'LAT', COL: 'LAT', ARG: 'LAT', PAN: 'LAT', CUW: 'LAT', PER: 'LAT', CHI: 'LAT', URU: 'LAT', ECU: 'LAT', PAR: 'LAT',
  GBR: 'ENG', AUS: 'ENG', NZL: 'ENG', IRL: 'ENG', SCO: 'ENG', WAL: 'ENG', CAN: 'USA', BAH: 'USA', JAM: 'USA', RSA: 'ENG',
  CZE: 'EEU', POL: 'EEU', UKR: 'EEU', SVK: 'EEU', CRO: 'SRB', SVN: 'SRB', BIH: 'SRB', MNE: 'SRB', BUL: 'EEU', ROU: 'EEU', HUN: 'EEU', LAT: 'EEU', LTU: 'EEU',
  BLR: 'RUS', KAZ: 'RUS', UZB: 'RUS', GEO: 'RUS', ARM: 'RUS', KOR: 'JPN', CHN: 'JPN', MON: 'FRA', BEL: 'FRA', SUI: 'GER', AUT: 'GER', NED: 'GER', DEN: 'GER', NOR: 'GER', SWE: 'GER', FIN: 'GER',
  MAR: 'KSA', ALG: 'KSA', TUN: 'KSA', EGY: 'KSA', UAE: 'KSA', COD: 'CMR', MLI: 'SEN', GUI: 'SEN', BFA: 'CIV', BEN: 'TGO',
};
// Prénoms féminins (circuit WTA)
export const FEMALE = {
  FRA: ['Caroline','Léolia','Clara','Océane','Chloé','Diane','Fiona','Elsa','Lucie','Manon','Inès','Jade','Lola','Alizé','Kristina'],
  USA: ['Madison','Jessica','Emma','Hailey','Sloane','Caty','Ashlyn','Alycia','Peyton','Taylor','Danielle','Katie','Sofia','Alexa','Robin'],
  ENG: ['Emma','Katie','Harriet','Heather','Sonay','Jodie','Francesca','Olivia','Amelia','Lily'],
  ESP: ['Paula','Sara','Cristina','Jessica','Nuria','Lucía','Marina','Rebeka','Carla','Irene'],
  LAT: ['María','Camila','Valentina','Nadia','Beatriz','Laura','Daniela','Renata','Julia','Lourdes'],
  ITA: ['Jasmine','Elisabetta','Martina','Lucia','Camila','Sara','Lisa','Nuria','Giulia','Anna'],
  GER: ['Laura','Tatjana','Eva','Jule','Anna-Lena','Ella','Noma','Lena','Clara','Sabine'],
  RUS: ['Mirra','Diana','Ekaterina','Liudmila','Anastasia','Daria','Veronika','Erika','Polina','Anna'],
  EEU: ['Karolína','Linda','Barbora','Marie','Magda','Marta','Dayana','Iga','Sara','Tereza'],
  JPN: ['Naomi','Moyuka','Mai','Nao','Ena','Aoi','Yui','Hina','Sakura','Mio'],
  def: ['Anna','Sara','Maria','Elena','Laura','Nina','Lea','Mia','Eva','Alicia'],
};

export const NAT_LABEL = {
  FRA: 'France', TGO: 'Togo', CIV: "Côte d'Ivoire", SEN: 'Sénégal', NGA: 'Nigeria', GHA: 'Ghana', CMR: 'Cameroun',
  ESP: 'Espagne', ENG: 'Angleterre', ITA: 'Italie', GER: 'Allemagne', POR: 'Portugal', BRA: 'Brésil', USA: 'États-Unis',
  SRB: 'Serbie', KSA: 'Arabie saoudite',
};

const isoFlag = (iso) => iso ? String.fromCodePoint(...[...iso].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : '🏴';
for (const [code, [label]] of Object.entries({ ...EXTRA_NATS, ...EXTRA_NATS_2 })) NAT_LABEL[code] = label;
export const NAT_FLAG = {
  FRA: '🇫🇷', TGO: '🇹🇬', CIV: '🇨🇮', SEN: '🇸🇳', NGA: '🇳🇬', GHA: '🇬🇭', CMR: '🇨🇲', ESP: '🇪🇸', ENG: '🏴', ITA: '🇮🇹',
  GER: '🇩🇪', POR: '🇵🇹', BRA: '🇧🇷', USA: '🇺🇸', SRB: '🇷🇸', KSA: '🇸🇦',
};
for (const [code, [, iso]] of Object.entries({ ...EXTRA_NATS, ...EXTRA_NATS_2 })) NAT_FLAG[code] = isoFlag(iso);

// Villes possibles pour le siège. rent = multiplicateur de loyer, tax = impôt sur les bénéfices,
// markets = ligues "proches" (bonus de réputation et de détection), salary = multiplicateur des salaires du staff.
export const CITIES = [
  { id: 'lome', name: 'Lomé', country: 'Togo', rent: 0.35, salary: 0.4, tax: 0.27, markets: ['AFR', 'BAFR'], blurb: 'Coûts très bas, vivier ouest-africain, loin des grands marchés.' },
  { id: 'abidjan', name: 'Abidjan', country: "Côte d'Ivoire", rent: 0.45, salary: 0.45, tax: 0.25, markets: ['AFR', 'BAFR'], blurb: 'Hub du football ouest-africain, liens forts avec la France.' },
  { id: 'dakar', name: 'Dakar', country: 'Sénégal', rent: 0.4, salary: 0.42, tax: 0.30, markets: ['AFR', 'BAFR'], blurb: 'Académies réputées, talents exportés partout en Europe.' },
  { id: 'lagos', name: 'Lagos', country: 'Nigeria', rent: 0.5, salary: 0.45, tax: 0.30, markets: ['AFR', 'BAFR'], blurb: 'Énorme bassin de joueurs, marché du sponsoring en croissance.' },
  { id: 'paris', name: 'Paris', country: 'France', rent: 1.2, salary: 1.1, tax: 0.25, markets: ['FRA', 'FRA2', 'BFRA', 'ATP', 'WTA', 'MMA'], blurb: 'Accès à la Ligue française et aux talents francophones.' },
  { id: 'londres', name: 'Londres', country: 'Royaume-Uni', rent: 1.5, salary: 1.25, tax: 0.25, markets: ['ENG', 'F1', 'F2', 'BOX'], blurb: 'Le championnat le plus riche du monde, mais loyers très chers.' },
  { id: 'madrid', name: 'Madrid', country: 'Espagne', rent: 1.0, salary: 1.0, tax: 0.25, markets: ['ESP', 'POR', 'BEUR'], blurb: 'Porte d\'entrée de la péninsule ibérique et de l\'Euroligue.' },
  { id: 'newyork', name: 'New York', country: 'États-Unis', rent: 1.6, salary: 1.35, tax: 0.28, markets: ['LPA', 'USA', 'NFL', 'MLB', 'BOX'], blurb: 'Capitale du basket pro et du sponsoring.' },
  { id: 'losangeles', name: 'Los Angeles', country: 'États-Unis', rent: 1.4, salary: 1.3, tax: 0.29, markets: ['LPA', 'USA', 'NFL', 'MLB', 'MMA'], blurb: 'Stars, médias et marques : le paradis du sponsoring.' },
  { id: 'miami', name: 'Miami', country: 'États-Unis', rent: 1.3, salary: 1.2, tax: 0.255, markets: ['NFL', 'MLB', 'LPA', 'F1', 'ATP', 'WTA'], blurb: 'Pas d\'impôt sur le revenu en Floride, porte de l\'Amérique latine.' },
  { id: 'lasvegas', name: 'Las Vegas', country: 'États-Unis', rent: 1.0, salary: 1.0, tax: 0.21, markets: ['BOX', 'MMA', 'NFL'], blurb: 'Capitale mondiale des combats : siège de l\'UFC et des grands galas de boxe.' },
  { id: 'monaco', name: 'Monaco', country: 'Monaco', rent: 2.2, salary: 1.5, tax: 0.25, markets: ['F1', 'F2', 'ATP', 'WTA'], blurb: 'Résidence des pilotes et des joueurs de tennis. Très cher, très prestigieux.' },
  { id: 'riyad', name: 'Riyad', country: 'Arabie saoudite', rent: 0.9, salary: 1.1, tax: 0.20, markets: ['KSA', 'BOX', 'MMA'], blurb: 'Saudi Pro League et méga-galas de boxe financés par le royaume.' },
];

// Ligues réelles (voir realdata.js). level = niveau moyen, wealth = multiplicateur de salaires/indemnités
export const LEAGUES = [...REAL_LEAGUES, ...REAL_LEAGUES_2, ...REAL_INDIVIDUAL.map((l) => ({ ...l, ind: true, clubs: [] }))];

export const CLUB_SUFFIX_FOOT = ['FC', 'Athletic', 'United', 'Sporting', 'Racing', 'Olympique', 'AS', 'Stade', 'Real', 'Inter', 'Dynamo', 'City', 'Étoile'];
export const CLUB_SUFFIX_BASK = ['Titans', 'Falcons', 'Royals', 'Storm', 'Kings', 'Wolves', 'Comets', 'Hawks', 'Giants', 'Blaze', 'Lions', 'Knights', 'Thunder', 'Pumas', 'Sharks', 'Rockets'];

export const POS = {
  foot: ['GB', 'DEF', 'MIL', 'ATT'],
  bask: ['MEN', 'ARR', 'AIL', 'AF', 'PIV'],
  nfl: ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'],
  mlb: ['SP', 'RP', 'C', '1B', '2B', '3B', 'SS', 'OF', 'DH'],
  auto: ['PIL'],
  tennis: ['ATP', 'WTA'],
  boxe: ['HEAVY', 'CRUISER', 'LHEAVY', 'SMID', 'MID', 'WELTER', 'LIGHT', 'FEATHER', 'BANTAM'],
  mma: ['HEAVY', 'LHEAVY', 'MID', 'WELTER', 'LIGHT', 'FEATHER', 'BANTAM', 'FLY'],
};
// Répartition des postes dans un effectif généré
export const POS_WEIGHT = {
  nfl: { QB: 2, RB: 2, WR: 4, TE: 2, OL: 6, DL: 5, LB: 4, CB: 4, S: 3, K: 1 },
  mlb: { SP: 6, RP: 7, C: 2, '1B': 2, '2B': 2, '3B': 2, SS: 2, OF: 5, DH: 1 },
};
export const POS_LABEL = {
  GB: 'Gardien', DEF: 'Défenseur', MIL: 'Milieu', ATT: 'Attaquant',
  MEN: 'Meneur', ARR: 'Arrière', AIL: 'Ailier', AF: 'Ailier fort', PIV: 'Pivot',
  QB: 'Quarterback', RB: 'Running back', WR: 'Wide receiver', TE: 'Tight end', OL: 'Ligne offensive', DL: 'Ligne défensive', LB: 'Linebacker', CB: 'Cornerback', S: 'Safety', K: 'Kicker',
  SP: 'Lanceur partant', RP: 'Releveur', C: 'Receveur', '1B': 'Première base', '2B': 'Deuxième base', '3B': 'Troisième base', SS: 'Arrêt-court', OF: 'Voltigeur', DH: 'Frappeur désigné',
  PIL: 'Pilote', ATP: 'Simple messieurs', WTA: 'Simple dames',
  HEAVY: 'Poids lourds', CRUISER: 'Lourds-légers', LHEAVY: 'Mi-lourds', SMID: 'Super-moyens', MID: 'Poids moyens', WELTER: 'Welters', LIGHT: 'Poids légers', FEATHER: 'Poids plumes', BANTAM: 'Poids coqs', FLY: 'Poids mouches',
};

// team : sport d'équipe (clubs, championnats) · ind : sport individuel · mode : type de classement
// squad : taille d'effectif · xi : titulaires · retire : âge de retraite · cy : saison sur l'année civile (semaine de reprise)
export const SPORTS = {
  foot: { id: 'foot', name: 'Football', icon: '⚽', available: true, team: true, mode: 'foot', squad: 18, xi: 11, retire: 34, fees: true,
    desc: 'Mercato été/hiver, transferts avec indemnités, commissions plafonnées à 3-5 %.' },
  bask: { id: 'bask', name: 'Basket', icon: '🏀', available: true, team: true, mode: 'wpct', squad: 12, xi: 8, retire: 35, draft: { lg: 'LPA', wy: 50, n: 30 },
    desc: 'NBA, EuroLeague : draft en juin, agence libre en juillet, commission plafonnée à 4 %.' },
  nfl: { id: 'nfl', name: 'Football américain', icon: '🏈', available: true, team: true, mode: 'wpct', squad: 28, xi: 22, retire: 33, draft: { lg: 'NFL', wy: 42, n: 40 },
    desc: 'NFL : 32 franchises, agence libre en mars, draft fin avril, Super Bowl en février. Commission plafonnée à 3 %.' },
  mlb: { id: 'mlb', name: 'Baseball', icon: '⚾', available: true, team: true, mode: 'wpct', squad: 26, xi: 13, retire: 37, cy: 34, draft: { lg: 'MLB', wy: 1, n: 30 },
    desc: 'MLB : 162 matchs de mars à septembre, World Series en octobre, agence libre l\'hiver. Commission d\'usage 4-5 %.' },
  auto: { id: 'auto', name: 'Sport auto', icon: '🏎️', available: true, team: true, mode: 'race', squad: 2, xi: 2, retire: 40, cy: 33,
    desc: 'Formule 1 et Formule 2 : 24 Grands Prix, 22 baquets, contrats des pilotes et sponsors personnels. Commission 10 à 20 %.' },
  tennis: { id: 'tennis', name: 'Tennis', icon: '🎾', available: true, ind: true, retire: 35, cy: 26,
    desc: 'Circuits ATP et WTA : Grands Chelems, Masters 1000, classement mondial. Commission sur les gains et surtout le sponsoring.' },
  boxe: { id: 'boxe', name: 'Boxe', icon: '🥊', available: true, ind: true, combat: true, retire: 38, cy: 26,
    desc: 'Combats négociés avec les promoteurs, ceintures mondiales, bourses de plusieurs millions. Commission sur la bourse jusqu\'à 33 %.' },
  mma: { id: 'mma', name: 'MMA', icon: '🥋', available: true, ind: true, combat: true, retire: 38, cy: 26,
    desc: 'UFC, PFL et autres ligues : bourses et primes de victoire, ceintures par catégorie. Commission de 10 à 20 %.' },
};
export const SPORT_IDS = Object.keys(SPORTS);
export const TEAM_SPORTS = SPORT_IDS.filter((k) => SPORTS[k].team);

// Règles de commission inspirées des règlements réels (FIFA FFAR 2023, NBPA, usages du sponsoring).
export const COMMISSION_RULES = {
  foot: { salaryDefault: 0.08, salaryCap: 0.08, salaryCapRich: 0.05, richThreshold: 200000, transferDefault: 0.10, transferBase: 0.10, transferCap: 0.15,
    note: 'Salaire : 8 % pour un joueur qui gagne moins de 200 000 €/an, 3 à 5 % au-dessus. Indemnité de transfert : 10 %, jusqu\'à 15 % pour un transfert négocié, si l\'agence est réputée et le joueur satisfait. Mandat de 2 ans maximum.' ,
    mandateMaxYears: 2 },
  bask: { salaryDefault: 0.05, salaryCap: 0.05, transferDefault: 0, transferCap: 0,
    note: 'Basket : 5 % du contrat de jeu. Pas d\'indemnités de transfert en NBA.',
    mandateMaxYears: 3 },
  nfl: { salaryDefault: 0.05, salaryCap: 0.05, transferDefault: 0, transferCap: 0, mandateMaxYears: 3, base: 'le contrat',
    note: 'NFL : 5 % du contrat du joueur. Pas d\'indemnités de transfert : les joueurs changent d\'équipe en fin de contrat (agence libre) ou par échange.' },
  mlb: { salaryDefault: 0.05, salaryCap: 0.05, transferDefault: 0, transferCap: 0, mandateMaxYears: 3, base: 'le contrat',
    note: 'Baseball (MLBPA) : pas de plafond officiel, l\'usage est de 4 à 5 % du contrat. Agence libre l\'hiver, après les World Series.' },
  auto: { salaryDefault: 0.10, salaryCap: 0.20, transferDefault: 0, transferCap: 0, mandateMaxYears: 3, base: 'le salaire',
    note: 'Pilotes : pas de règlement fédéral sur les managers. L\'usage est de 10 à 20 % du salaire versé par l\'écurie, plus les sponsors personnels. Les jeunes pilotes (hors F1) paient aussi des honoraires de gestion mensuels.' },
  tennis: { salaryDefault: 0.10, salaryCap: 0.20, transferDefault: 0, transferCap: 0, mandateMaxYears: 3, base: 'les gains en tournoi',
    note: 'Tennis : pas de plafond. Les agences prennent en général autour de 10 % des gains en tournoi et 15 à 20 % du sponsoring, qui fait l\'essentiel des revenus des joueurs.' },
  boxe: { salaryDefault: 0.15, salaryCap: 0.33, transferDefault: 0, transferCap: 0, mandateMaxYears: 3, base: 'la bourse',
    note: 'Boxe : de nombreuses commissions athlétiques plafonnent la part du manager à 33 % de la bourse. L\'usage est de 10 à 20 %.' },
  mma: { salaryDefault: 0.15, salaryCap: 0.20, transferDefault: 0, transferCap: 0, mandateMaxYears: 3, base: 'la bourse',
    note: 'MMA : les managers prennent en général 10 à 20 % de la bourse et des primes. Les contrats sont signés avec les organisations (UFC, PFL…).' },
  sponsor: { default: 0.15, min: 0.10, max: 0.20,
    note: 'Le sponsoring n\'est pas plafonné par les fédérations : 10 à 20 % selon les usages. C\'est la vraie source d\'argent de l\'agence.' },
};

// Locaux : capacité, loyer mensuel de base (€), bonus de prestige
export const OFFICES = [
  { lvl: 1, name: 'Petit bureau loué', cap: 6, rent: 2500, prestige: 0, desc: 'Point de départ, coût faible.' },
  { lvl: 2, name: 'Bureau moyen', cap: 15, rent: 9000, prestige: 4, desc: 'Salle de réunion : meilleure image auprès des joueurs.' },
  { lvl: 3, name: 'Étage entier', cap: 40, rent: 28000, prestige: 8, desc: 'Permet plusieurs divisions sur place.' },
  { lvl: 4, name: 'Immeuble', cap: 120, rent: 85000, prestige: 13, desc: 'Prestige fort, attire les meilleurs agents.' },
  { lvl: 5, name: 'Siège emblématique (tour)', cap: 300, rent: 240000, prestige: 20, desc: 'Symbole d\'agence mondiale, bonus de réputation.' },
];

export const ROLES = {
  agent: { name: 'Agent', plural: 'Agents', icon: '🤝', baseSalary: 3200, phase: 1 },
  scout: { name: 'Recruteur', plural: 'Recruteurs', icon: '🔭', baseSalary: 2600, phase: 1 },
  analyst: { name: 'Analyste', plural: 'Analystes', icon: '📊', baseSalary: 2800, phase: 1 },
  secretary: { name: 'Secrétaire', plural: 'Secrétaires', icon: '🗂️', baseSalary: 1900, phase: 1 },
  director: { name: 'Directeur de division', plural: 'Directeurs de division', icon: '🎯', baseSalary: 7500, phase: 1, exec: true },
  coo: { name: 'Directeur des opérations', plural: 'Direction des opérations', icon: '🧭', baseSalary: 12000, phase: 1, minOffice: 2, exec: true },
  cmo: { name: 'Directeur marketing', plural: 'Direction marketing', icon: '📣', baseSalary: 7000, phase: 1, exec: true },
  cfo: { name: 'Directeur financier', plural: 'Direction financière', icon: '💹', baseSalary: 8000, phase: 1, exec: true },
  drh: { name: 'Directeur des ressources humaines', plural: 'Ressources humaines', icon: '🧑‍💼', baseSalary: 6500, phase: 1, exec: true },
  manager: { name: 'Responsable de bureau régional', plural: 'Responsables de bureau', icon: '📍', baseSalary: 5000, phase: 1, exec: true },
};

// Postes de direction : qui peut les occuper et ce qu'il faut savoir faire
// req : compétence minimale pour le poste (sur 20) · lead : management minimal
export const POSTS = {
  coo: { role: 'coo', name: 'Directeur des opérations', req: 12, lead: 11, desc: 'Coordonne toutes les divisions et les directeurs. Prend les décisions des divisions sans directeur, vous envoie un rapport trimestriel et vous soulage (moins de fatigue).' },
  cmo: { role: 'cmo', name: 'Directeur marketing', req: 10, lead: 8, desc: 'Fait connaître l\'agence : gère le budget marketing (notoriété, attirer des clients ou des marques).' },
  cfo: { role: 'cfo', name: 'Directeur financier', req: 10, lead: 8, desc: 'Optimise les impôts, place la trésorerie, obtient de meilleurs taux et vous fait un rapport financier chaque mois.' },
  drh: { role: 'drh', name: 'Directeur des ressources humaines', req: 10, lead: 8, desc: 'Moral du staff, contrats, stagiaires, demandes d\'augmentation, formations moins chères et meilleurs candidats.' },
  div: { role: 'director', name: 'Directeur de division', req: 10, lead: 9, desc: 'Dirige une division : analyse et négocie chaque dossier avant de vous le transmettre, décide seul seulement de ce que vous lui confiez, apporte des pistes de son réseau et vous fait un rapport chaque mois.' },
  br: { role: 'manager', name: 'Responsable de bureau régional', req: 9, lead: 7, desc: 'Fait vivre un bureau régional : plus de réputation et de détection sur ses marchés, clients locaux mieux suivis.' },
};

// Décisions qu'un directeur peut prendre seul si vous l'y autorisez (sinon il analyse, négocie et vous transmet)
// def : autorisé par défaut (les décisions basiques) · scope : div (directeur de division / opérations), coo, rh
export const DECISIONS = {
  report: { name: 'Rapports de recrutement', desc: 'Démarcher les joueurs que son analyse juge rentables, classer les autres.', def: true, scope: 'div' },
  conflict: { name: 'Conflits entre agents', desc: 'Confier le dossier à l\'agent le plus adapté.', def: true, scope: 'div' },
  mandate: { name: 'Renouvellements de mandat', desc: 'Renouveler aux conditions demandées, rencontrer un client qui hésite.', def: true, scope: 'div' },
  sponsor: { name: 'Contrats de sponsoring', desc: 'Signer après avoir négocié.', def: false, scope: 'div' },
  contract: { name: 'Contrats en club', desc: 'Joueurs libres, draft, agence libre : signer après négociation.', def: false, scope: 'div' },
  renewal: { name: 'Prolongations de contrat', desc: 'Accepter ou refuser une prolongation après négociation.', def: false, scope: 'div' },
  transfer: { name: 'Transferts', desc: 'Accepter ou refuser un transfert après négociation.', def: false, scope: 'div' },
  fight: { name: 'Combats', desc: 'Accepter ou refuser un combat après négociation de la bourse.', def: false, scope: 'div', combat: true },
  poach: { name: 'Tentatives de débauchage', desc: 'Retenir ou laisser partir un client approché par un rival.', def: false, scope: 'div' },
  scandal: { name: 'Scandales', desc: 'Cellule de crise ou silence.', def: false, scope: 'div' },
  inquiry: { name: 'Enquêtes de la fédération', desc: 'Mandater un cabinet d\'avocats.', def: false, scope: 'coo' },
  raise: { name: 'Demandes d\'augmentation', desc: 'Accorder ou refuser selon ce que rapporte la personne.', def: false, scope: 'rh' },
  staffct: { name: 'Fins de contrat et stages', desc: 'Prolonger, embaucher un stagiaire ou laisser partir, après négociation.', def: false, scope: 'rh' },
};
export const DIV_GOALS = {
  balanced: { name: 'Équilibre', icon: '⚖️', desc: 'Un peu de tout, sans priorité.' },
  growth: { name: 'Croissance', icon: '📈', desc: 'Signer plus de clients : le directeur lance lui-même des démarchages.' },
  profit: { name: 'Rentabilité', icon: '💶', desc: 'Réduire les frais de la division et négocier plus dur.' },
  youth: { name: 'Jeunes talents', icon: '🌱', desc: 'Repérer et signer les meilleurs jeunes (21 ans et moins).' },
  sponsor: { name: 'Sponsoring', icon: '💼', desc: 'Trouver plus de contrats de sponsoring pour les clients.' },
  retain: { name: 'Fidélisation', icon: '🤝', desc: 'Garder les clients heureux : satisfaction en hausse, moins de départs.' },
};
export const VISIONS = {
  croissance: { name: 'Croissance', icon: '🚀', desc: 'Démarchages plus efficaces et réputation qui monte plus vite.' },
  rentabilite: { name: 'Rentabilité', icon: '💶', desc: 'Frais de déplacement et de bases de données réduits de 15 %, moins de demandes d\'augmentation.' },
  excellence: { name: 'Excellence du service', icon: '⭐', desc: 'Clients plus satisfaits, débauchages plus rares.' },
  international: { name: 'Expansion internationale', icon: '🌍', desc: 'Bureaux régionaux plus efficaces, détection renforcée hors de votre ville.' },
  talents: { name: 'Pépinière de talents', icon: '🌱', desc: 'Les jeunes (21 ans et moins) signent plus facilement chez vous.' },
};
export const MKT_FOCUS = {
  brand: { name: 'Notoriété', icon: '📢', desc: 'Campagnes, médias, événements : la réputation monte dans toutes les divisions.' },
  clients: { name: 'Attirer des sportifs', icon: '🎯', desc: 'Contenus, présence au bord des terrains : les démarchages réussissent plus souvent.' },
  sponsors: { name: 'Attirer les marques', icon: '💼', desc: 'Salons, réseau des marques : plus d\'offres de sponsoring pour vos clients.' },
};
export const COURSES = {
  mgmt: { name: 'Formation au management', icon: '🎓', weeks: 10, cost: 15000, gain: { lead: 3 }, desc: 'Management +3' },
  exec: { name: 'Programme de dirigeant (Executive MBA)', icon: '🏛️', weeks: 20, cost: 45000, gain: { lead: 4, rig: 1, net: 1 }, desc: 'Management +4, rigueur +1, réseau +1' },
  fin: { name: 'Formation finance et gestion', icon: '💹', weeks: 8, cost: 12000, gain: { rig: 2 }, desc: 'Rigueur +2' },
  com: { name: 'Formation marketing et communication', icon: '📣', weeks: 8, cost: 12000, gain: { net: 2, rel: 1 }, desc: 'Réseau +2, relationnel +1' },
  nego: { name: 'Formation à la négociation', icon: '🤝', weeks: 8, cost: 10000, gain: { neg: 2 }, desc: 'Négociation +2' },
};

export const ATTRS = {
  neg: 'Négociation', net: 'Réseau', det: 'Détection', rig: 'Rigueur', rel: 'Relationnel', lead: 'Management', amb: 'Ambition', loy: 'Loyauté',
};

export const RIVAL_NAMES = [
  'Atlas Sports Group', 'Prime Athletes', 'Lion d\'Or Management', 'Sterling & Co', 'Global Talent Partners', 'Apex Representation',
  'Nova Sports', 'Hexagone Agents', 'Union Athletic Agency', 'Meridian Sports', 'Pinnacle Sports Mgmt', 'Ébène Talents',
  'Crown Athletes', 'Vantage Group', 'Iberia Fútbol Agency', 'Baobab Sports', 'Northstar Representation', 'Elite Mandats',
  'Azur Sports Conseil', 'Titan Talent', 'Horizon Athletes', 'Sankofa Management', 'Victory Lane Agency', 'Alpha Signature',
  'Blue Line Sports', 'Courtside Partners', 'Fullback Agency', 'Gold Coast Talents', 'Kinetic Sports', 'Legacy Players Group',
  'Mosaic Athletes', 'Noble Sports', 'Orbit Management', 'Pavilion Agency', 'Quantum Sports', 'Riviera Talents',
  'Summit Mandate', 'Teranga Sports', 'Ubuntu Athletes', 'Vertex Agency', 'Westside Hoops Mgmt', 'Zénith Représentation',
  'Black Star Agency', 'Sahel Sports', 'Lagune Management', 'Rhein Sport Berater', 'Calcio Procuratori', 'Lusitania Agentes',
  'Empire Hoops', 'Diamond Court Agency',
  'Gridiron Elite Sports', 'Touchdown Talent Group', 'Bullpen Partners', 'Home Run Agency', 'Paddock Partners', 'Pole Position Management',
  'Baseline Tennis Group', 'Grand Chelem Conseil', 'Knockout Management', 'Ringside Partners', 'Cage Masters Management', 'Fight Capital',
];

export const BRANDS = ['Strydon', 'Velox', 'Nordline', 'Kairo Sport', 'Aurum Watches', 'Pulse Energy', 'Zenith Mobile', 'Baobab Telecom',
  'Atlas Banque', 'Orion Motors', 'Sahara Drinks', 'Lumen Audio', 'Kente Wear', 'Apex Gaming', 'BluePeak Airlines', 'Mansa Pay'];
// Partenaires locaux (petits contrats) pour les sportifs encore peu connus
export const LOCAL_BRANDS = ['Banque Horizon', 'Garage Central Auto', 'FitZone Clubs', 'Brasserie du Port', 'Mobilia Télécom', 'Savana Boissons', 'Équipements Kora', 'Assurances Lagune', 'Pharmacie Santé+', 'Restaurant Le Podium'];

export const GOALS = {
  bigclub: 'Jouer dans un grand club',
  money: 'Gagner plus d\'argent',
  playtime: 'Avoir du temps de jeu',
  family: 'Rester près de sa famille',
};

export const PERSONALITIES = {
  pro: { name: 'Professionnel', scandal: 0.2, loyal: 1.1 },
  ambitieux: { name: 'Ambitieux', scandal: 0.6, loyal: 0.8 },
  loyal: { name: 'Fidèle', scandal: 0.3, loyal: 1.4 },
  flambeur: { name: 'Flambeur', scandal: 2.2, loyal: 0.9 },
  discret: { name: 'Discret', scandal: 0.1, loyal: 1.1 },
  caractériel: { name: 'Caractériel', scandal: 2.0, loyal: 0.7 },
};

export const DIFFICULTIES = {
  petit: { name: 'Petit fonds', label: 'Difficile', cash: 120000, staff: { agent: 1, scout: 1 }, clients: 3, investor: 0,
    desc: '120 000 € de capital. Un agent, un recruteur. Chaque euro compte.' },
  moyen: { name: 'Fonds moyen', label: 'Normal', cash: 450000, staff: { agent: 2, scout: 1, secretary: 1 }, clients: 4, investor: 0,
    desc: '450 000 € de capital. Deux agents, un recruteur, une secrétaire.' },
  gros: { name: 'Gros fonds', label: 'Facile', cash: 1500000, staff: { agent: 2, scout: 1, analyst: 1, secretary: 1 }, clients: 5, investor: 0.25,
    desc: '1,5 M€ de capital, mais un investisseur détient déjà 25 % de l\'agence.' },
};

export const PURCHASES = [
  { id: 'montre', name: 'Montre de luxe', icon: '⌚', price: 25000, image: 2, appreciate: 0.02, vol: 0.08 },
  { id: 'voiture', name: 'Berline allemande', icon: '🚗', price: 90000, image: 3, appreciate: -0.12, vol: 0.05 },
  { id: 'sportive', name: 'Voiture de sport', icon: '🏎️', price: 280000, image: 6, appreciate: -0.10, vol: 0.08 },
  { id: 'appart', name: 'Appartement en ville', icon: '🏢', price: 450000, image: 4, appreciate: 0.04, vol: 0.05 },
  { id: 'villa', name: 'Villa avec piscine', icon: '🏡', price: 1800000, image: 9, appreciate: 0.05, vol: 0.06 },
  { id: 'art', name: 'Œuvre d\'art contemporain', icon: '🖼️', price: 350000, image: 5, appreciate: 0.06, vol: 0.18 },
  { id: 'yacht', name: 'Yacht', icon: '🛥️', price: 6000000, image: 14, appreciate: -0.08, vol: 0.08 },
  { id: 'jet', name: 'Jet privé', icon: '🛩️', price: 18000000, image: 20, appreciate: -0.07, vol: 0.08 },
];

// Placements du PDG (rendement annuel moyen mu, volatilité annuelle vol, frais à l'achat fee)
export const INVESTMENTS = [
  { id: 'livret', name: 'Livret d\'épargne', icon: '🏦', mu: 0.025, vol: 0, fee: 0, min: 1000, risk: 'Aucun risque', desc: 'Intérêts versés chaque mois, argent disponible à tout moment.' },
  { id: 'oblig', name: 'Obligations d\'État', icon: '📜', mu: 0.035, vol: 0.05, fee: 0.005, min: 5000, risk: 'Faible', desc: 'Placement prudent, rendement régulier.' },
  { id: 'actions', name: 'Actions (indice mondial)', icon: '📈', mu: 0.07, vol: 0.16, fee: 0.005, min: 5000, risk: 'Moyen', desc: 'Monte en moyenne sur le long terme, avec des années rouges.' },
  { id: 'tech', name: 'Actions technologiques', icon: '💻', mu: 0.10, vol: 0.30, fee: 0.005, min: 5000, risk: 'Élevé', desc: 'Fort potentiel, fortes secousses.' },
  { id: 'immo', name: 'Immobilier locatif', icon: '🏘️', mu: 0.02, vol: 0.05, fee: 0.07, min: 50000, rent: 0.045, risk: 'Faible', desc: 'Loyers de 4,5 %/an versés chaque mois. 7 % de frais de notaire à l\'achat.' },
  { id: 'crypto', name: 'Cryptomonnaies', icon: '🪙', mu: 0.10, vol: 0.75, fee: 0.01, min: 1000, risk: 'Très élevé', desc: 'Spéculatif : peut doubler ou s\'effondrer en quelques mois.' },
  { id: 'startup', name: 'Start-up du sport (capital-risque)', icon: '🚀', mu: 0, vol: 0, fee: 0, min: 25000, venture: true, risk: 'Extrême', desc: 'Argent bloqué. La plupart échouent, certaines sont rachetées 3 à 10 fois la mise.' },
];

export const VACATIONS = [
  { id: 'weekend', name: 'Week-end à la plage', weeks: 1, price: 3000, energy: 25 },
  { id: 'safari', name: 'Safari en Tanzanie', weeks: 2, price: 15000, energy: 55 },
  { id: 'tour', name: 'Tour du monde en première', weeks: 3, price: 60000, energy: 90 },
];

export const CURRENCIES = {
  EUR: { symbol: '€', rate: 1, name: 'Euro' },
  USD: { symbol: '$', rate: 1.08, name: 'Dollar' },
  XOF: { symbol: 'FCFA', rate: 655.957, name: 'Franc CFA' },
};

// ---------- Entreprise : investisseurs, conseil, banque ----------
// part : fourchette de capital demandée · seats : sièges au conseil · demand : exigence (croissance, dividendes, prudence)
// perk : avantage apporté (réputation dans un sport, réseau…)
export const INVESTOR_TYPES = [
  { id: 'angel', name: 'Business angel', icon: '😇', min: 0.04, max: 0.12, seats: 0, demand: 'aucune', patience: 1.3, names: ['Kofi Mensah (entrepreneur)', 'Claire Fontaine (ex-banquière)', 'Ibrahim Sow (homme d\'affaires)', 'Marco Bellini (industriel)'],
    desc: 'Petit ticket, patient, ne siège pas au conseil.' },
  { id: 'star', name: 'Ancienne star du sport', icon: '🌟', min: 0.05, max: 0.15, seats: 1, demand: 'image', patience: 1.1, perk: 'rep', names: ['Une légende du football africain', 'Un ancien meneur NBA', 'Un ancien champion de boxe', 'Une ancienne numéro 1 mondiale de tennis'],
    desc: 'Apporte son réseau : +5 de réputation dans son sport. Un siège au conseil.' },
  { id: 'fonds', name: 'Fonds de capital-investissement', icon: '🏦', min: 0.15, max: 0.35, seats: 1, demand: 'croissance', patience: 0.8, names: ['Kintampo Capital', 'Atlantic Growth Partners', 'Sahel Equity', 'Northbridge Capital', 'Rive Gauche Investissement'],
    desc: 'Gros ticket. Exige de la croissance et une sortie dans quelques années.' },
  { id: 'media', name: 'Groupe médias et sport', icon: '📺', min: 0.20, max: 0.45, seats: 2, demand: 'dividendes', patience: 1.0, perk: 'sponsor', names: ['Groupe Horizon Médias', 'Pan-African Sports Network', 'Stellar Media Group'],
    desc: 'Très gros ticket, deux sièges. Ouvre ses carnets de marques (sponsoring plus fréquent). Attend des dividendes.' },
  { id: 'souverain', name: 'Fonds souverain', icon: '🏛️', min: 0.20, max: 0.40, seats: 2, demand: 'prestige', patience: 0.9, names: ['Fonds d\'investissement du Golfe', 'Fonds stratégique national'],
    desc: 'Ticket énorme. Veut une agence dans le top mondial.' },
];
export const DIVIDEND_TAX = 0.30; // prélèvement forfaitaire sur les dividendes du PDG
export const OFFICE_PRICE_YEARS = 13; // prix d'achat d'un local = 13 ans de loyer
