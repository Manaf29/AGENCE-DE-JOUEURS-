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

export const NAT_LABEL = {
  FRA: 'France', TGO: 'Togo', CIV: "Côte d'Ivoire", SEN: 'Sénégal', NGA: 'Nigeria', GHA: 'Ghana', CMR: 'Cameroun',
  ESP: 'Espagne', ENG: 'Angleterre', ITA: 'Italie', GER: 'Allemagne', POR: 'Portugal', BRA: 'Brésil', USA: 'États-Unis',
  SRB: 'Serbie', KSA: 'Arabie saoudite',
};

export const NAT_FLAG = {
  FRA: '🇫🇷', TGO: '🇹🇬', CIV: '🇨🇮', SEN: '🇸🇳', NGA: '🇳🇬', GHA: '🇬🇭', CMR: '🇨🇲', ESP: '🇪🇸', ENG: '🏴', ITA: '🇮🇹',
  GER: '🇩🇪', POR: '🇵🇹', BRA: '🇧🇷', USA: '🇺🇸', SRB: '🇷🇸', KSA: '🇸🇦',
};

// Villes possibles pour le siège. rent = multiplicateur de loyer, tax = impôt sur les bénéfices,
// markets = ligues "proches" (bonus de réputation et de détection), salary = multiplicateur des salaires du staff.
export const CITIES = [
  { id: 'lome', name: 'Lomé', country: 'Togo', rent: 0.35, salary: 0.4, tax: 0.27, markets: ['AFR', 'BAFR'], blurb: 'Coûts très bas, vivier ouest-africain, loin des grands marchés.' },
  { id: 'abidjan', name: 'Abidjan', country: "Côte d'Ivoire", rent: 0.45, salary: 0.45, tax: 0.25, markets: ['AFR', 'BAFR'], blurb: 'Hub du football ouest-africain, liens forts avec la France.' },
  { id: 'dakar', name: 'Dakar', country: 'Sénégal', rent: 0.4, salary: 0.42, tax: 0.30, markets: ['AFR', 'BAFR'], blurb: 'Académies réputées, talents exportés partout en Europe.' },
  { id: 'lagos', name: 'Lagos', country: 'Nigeria', rent: 0.5, salary: 0.45, tax: 0.30, markets: ['AFR', 'BAFR'], blurb: 'Énorme bassin de joueurs, marché du sponsoring en croissance.' },
  { id: 'paris', name: 'Paris', country: 'France', rent: 1.2, salary: 1.1, tax: 0.25, markets: ['FRA', 'FRA2', 'BFRA'], blurb: 'Accès à la Ligue française et aux talents francophones.' },
  { id: 'londres', name: 'Londres', country: 'Royaume-Uni', rent: 1.5, salary: 1.25, tax: 0.25, markets: ['ENG'], blurb: 'Le championnat le plus riche du monde, mais loyers très chers.' },
  { id: 'madrid', name: 'Madrid', country: 'Espagne', rent: 1.0, salary: 1.0, tax: 0.25, markets: ['ESP', 'POR', 'BEUR'], blurb: 'Porte d\'entrée de la péninsule ibérique et de l\'Euroligue.' },
  { id: 'newyork', name: 'New York', country: 'États-Unis', rent: 1.6, salary: 1.35, tax: 0.28, markets: ['LPA', 'USA'], blurb: 'Capitale du basket pro et du sponsoring.' },
  { id: 'losangeles', name: 'Los Angeles', country: 'États-Unis', rent: 1.4, salary: 1.3, tax: 0.29, markets: ['LPA', 'USA'], blurb: 'Stars, médias et marques : le paradis du sponsoring.' },
];

