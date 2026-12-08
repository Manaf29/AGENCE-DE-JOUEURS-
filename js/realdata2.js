// Nouveaux sports : NFL, MLB, Formule 1 / Formule 2, tennis (ATP / WTA), boxe, MMA.
// Même format que realdata.js : "Nom|poste|année de naissance|nationalité|niveau" séparés par ";".
// Effectifs de référence fin 2025 - début 2026, complétés par des joueurs générés.
// Fichier fait pour être corrigé à la main : les transferts et signatures récents peuvent manquer.

// Équipes : [nom, prestige, effectif, conférence ou ligue]
export const REAL_LEAGUES_2 = [
  { id: 'NFL', sport: 'nfl', name: 'NFL', country: 'États-Unis', nat: 'USA', level: 68, wealth: 1.0, squad: 28, clubs: [
    ['Buffalo Bills', 88, "Josh Allen|QB|1996|USA|93;James Cook|RB|1999|USA|82;Dalton Kincaid|TE|1999|USA|78;Dion Dawkins|OL|1994|USA|82;Greg Rousseau|DL|2000|USA|80;Terrel Bernard|LB|1999|USA|79;Christian Benford|CB|2000|USA|78", 'AFC'],
    ['Miami Dolphins', 74, "Tua Tagovailoa|QB|1998|USA|79;Jaylen Waddle|WR|1998|USA|84;De'Von Achane|RB|2001|USA|84;Zach Sieler|DL|1995|USA|82;Jordyn Brooks|LB|1997|USA|80;Minkah Fitzpatrick|S|1996|USA|80", 'AFC'],
    ['New England Patriots', 86, "Drake Maye|QB|2002|USA|88;Stefon Diggs|WR|1993|USA|80;TreVeyon Henderson|RB|2002|USA|79;Hunter Henry|TE|1994|USA|78;Will Campbell|OL|2004|USA|76;Christian Gonzalez|CB|2002|USA|86;Milton Williams|DL|1999|USA|80;Harold Landry|LB|1996|USA|79", 'AFC'],
    ['New York Jets', 66, "Justin Fields|QB|1999|USA|72;Garrett Wilson|WR|2000|USA|85;Breece Hall|RB|2001|USA|80;Mason Taylor|TE|2004|USA|72;Olu Fashanu|OL|2002|USA|78;Jermaine Johnson|DL|1998|USA|77;Quincy Williams|LB|1996|USA|77", 'AFC'],
    ['Baltimore Ravens', 86, "Lamar Jackson|QB|1997|USA|92;Derrick Henry|RB|1994|USA|87;Zay Flowers|WR|2000|USA|82;Mark Andrews|TE|1995|USA|80;Kyle Hamilton|S|2001|USA|88;Roquan Smith|LB|1997|USA|86;Nnamdi Madubuike|DL|1997|USA|83;Marlon Humphrey|CB|1996|USA|82", 'AFC'],
    ['Cincinnati Bengals', 79, "Joe Burrow|QB|1996|USA|91;Ja'Marr Chase|WR|2000|USA|94;Tee Higgins|WR|1999|USA|84;Chase Brown|RB|2000|USA|78;Trey Hendrickson|DL|1994|USA|86;Logan Wilson|LB|1996|USA|77", 'AFC'],
    ['Pittsburgh Steelers', 80, "Aaron Rodgers|QB|1983|USA|78;DK Metcalf|WR|1997|USA|84;Jaylen Warren|RB|1998|USA|78;T.J. Watt|LB|1994|USA|90;Cameron Heyward|DL|1989|USA|84;Jalen Ramsey|CB|1994|USA|82;Pat Freiermuth|TE|1998|USA|76", 'AFC'],
    ['Cleveland Browns', 70, "Shedeur Sanders|QB|2002|USA|70;Quinshon Judkins|RB|2003|USA|78;Jerry Jeudy|WR|1999|USA|77;David Njoku|TE|1996|USA|77;Myles Garrett|DL|1995|USA|95;Denzel Ward|CB|1997|USA|84;Carson Schwesinger|LB|2002|USA|76", 'AFC'],
    ['Houston Texans', 83, "C.J. Stroud|QB|2001|USA|84;Nico Collins|WR|1999|USA|87;Will Anderson Jr.|DL|2001|USA|90;Danielle Hunter|DL|1994|USA|86;Derek Stingley Jr.|CB|2001|USA|88;Azeez Al-Shaair|LB|1997|USA|78;Laremy Tunsil|OL|1994|USA|84", 'AFC'],
    ['Indianapolis Colts', 78, "Daniel Jones|QB|1997|USA|78;Jonathan Taylor|RB|1999|USA|90;Michael Pittman Jr.|WR|1997|USA|78;Quenton Nelson|OL|1996|USA|88;DeForest Buckner|DL|1994|USA|84;Sauce Gardner|CB|2000|USA|85", 'AFC'],
    ['Jacksonville Jaguars', 81, "Trevor Lawrence|QB|1999|USA|83;Travis Hunter|WR|2003|USA|80;Brian Thomas Jr.|WR|2002|USA|83;Travis Etienne|RB|1999|USA|80;Josh Hines-Allen|DL|1997|USA|85;Travon Walker|DL|2000|USA|79;Devin Lloyd|LB|1998|USA|80", 'AFC'],
    ['Tennessee Titans', 64, "Cam Ward|QB|2002|USA|74;Calvin Ridley|WR|1994|USA|78;Tony Pollard|RB|1997|USA|76;Jeffery Simmons|DL|1997|USA|88;L'Jarius Sneed|CB|1997|USA|76", 'AFC'],
    ['Kansas City Chiefs', 84, "Patrick Mahomes|QB|1995|USA|93;Travis Kelce|TE|1989|USA|82;Rashee Rice|WR|2000|USA|82;Xavier Worthy|WR|2003|USA|76;Creed Humphrey|OL|1999|USA|86;Chris Jones|DL|1994|USA|90;Nick Bolton|LB|2000|USA|80;Trent McDuffie|CB|2000|USA|86", 'AFC'],
    ['Los Angeles Chargers', 82, "Justin Herbert|QB|1998|USA|88;Ladd McConkey|WR|2001|USA|84;Omarion Hampton|RB|2003|USA|78;Rashawn Slater|OL|1999|USA|85;Joe Alt|OL|2003|USA|82;Khalil Mack|LB|1991|USA|84;Derwin James Jr.|S|1996|USA|86", 'AFC'],
    ['Denver Broncos', 86, "Bo Nix|QB|2000|USA|84;Courtland Sutton|WR|1995|USA|82;J.K. Dobbins|RB|1998|USA|78;Quinn Meinerz|OL|1998|USA|85;Zach Allen|DL|1997|USA|84;Nik Bonitto|LB|1999|USA|84;Patrick Surtain II|CB|2000|USA|92", 'AFC'],
    ['Las Vegas Raiders', 66, "Geno Smith|QB|1990|USA|76;Ashton Jeanty|RB|2003|USA|82;Brock Bowers|TE|2002|USA|88;Maxx Crosby|DL|1997|USA|92;Kolton Miller|OL|1995|USA|80", 'AFC'],
    ['Philadelphia Eagles', 88, "Jalen Hurts|QB|1998|USA|87;Saquon Barkley|RB|1997|USA|91;A.J. Brown|WR|1997|USA|87;DeVonta Smith|WR|1998|USA|84;Lane Johnson|OL|1990|USA|88;Jordan Mailata|OL|1997|AUS|88;Jalen Carter|DL|2001|USA|88;Zack Baun|LB|1997|USA|84;Quinyon Mitchell|CB|2001|USA|85;Cooper DeJean|CB|2003|USA|82", 'NFC'],
    ['Dallas Cowboys', 76, "Dak Prescott|QB|1993|USA|85;CeeDee Lamb|WR|1999|USA|90;George Pickens|WR|2001|USA|84;Tyler Smith|OL|2001|USA|86;Quinnen Williams|DL|1997|USA|86;Trevon Diggs|CB|1998|USA|78", 'NFC'],
    ['Washington Commanders', 75, "Jayden Daniels|QB|2000|USA|87;Terry McLaurin|WR|1995|USA|84;Deebo Samuel|WR|1996|USA|78;Bobby Wagner|LB|1990|USA|80;Frankie Luvu|LB|1996|USA|80", 'NFC'],
    ['New York Giants', 70, "Jaxson Dart|QB|2003|USA|74;Malik Nabers|WR|2003|USA|88;Cam Skattebo|RB|2002|USA|76;Andrew Thomas|OL|1999|USA|84;Dexter Lawrence II|DL|1997|USA|88;Brian Burns|DL|1998|USA|84;Abdul Carter|LB|2003|USA|80", 'NFC'],
    ['Detroit Lions', 85, "Jared Goff|QB|1994|USA|86;Amon-Ra St. Brown|WR|1999|USA|91;Jahmyr Gibbs|RB|2002|USA|91;Sam LaPorta|TE|2001|USA|80;Penei Sewell|OL|2000|USA|92;Aidan Hutchinson|DL|2000|USA|90;Jack Campbell|LB|2000|USA|84;Brian Branch|S|2001|USA|83", 'NFC'],
    ['Green Bay Packers', 84, "Jordan Love|QB|1998|USA|83;Josh Jacobs|RB|1998|USA|86;Tucker Kraft|TE|2000|USA|80;Jayden Reed|WR|2000|USA|78;Micah Parsons|LB|1999|USA|94;Xavier McKinney|S|1999|USA|85", 'NFC'],
    ['Minnesota Vikings', 78, "J.J. McCarthy|QB|2003|USA|72;Justin Jefferson|WR|1999|USA|94;Jordan Addison|WR|2002|USA|80;T.J. Hockenson|TE|1997|USA|79;Christian Darrisaw|OL|1999|USA|84;Andrew Van Ginkel|LB|1995|USA|80;Harrison Smith|S|1989|USA|78", 'NFC'],
    ['Chicago Bears', 81, "Caleb Williams|QB|2001|USA|84;D'Andre Swift|RB|1999|USA|78;Rome Odunze|WR|2002|USA|80;DJ Moore|WR|1997|USA|80;Colston Loveland|TE|2004|USA|76;Montez Sweat|DL|1996|USA|80;Jaylon Johnson|CB|1999|USA|82;Kevin Byard|S|1993|USA|80", 'NFC'],
    ['Tampa Bay Buccaneers', 78, "Baker Mayfield|QB|1995|USA|84;Mike Evans|WR|1993|USA|84;Emeka Egbuka|WR|2002|USA|80;Bucky Irving|RB|2002|USA|80;Tristan Wirfs|OL|1999|USA|90;Vita Vea|DL|1995|USA|85;Lavonte David|LB|1990|USA|80;Antoine Winfield Jr.|S|1998|USA|84", 'NFC'],
    ['Atlanta Falcons', 70, "Michael Penix Jr.|QB|2000|USA|75;Bijan Robinson|RB|2002|USA|92;Drake London|WR|2001|USA|86;Kyle Pitts|TE|2000|USA|78;Jalon Walker|LB|2004|USA|76;Jessie Bates III|S|1997|USA|84", 'NFC'],
    ['Carolina Panthers', 71, "Bryce Young|QB|2001|USA|76;Tetairoa McMillan|WR|2003|USA|80;Chuba Hubbard|RB|1999|USA|77;Derrick Brown|DL|1998|USA|85;Jaycee Horn|CB|1999|USA|84", 'NFC'],
    ['New Orleans Saints', 63, "Tyler Shough|QB|1999|USA|70;Chris Olave|WR|2000|USA|82;Alvin Kamara|RB|1995|USA|80;Cameron Jordan|DL|1989|USA|78;Demario Davis|LB|1989|USA|80", 'NFC'],
    ['Los Angeles Rams', 87, "Matthew Stafford|QB|1988|USA|90;Puka Nacua|WR|2001|USA|91;Davante Adams|WR|1992|USA|84;Kyren Williams|RB|2000|USA|82;Kobie Turner|DL|1999|USA|82;Jared Verse|LB|2000|USA|85;Byron Young|LB|1998|USA|80", 'NFC'],
    ['Seattle Seahawks', 88, "Sam Darnold|QB|1997|USA|84;Jaxon Smith-Njigba|WR|2002|USA|92;Kenneth Walker III|RB|2000|USA|82;Leonard Williams|DL|1994|USA|84;Ernest Jones IV|LB|1999|USA|80;Devon Witherspoon|CB|2000|USA|86;Nick Emmanwori|S|2004|USA|78", 'NFC'],
    ['San Francisco 49ers', 82, "Brock Purdy|QB|1999|USA|85;Christian McCaffrey|RB|1996|USA|90;George Kittle|TE|1993|USA|88;Brandon Aiyuk|WR|1998|USA|78;Trent Williams|OL|1988|USA|88;Nick Bosa|DL|1997|USA|88;Fred Warner|LB|1996|USA|90", 'NFC'],
    ['Arizona Cardinals', 68, "Kyler Murray|QB|1997|USA|78;Marvin Harrison Jr.|WR|2002|USA|80;Trey McBride|TE|1999|USA|88;James Conner|RB|1995|USA|78;Josh Sweat|DL|1997|USA|80;Budda Baker|S|1996|USA|83", 'NFC'],
  ] },
  { id: 'MLB', sport: 'mlb', name: 'MLB', country: 'États-Unis', nat: 'USA', level: 66, wealth: 1.0, squad: 26, clubs: [
    ['New York Yankees', 86, "Aaron Judge|OF|1992|USA|94;Max Fried|SP|1994|USA|88;Gerrit Cole|SP|1990|USA|84;Carlos Rodón|SP|1992|USA|82;Cody Bellinger|OF|1995|USA|82;Jazz Chisholm Jr.|2B|1998|BAH|82;Giancarlo Stanton|DH|1989|USA|78;Austin Wells|C|1999|USA|76", 'AL'],
    ['Toronto Blue Jays', 85, "Vladimir Guerrero Jr.|1B|1999|DOM|90;George Springer|OF|1989|USA|82;Dylan Cease|SP|1995|USA|83;Kevin Gausman|SP|1991|USA|82;Trey Yesavage|SP|2003|USA|78;Ernie Clement|3B|1996|USA|76;Alejandro Kirk|C|1998|MEX|78", 'AL'],
    ['Boston Red Sox', 81, "Garrett Crochet|SP|1999|USA|90;Jarren Duran|OF|1996|USA|82;Roman Anthony|OF|2004|USA|80;Wilyer Abreu|OF|1999|VEN|78;Trevor Story|SS|1992|USA|78;Sonny Gray|SP|1989|USA|80;Aroldis Chapman|RP|1988|CUB|82", 'AL'],
    ['Tampa Bay Rays', 73, "Junior Caminero|3B|2003|DOM|84;Yandy Díaz|1B|1991|CUB|80;Shane McClanahan|SP|1997|USA|80;Drew Rasmussen|SP|1995|USA|80;Jonathan Aranda|1B|1998|MEX|78", 'AL'],
    ['Baltimore Orioles', 76, "Gunnar Henderson|SS|2001|USA|86;Adley Rutschman|C|1998|USA|82;Pete Alonso|1B|1994|USA|84;Jackson Holliday|2B|2003|USA|78;Jordan Westburg|3B|1999|USA|77;Trevor Rogers|SP|1997|USA|78", 'AL'],
    ['Cleveland Guardians', 77, "José Ramírez|3B|1992|DOM|90;Steven Kwan|OF|1997|USA|80;Tanner Bibee|SP|1999|USA|78;Gavin Williams|SP|1999|USA|78;Cade Smith|RP|1999|CAN|80", 'AL'],
    ['Detroit Tigers', 82, "Tarik Skubal|SP|1996|USA|95;Riley Greene|OF|2000|USA|82;Kerry Carpenter|OF|1997|USA|78;Gleyber Torres|2B|1996|VEN|78;Spencer Torkelson|1B|1999|USA|77;Dillon Dingler|C|1998|USA|76", 'AL'],
    ['Kansas City Royals', 76, "Bobby Witt Jr.|SS|2000|USA|92;Vinnie Pasquantino|1B|1997|USA|78;Salvador Perez|C|1990|VEN|78;Cole Ragans|SP|1997|USA|82;Seth Lugo|SP|1989|USA|78", 'AL'],
    ['Minnesota Twins', 70, "Byron Buxton|OF|1993|USA|82;Joe Ryan|SP|1996|USA|82;Pablo López|SP|1996|VEN|80;Royce Lewis|3B|1999|USA|76", 'AL'],
    ['Chicago White Sox', 62, "Munetaka Murakami|3B|2000|JPN|80;Colson Montgomery|SS|2002|USA|76;Andrew Benintendi|OF|1994|USA|74;Shane Smith|SP|2000|USA|74", 'AL'],
    ['Houston Astros', 80, "Yordan Alvarez|DH|1997|CUB|88;Jose Altuve|2B|1990|VEN|82;Carlos Correa|SS|1994|PUR|80;Jeremy Peña|SS|1997|DOM|82;Isaac Paredes|3B|1999|MEX|80;Hunter Brown|SP|1998|USA|86;Josh Hader|RP|1994|USA|82", 'AL'],
    ['Seattle Mariners', 84, "Cal Raleigh|C|1996|USA|92;Julio Rodríguez|OF|2000|DOM|88;Josh Naylor|1B|1997|CAN|80;Logan Gilbert|SP|1997|USA|84;George Kirby|SP|1998|USA|82;Bryce Miller|SP|1998|USA|78;Andrés Muñoz|RP|1999|MEX|82", 'AL'],
    ['Texas Rangers', 75, "Corey Seager|SS|1994|USA|86;Brandon Nimmo|OF|1993|USA|80;Wyatt Langford|OF|2001|USA|80;Jacob deGrom|SP|1988|USA|86;Nathan Eovaldi|SP|1990|USA|82", 'AL'],
    ['Athletics', 70, "Nick Kurtz|1B|2003|USA|84;Brent Rooker|DH|1994|USA|80;Jacob Wilson|SS|2002|USA|80;Lawrence Butler|OF|2000|USA|78;Shea Langeliers|C|1997|USA|78", 'AL'],
    ['Los Angeles Angels', 65, "Mike Trout|OF|1991|USA|82;Zach Neto|SS|2001|USA|80;Jo Adell|OF|1999|USA|76;Yusei Kikuchi|SP|1991|JPN|76", 'AL'],
    ['Philadelphia Phillies', 86, "Kyle Schwarber|DH|1993|USA|88;Bryce Harper|1B|1992|USA|86;Trea Turner|SS|1993|USA|84;J.T. Realmuto|C|1991|USA|78;Zack Wheeler|SP|1990|USA|90;Cristopher Sánchez|SP|1996|DOM|88;Jesús Luzardo|SP|1997|VEN|80", 'NL'],
    ['New York Mets', 82, "Juan Soto|OF|1998|DOM|92;Francisco Lindor|SS|1993|PUR|88;Bo Bichette|SS|1998|CAN|84;Marcus Semien|2B|1990|USA|78;Kodai Senga|SP|1993|JPN|80;Nolan McLean|SP|2001|USA|78;Devin Williams|RP|1994|USA|78", 'NL'],
    ['Atlanta Braves', 80, "Ronald Acuña Jr.|OF|1997|VEN|88;Matt Olson|1B|1994|USA|84;Austin Riley|3B|1997|USA|82;Ozzie Albies|2B|1997|CUW|78;Drake Baldwin|C|2001|USA|78;Chris Sale|SP|1989|USA|86;Spencer Strider|SP|1998|USA|82;Raisel Iglesias|RP|1990|CUB|78", 'NL'],
    ['Miami Marlins', 67, "Sandy Alcántara|SP|1995|DOM|80;Eury Pérez|SP|2003|DOM|78;Kyle Stowers|OF|1998|USA|78;Agustín Ramírez|C|2001|DOM|74", 'NL'],
    ['Washington Nationals', 64, "James Wood|OF|2002|USA|82;CJ Abrams|SS|2000|USA|80;Dylan Crews|OF|2002|USA|74;MacKenzie Gore|SP|1999|USA|78", 'NL'],
    ['Milwaukee Brewers', 84, "Jackson Chourio|OF|2004|VEN|84;William Contreras|C|1997|VEN|82;Christian Yelich|OF|1991|USA|80;Brice Turang|2B|1999|USA|80;Jacob Misiorowski|SP|2002|USA|80;Quinn Priester|SP|2000|USA|78", 'NL'],
    ['Chicago Cubs', 82, "Pete Crow-Armstrong|OF|2002|USA|86;Seiya Suzuki|OF|1994|JPN|82;Alex Bregman|3B|1994|USA|82;Nico Hoerner|2B|1997|USA|80;Michael Busch|1B|1997|USA|80;Dansby Swanson|SS|1994|USA|78;Shota Imanaga|SP|1993|JPN|82;Cade Horton|SP|2001|USA|78", 'NL'],
    ['St. Louis Cardinals', 69, "Masyn Winn|SS|2002|USA|78;Iván Herrera|C|2000|PAN|78;Alec Burleson|1B|1998|USA|76;Lars Nootbaar|OF|1997|USA|76", 'NL'],
    ['Cincinnati Reds', 76, "Elly De La Cruz|SS|2002|DOM|86;TJ Friedl|OF|1995|USA|77;Hunter Greene|SP|1999|USA|84;Andrew Abbott|SP|1999|USA|80;Nick Lodolo|SP|1998|USA|78", 'NL'],
    ['Pittsburgh Pirates', 70, "Paul Skenes|SP|2002|USA|94;Mitch Keller|SP|1996|USA|78;Oneil Cruz|OF|1998|DOM|80;Bryan Reynolds|OF|1995|USA|78;Konnor Griffin|SS|2006|USA|72", 'NL'],
    ['Los Angeles Dodgers', 92, "Shohei Ohtani|DH|1994|JPN|97;Yoshinobu Yamamoto|SP|1998|JPN|92;Kyle Tucker|OF|1997|USA|88;Mookie Betts|SS|1992|USA|86;Blake Snell|SP|1992|USA|86;Edwin Díaz|RP|1994|PUR|86;Freddie Freeman|1B|1989|CAN|84;Will Smith|C|1995|USA|84;Tyler Glasnow|SP|1993|USA|82;Roki Sasaki|SP|2001|JPN|80;Teoscar Hernández|OF|1992|DOM|80", 'NL'],
    ['San Diego Padres', 82, "Fernando Tatis Jr.|OF|1999|DOM|88;Manny Machado|3B|1992|DOM|86;Jackson Merrill|OF|2003|USA|84;Xander Bogaerts|SS|1992|NED|78;Nick Pivetta|SP|1993|CAN|80;Mason Miller|RP|1998|USA|88", 'NL'],
    ['Arizona Diamondbacks', 76, "Ketel Marte|2B|1993|DOM|88;Corbin Carroll|OF|2000|USA|86;Geraldo Perdomo|SS|1999|DOM|84;Zac Gallen|SP|1995|USA|78;Merrill Kelly|SP|1988|USA|78", 'NL'],
    ['San Francisco Giants', 76, "Rafael Devers|3B|1996|DOM|86;Matt Chapman|3B|1993|USA|82;Willy Adames|SS|1995|DOM|80;Logan Webb|SP|1996|USA|86;Robbie Ray|SP|1991|USA|80", 'NL'],
    ['Colorado Rockies', 55, "Hunter Goodman|C|1999|USA|78;Ezequiel Tovar|SS|2001|VEN|76;Brenton Doyle|OF|1998|USA|74;Chase Dollander|SP|2001|USA|72", 'NL'],
  ] },
  { id: 'F1', sport: 'auto', name: 'Formule 1', country: 'Monde', nat: 'WORLD', level: 82, wealth: 1.0, squad: 2, clubs: [
    ['McLaren', 91, "Lando Norris|PIL|1999|GBR|93;Oscar Piastri|PIL|2001|AUS|91"],
    ['Mercedes', 91, "George Russell|PIL|1998|GBR|90;Andrea Kimi Antonelli|PIL|2006|ITA|84"],
    ['Ferrari', 88, "Charles Leclerc|PIL|1997|MON|92;Lewis Hamilton|PIL|1985|GBR|86"],
    ['Red Bull Racing', 87, "Max Verstappen|PIL|1997|NED|96;Isack Hadjar|PIL|2004|FRA|84"],
    ['Williams', 80, "Carlos Sainz|PIL|1994|ESP|87;Alexander Albon|PIL|1996|THA|84"],
    ['Aston Martin', 80, "Fernando Alonso|PIL|1981|ESP|86;Lance Stroll|PIL|1998|CAN|76"],
    ['Racing Bulls', 77, "Liam Lawson|PIL|2002|NZL|78;Arvid Lindblad|PIL|2007|GBR|76"],
    ['Alpine', 76, "Pierre Gasly|PIL|1996|FRA|84;Franco Colapinto|PIL|2003|ARG|76"],
    ['Haas', 76, "Esteban Ocon|PIL|1996|FRA|81;Oliver Bearman|PIL|2005|GBR|82"],
    ['Audi', 74, "Nico Hülkenberg|PIL|1987|GER|80;Gabriel Bortoleto|PIL|2004|BRA|79"],
    ['Cadillac', 70, "Sergio Pérez|PIL|1990|MEX|80;Valtteri Bottas|PIL|1989|FIN|79"],
  ], free: "Yuki Tsunoda|PIL|2000|JPN|80;Zhou Guanyu|PIL|1999|CHN|74;Jack Doohan|PIL|2003|AUS|72" },
  { id: 'F2', sport: 'auto', name: 'Formule 2', country: 'Monde', nat: 'WORLD', level: 66, wealth: 0.05, squad: 2, clubs: [
    ['Prema Racing', 72, ''], ['ART Grand Prix', 72, ''], ['Campos Racing', 71, ''], ['Hitech', 71, ''], ['MP Motorsport', 70, ''], ['Rodin Motorsport', 70, ''],
    ['DAMS', 68, ''], ['Invicta Racing', 69, ''], ['Van Amersfoort Racing', 66, ''], ['AIX Racing', 65, ''], ['Trident', 66, ''],
  ] },
];