// level = niveau moyen des joueurs, wealth = multiplicateur de salaires/indemnités
export const LEAGUES = [
  // Football
  { id: 'ENG', sport: 'foot', name: 'Premier Division', country: 'Angleterre', nat: 'ENG', level: 72, wealth: 2.4, clubs: 10,
    cities: ['Londres', 'Manchester', 'Liverpool', 'Birmingham', 'Newcastle', 'Leeds', 'Brighton', 'Southampton', 'Nottingham', 'Bristol'] },
  { id: 'ESP', sport: 'foot', name: 'Liga Primera', country: 'Espagne', nat: 'ESP', level: 70, wealth: 1.5, clubs: 10,
    cities: ['Madrid', 'Barcelone', 'Séville', 'Valence', 'Bilbao', 'Saint-Sébastien', 'Vigo', 'Malaga', 'Saragosse', 'Grenade'] },
  { id: 'ITA', sport: 'foot', name: 'Serie Prima', country: 'Italie', nat: 'ITA', level: 69, wealth: 1.3, clubs: 10,
    cities: ['Milan', 'Turin', 'Rome', 'Naples', 'Florence', 'Bergame', 'Bologne', 'Gênes', 'Vérone', 'Udine'] },
  { id: 'GER', sport: 'foot', name: 'Bundesliga Eins', country: 'Allemagne', nat: 'GER', level: 69, wealth: 1.3, clubs: 10,
    cities: ['Munich', 'Dortmund', 'Leipzig', 'Leverkusen', 'Francfort', 'Stuttgart', 'Berlin', 'Fribourg', 'Brême', 'Hambourg'] },
  { id: 'FRA', sport: 'foot', name: 'Ligue Élite', country: 'France', nat: 'FRA', level: 66, wealth: 1.0, clubs: 10,
    cities: ['Paris', 'Marseille', 'Lyon', 'Monaco', 'Lille', 'Rennes', 'Nice', 'Lens', 'Nantes', 'Strasbourg'] },
  { id: 'POR', sport: 'foot', name: 'Primeira Liga', country: 'Portugal', nat: 'POR', level: 62, wealth: 0.55, clubs: 8,
    cities: ['Lisbonne', 'Porto', 'Braga', 'Guimarães', 'Coimbra', 'Faro', 'Setúbal', 'Funchal'] },
  { id: 'KSA', sport: 'foot', name: 'Pro League Saoudienne', country: 'Arabie saoudite', nat: 'KSA', level: 62, wealth: 1.8, clubs: 8,
    cities: ['Riyad', 'Djeddah', 'Dammam', 'La Mecque', 'Médine', 'Abha', 'Taïf', 'Buraydah'] },
  { id: 'USA', sport: 'foot', name: 'Soccer League US', country: 'États-Unis', nat: 'USA', level: 58, wealth: 0.6, clubs: 8,
    cities: ['Los Angeles', 'Miami', 'Atlanta', 'Seattle', 'New York', 'Columbus', 'Austin', 'Philadelphie'] },
  { id: 'FRA2', sport: 'foot', name: 'Ligue Deux', country: 'France', nat: 'FRA', level: 55, wealth: 0.22, clubs: 8,
    cities: ['Bordeaux', 'Saint-Étienne', 'Caen', 'Metz', 'Grenoble', 'Amiens', 'Guingamp', 'Bastia'] },
  { id: 'AFR', sport: 'foot', name: 'Super Ligue Afrique de l\'Ouest', country: 'Afrique de l\'Ouest', nat: 'AFR', level: 47, wealth: 0.05, clubs: 10,
    cities: ['Lomé', 'Abidjan', 'Dakar', 'Lagos', 'Accra', 'Douala', 'Kumasi', 'Bamako', 'Kara', 'Thiès'] },
  // Basket
  { id: 'LPA', sport: 'bask', name: 'Ligue Pro Américaine', country: 'États-Unis', nat: 'USA', level: 70, wealth: 1.0, clubs: 16,
    cities: ['New York', 'Los Angeles', 'Chicago', 'Boston', 'Miami', 'Dallas', 'Denver', 'Phoenix', 'Atlanta', 'Houston', 'Seattle', 'Oakland', 'Detroit', 'Toronto', 'Orlando', 'Memphis'] },
  { id: 'BEUR', sport: 'bask', name: 'Euro Ligue', country: 'Europe', nat: 'EUR', level: 60, wealth: 0.13, clubs: 10,
    cities: ['Madrid', 'Barcelone', 'Istanbul', 'Athènes', 'Le Pirée', 'Belgrade', 'Milan', 'Kaunas', 'Tel-Aviv', 'Munich'] },
  { id: 'BFRA', sport: 'bask', name: 'Basket Élite France', country: 'France', nat: 'FRA', level: 52, wealth: 0.05, clubs: 8,
    cities: ['Villeurbanne', 'Monaco', 'Paris', 'Strasbourg', 'Limoges', 'Bourg', 'Dijon', 'Nanterre'] },
  { id: 'BAFR', sport: 'bask', name: 'Ligue Africaine de Basket', country: 'Afrique', nat: 'AFR', level: 44, wealth: 0.02, clubs: 8,
    cities: ['Dakar', 'Lagos', 'Abidjan', 'Lomé', 'Le Caire', 'Kigali', 'Luanda', 'Yaoundé'] },
];

export const CLUB_SUFFIX_FOOT = ['FC', 'Athletic', 'United', 'Sporting', 'Racing', 'Olympique', 'AS', 'Stade', 'Real', 'Inter', 'Dynamo', 'City', 'Étoile'];
export const CLUB_SUFFIX_BASK = ['Titans', 'Falcons', 'Royals', 'Storm', 'Kings', 'Wolves', 'Comets', 'Hawks', 'Giants', 'Blaze', 'Lions', 'Knights', 'Thunder', 'Pumas', 'Sharks', 'Rockets'];

export const POS = {
  foot: ['GB', 'DEF', 'MIL', 'ATT'],
  bask: ['MEN', 'ARR', 'AIL', 'AF', 'PIV'],
};
export const POS_LABEL = {
  GB: 'Gardien', DEF: 'Défenseur', MIL: 'Milieu', ATT: 'Attaquant',
  MEN: 'Meneur', ARR: 'Arrière', AIL: 'Ailier', AF: 'Ailier fort', PIV: 'Pivot',
};

export const SPORTS = {
  foot: { id: 'foot', name: 'Football', icon: '⚽', available: true },
  bask: { id: 'bask', name: 'Basket', icon: '🏀', available: true },
  nfl: { id: 'nfl', name: 'Football US', icon: '🏈', available: false, phase: 2 },
  tennis: { id: 'tennis', name: 'Tennis', icon: '🎾', available: false, phase: 2 },
  boxe: { id: 'boxe', name: 'Boxe', icon: '🥊', available: false, phase: 3 },
  mma: { id: 'mma', name: 'MMA', icon: '🥋', available: false, phase: 3 },
  auto: { id: 'auto', name: 'Sport auto', icon: '🏎️', available: false, phase: 3 },
};

// Règles de commission inspirées des règlements réels (FIFA FFAR 2023, NBPA, usages du sponsoring).
export const COMMISSION_RULES = {
  foot: { salaryDefault: 0.05, salaryCap: 0.05, salaryCapRich: 0.03, richThreshold: 200000, transferDefault: 0.08, transferCap: 0.10,
    note: 'Inspiré du règlement FIFA des agents (2023) : 3 % de la rémunération du joueur (5 % s\'il gagne moins de 200 000 $/an), jusqu\'à 10 % de l\'indemnité quand l\'agence représente aussi le club vendeur. Mandat de 2 ans maximum.' ,
    mandateMaxYears: 2 },
  bask: { salaryDefault: 0.04, salaryCap: 0.04, transferDefault: 0, transferCap: 0,
    note: 'Inspiré du règlement du syndicat des joueurs NBA : commission plafonnée à 4 % du contrat de jeu. Pas d\'indemnités de transfert en Ligue Pro Américaine.',
    mandateMaxYears: 3 },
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
  director: { name: 'Directeur de division', plural: 'Directeurs de division', icon: '🎯', baseSalary: 7500, phase: 1, minOffice: 2 },
};

export const ATTRS = {
  neg: 'Négociation', net: 'Réseau', det: 'Détection', rig: 'Rigueur', rel: 'Relationnel', amb: 'Ambition', loy: 'Loyauté',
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
];

export const BRANDS = ['Strydon', 'Velox', 'Nordline', 'Kairo Sport', 'Aurum Watches', 'Pulse Energy', 'Zenith Mobile', 'Baobab Telecom',
  'Atlas Banque', 'Orion Motors', 'Sahara Drinks', 'Lumen Audio', 'Kente Wear', 'Apex Gaming', 'BluePeak Airlines', 'Mansa Pay'];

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
  { id: 'montre', name: 'Montre de luxe', icon: '⌚', price: 25000, image: 2, appreciate: 0.02 },
  { id: 'voiture', name: 'Berline allemande', icon: '🚗', price: 90000, image: 3, appreciate: -0.12 },
  { id: 'sportive', name: 'Voiture de sport', icon: '🏎️', price: 280000, image: 6, appreciate: -0.10 },
  { id: 'appart', name: 'Appartement en ville', icon: '🏢', price: 450000, image: 4, appreciate: 0.04 },
  { id: 'villa', name: 'Villa avec piscine', icon: '🏡', price: 1800000, image: 9, appreciate: 0.05 },
  { id: 'art', name: 'Œuvre d\'art contemporain', icon: '🖼️', price: 350000, image: 5, appreciate: 0.06 },
  { id: 'yacht', name: 'Yacht', icon: '🛥️', price: 6000000, image: 14, appreciate: -0.08 },
  { id: 'jet', name: 'Jet privé', icon: '🛩️', price: 18000000, image: 20, appreciate: -0.07 },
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