// Sports individuels : un circuit (tennis) ou une discipline découpée en catégories de poids (boxe, MMA).
// Champion du monde : niveau le plus haut de chaque catégorie au départ.
export const REAL_INDIVIDUAL = [
  { id: 'ATP', sport: 'tennis', name: 'Circuit ATP', country: 'Monde', nat: 'WORLD', level: 68, wealth: 1.0, size: 96, pos: 'ATP', players:
    "Carlos Alcaraz|ATP|2003|ESP|95;Jannik Sinner|ATP|2001|ITA|95;Novak Djokovic|ATP|1987|SRB|89;Alexander Zverev|ATP|1997|GER|88;Felix Auger-Aliassime|ATP|2000|CAN|85;Taylor Fritz|ATP|1997|USA|85;Alex de Minaur|ATP|1999|AUS|84;Lorenzo Musetti|ATP|2002|ITA|84;Ben Shelton|ATP|2002|USA|84;Jack Draper|ATP|2001|GBR|83;Daniil Medvedev|ATP|1996|RUS|82;Casper Ruud|ATP|1998|NOR|81;Holger Rune|ATP|2003|DEN|80;Andrey Rublev|ATP|1997|RUS|80;Alexander Bublik|ATP|1997|KAZ|80;Jakub Menšík|ATP|2005|CZE|80;Arthur Fils|ATP|2004|FRA|80;João Fonseca|ATP|2006|BRA|79;Karen Khachanov|ATP|1996|RUS|79;Tommy Paul|ATP|1997|USA|79;Flavio Cobolli|ATP|2002|ITA|79;Francisco Cerúndolo|ATP|1998|ARG|78;Jiří Lehečka|ATP|2001|CZE|78;Alejandro Davidovich Fokina|ATP|1999|ESP|78;Learner Tien|ATP|2005|USA|78;Frances Tiafoe|ATP|1998|USA|77;Tomas Machac|ATP|2000|CZE|77;Denis Shapovalov|ATP|1999|CAN|77;Valentin Vacherot|ATP|1998|MON|77;Ugo Humbert|ATP|1998|FRA|76;Stefanos Tsitsipas|ATP|1998|GRE|76;Hubert Hurkacz|ATP|1997|POL|76;Arthur Rinderknech|ATP|1995|FRA|76;Grigor Dimitrov|ATP|1991|BUL|75;Giovanni Mpetshi Perricard|ATP|2003|FRA|75;Corentin Moutet|ATP|1999|FRA|74;Terence Atmane|ATP|2002|FRA|74;Gaël Monfils|ATP|1986|FRA|72" },
  { id: 'WTA', sport: 'tennis', name: 'Circuit WTA', country: 'Monde', nat: 'WORLD', level: 68, wealth: 0.9, size: 96, pos: 'WTA', female: true, players:
    "Aryna Sabalenka|WTA|1998|BLR|95;Iga Świątek|WTA|2001|POL|91;Coco Gauff|WTA|2004|USA|90;Amanda Anisimova|WTA|2001|USA|88;Elena Rybakina|WTA|1999|KAZ|88;Jessica Pegula|WTA|1994|USA|86;Mirra Andreeva|WTA|2007|RUS|86;Madison Keys|WTA|1995|USA|84;Jasmine Paolini|WTA|1996|ITA|84;Qinwen Zheng|WTA|2002|CHN|82;Belinda Bencic|WTA|1997|SUI|81;Ekaterina Alexandrova|WTA|1994|RUS|80;Elina Svitolina|WTA|1994|UKR|80;Clara Tauson|WTA|2002|DEN|80;Victoria Mboko|WTA|2006|CAN|80;Karolína Muchová|WTA|1996|CZE|80;Naomi Osaka|WTA|1997|JPN|80;Linda Nosková|WTA|2004|CZE|79;Emma Navarro|WTA|2001|USA|78;Diana Shnaider|WTA|2004|RUS|78;Liudmila Samsonova|WTA|1998|RUS|78;Daria Kasatkina|WTA|1997|AUS|77;Leylah Fernandez|WTA|2002|CAN|77;Marta Kostyuk|WTA|2002|UKR|77;Jelena Ostapenko|WTA|1997|LAT|77;Paula Badosa|WTA|1997|ESP|76;Elise Mertens|WTA|1995|BEL|76;Emma Raducanu|WTA|2002|GBR|76;Barbora Krejčíková|WTA|1995|CZE|76;Iva Jovic|WTA|2007|USA|76;Loïs Boisson|WTA|2003|FRA|76;Varvara Gracheva|WTA|2000|FRA|72;Diane Parry|WTA|2002|FRA|72" },
  { id: 'BOX', sport: 'boxe', name: 'Boxe professionnelle', country: 'Monde', nat: 'WORLD', level: 70, wealth: 1.2, size: 14,
    classes: ['HEAVY', 'CRUISER', 'LHEAVY', 'SMID', 'MID', 'WELTER', 'LIGHT', 'FEATHER', 'BANTAM'],
    orgs: ['Matchroom', 'Top Rank', 'Queensberry', 'Premier Boxing Champions', 'Golden Boy', 'Riyadh Season'],
    players:
    "Oleksandr Usyk|HEAVY|1987|UKR|95;Tyson Fury|HEAVY|1988|GBR|88;Agit Kabayel|HEAVY|1992|GER|86;Daniel Dubois|HEAVY|1997|GBR|85;Joseph Parker|HEAVY|1992|NZL|85;Anthony Joshua|HEAVY|1989|GBR|84;Moses Itauma|HEAVY|2004|GBR|84;Fabio Wardley|HEAVY|1994|GBR|83;Martin Bakole|HEAVY|1993|COD|80;Frank Sánchez|HEAVY|1992|CUB|80;Filip Hrgović|HEAVY|1992|CRO|80;Efe Ajagba|HEAVY|1994|NGA|78;Tony Yoka|HEAVY|1992|FRA|74;" +
    "Jai Opetaia|CRUISER|1995|AUS|90;Gilberto Ramírez|CRUISER|1991|MEX|86;Chris Billam-Smith|CRUISER|1990|GBR|82;Badou Jack|CRUISER|1983|SWE|80;Noel Mikaelyan|CRUISER|1990|ARM|80;" +
    "Dmitry Bivol|LHEAVY|1990|RUS|92;Artur Beterbiev|LHEAVY|1985|CAN|91;David Benavidez|LHEAVY|1996|USA|90;David Morrell|LHEAVY|1997|CUB|84;Joshua Buatsi|LHEAVY|1993|GBR|82;Callum Smith|LHEAVY|1990|GBR|82;Anthony Yarde|LHEAVY|1991|GBR|80;" +
    "Canelo Álvarez|SMID|1990|MEX|88;Christian Mbilli|SMID|1995|FRA|86;Jaime Munguía|SMID|1996|MEX|84;Osleys Iglesias|SMID|1997|CUB|84;Diego Pacheco|SMID|2001|USA|82;Hamzah Sheeraz|SMID|1999|GBR|82;Edgar Berlanga|SMID|1997|USA|80;" +
    "Janibek Alimkhanuly|MID|1993|KAZ|88;Carlos Adames|MID|1994|DOM|84;Erislandy Lara|MID|1983|CUB|82;Chris Eubank Jr.|MID|1989|GBR|82;Conor Benn|MID|1996|GBR|80;" +
    "Jaron Ennis|WELTER|1997|USA|90;Vergil Ortiz Jr.|WELTER|1998|USA|88;Sebastian Fundora|WELTER|1997|USA|86;Devin Haney|WELTER|1998|USA|86;Brian Norman Jr.|WELTER|2000|USA|84;Tim Tszyu|WELTER|1994|AUS|84;Ryan Garcia|WELTER|1998|USA|84;Xander Zayas|WELTER|2002|PUR|82;Mario Barrios|WELTER|1995|USA|82;" +
    "Shakur Stevenson|LIGHT|1997|USA|92;Gervonta Davis|LIGHT|1994|USA|90;Teofimo Lopez|LIGHT|1997|USA|86;Keyshawn Davis|LIGHT|1999|USA|86;Richardson Hitchins|LIGHT|1997|USA|84;Abdullah Mason|LIGHT|2004|USA|82;Andy Cruz|LIGHT|1995|CUB|82;Subriel Matías|LIGHT|1992|PUR|82;" +
    "Naoya Inoue|FEATHER|1993|JPN|96;Junto Nakatani|FEATHER|1998|JPN|90;Murodjon Akhmadaliev|FEATHER|1994|UZB|86;Rafael Espinoza|FEATHER|1994|MEX|86;Nick Ball|FEATHER|1997|GBR|84;Bruce Carrington|FEATHER|1997|USA|82;Stephen Fulton|FEATHER|1994|USA|82;" +
    "Jesse Rodríguez|BANTAM|2000|USA|92;Kenshiro Teraji|BANTAM|1992|JPN|86;Yoshiki Takei|BANTAM|1996|JPN|84;Takuma Inoue|BANTAM|1995|JPN|84;Fernando Martínez|BANTAM|1991|ARG|84;Jason Moloney|BANTAM|1991|AUS|80" },
  { id: 'MMA', sport: 'mma', name: 'MMA', country: 'Monde', nat: 'WORLD', level: 70, wealth: 0.6, size: 14,
    classes: ['HEAVY', 'LHEAVY', 'MID', 'WELTER', 'LIGHT', 'FEATHER', 'BANTAM', 'FLY'],
    orgs: ['UFC', 'UFC', 'UFC', 'PFL', 'ONE Championship', 'Oktagon', 'Ares FC'],
    players:
    "Tom Aspinall|HEAVY|1993|GBR|92@UFC;Francis Ngannou|HEAVY|1986|CMR|90@PFL;Ciryl Gane|HEAVY|1990|FRA|88@UFC;Alexander Volkov|HEAVY|1988|RUS|84@UFC;Jailton Almeida|HEAVY|1991|BRA|82@UFC;Sergei Pavlovich|HEAVY|1992|RUS|82@UFC;Curtis Blaydes|HEAVY|1991|USA|80@UFC;" +
    "Alex Pereira|LHEAVY|1987|BRA|92@UFC;Magomed Ankalaev|LHEAVY|1992|RUS|90@UFC;Jiří Procházka|LHEAVY|1992|CZE|88@UFC;Carlos Ulberg|LHEAVY|1990|NZL|84@UFC;Azamat Murzakanov|LHEAVY|1989|RUS|82@UFC;Khalil Rountree Jr.|LHEAVY|1990|USA|80@UFC;" +
    "Khamzat Chimaev|MID|1994|UAE|93@UFC;Dricus du Plessis|MID|1994|RSA|90@UFC;Nassourdine Imavov|MID|1995|FRA|86@UFC;Sean Strickland|MID|1991|USA|84@UFC;Reinier de Ridder|MID|1990|NED|84@UFC;Caio Borralho|MID|1993|BRA|84@UFC;Israel Adesanya|MID|1989|NZL|82@UFC;" +
    "Islam Makhachev|WELTER|1991|RUS|96@UFC;Jack Della Maddalena|WELTER|1996|AUS|88@UFC;Shavkat Rakhmonov|WELTER|1994|KAZ|88@UFC;Belal Muhammad|WELTER|1988|USA|86@UFC;Ian Machado Garry|WELTER|1997|IRL|86@UFC;Carlos Prates|WELTER|1993|BRA|84@UFC;Kamaru Usman|WELTER|1987|NGA|82@UFC;Cédric Doumbè|WELTER|1992|FRA|78@PFL;" +
    "Ilia Topuria|LIGHT|1997|ESP|95@UFC;Arman Tsarukyan|LIGHT|1996|ARM|90@UFC;Charles Oliveira|LIGHT|1989|BRA|86@UFC;Max Holloway|LIGHT|1991|USA|86@UFC;Justin Gaethje|LIGHT|1988|USA|84@UFC;Paddy Pimblett|LIGHT|1995|GBR|84@UFC;Benoît Saint-Denis|LIGHT|1995|FRA|84@UFC;Mateusz Gamrot|LIGHT|1990|POL|84@UFC;" +
    "Alexander Volkanovski|FEATHER|1988|AUS|90@UFC;Diego Lopes|FEATHER|1994|BRA|86@UFC;Movsar Evloev|FEATHER|1994|RUS|86@UFC;Lerone Murphy|FEATHER|1991|GBR|84@UFC;Yair Rodríguez|FEATHER|1992|MEX|82@UFC;Jean Silva|FEATHER|1997|BRA|82@UFC;" +
    "Merab Dvalishvili|BANTAM|1991|GEO|92@UFC;Petr Yan|BANTAM|1993|RUS|90@UFC;Umar Nurmagomedov|BANTAM|1996|RUS|88@UFC;Sean O'Malley|BANTAM|1994|USA|86@UFC;Cory Sandhagen|BANTAM|1992|USA|86@UFC;Song Yadong|BANTAM|1997|CHN|82@UFC;" +
    "Alexandre Pantoja|FLY|1990|BRA|90@UFC;Joshua Van|FLY|2001|MYA|88@UFC;Tatsuro Taira|FLY|2000|JPN|86@UFC;Brandon Royval|FLY|1992|USA|84@UFC;Manel Kape|FLY|1993|ANG|84@UFC;Kai Kara-France|FLY|1993|NZL|82@UFC" },
];

// Nationalités supplémentaires (code -> [libellé, code ISO])
export const EXTRA_NATS_2 = {
  CUB: ['Cuba', 'CU'], PUR: ['Porto Rico', 'PR'], PAN: ['Panama', 'PA'], CUW: ['Curaçao', 'CW'], PER: ['Pérou', 'PE'], MON: ['Monaco', 'MC'],
  THA: ['Thaïlande', 'TH'], CHN: ['Chine', 'CN'], BLR: ['Biélorussie', 'BY'], KAZ: ['Kazakhstan', 'KZ'], UAE: ['Émirats arabes unis', 'AE'],
  MYA: ['Birmanie', 'MM'], TPE: ['Taïwan', 'TW'], IND: ['Inde', 'IN'], CHI: ['Chili', 'CL'],
};

// Conférences (NFL) et ligues (MLB) pour les playoffs
export const CONFERENCES = {};
for (const lg of REAL_LEAGUES_2) for (const c of lg.clubs) if (c[3]) CONFERENCES[c[0]] = c[3];

// Équipes de Formule 2 : catégorie de promotion
export const F2_TEAMS = REAL_LEAGUES_2.find((l) => l.id === 'F2').clubs.map((c) => c[0]);
