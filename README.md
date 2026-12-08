# Mandat : Sports Agency Empire

> Vous n'êtes pas agent. Vous êtes le big boss.

Jeu mobile de gestion d'agence sportive multisport, en simulation texte, en français.
Construit à partir du cahier des charges v1.0 (Manaf IGAMA, décembre 2026).
Ce dépôt contient **le jeu complet** : les huit sports et toutes les fonctions d'entreprise du cahier des charges.

## Jouer

Le jeu est une web app (PWA) sans dépendance ni étape de build :

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000 sur le téléphone ou le navigateur
```

Sur mobile, ouvrir l'adresse du jeu puis « Ajouter à l'écran d'accueil » (Safari : bouton Partager ; Chrome : menu ⋮ › Installer l'application). Le jeu s'ouvre alors en plein écran comme une application et fonctionne hors ligne.

Pour l'héberger gratuitement : GitHub › Settings › Pages › Deploy from a branch, ou Railway (le dépôt est un site statique : `index.html` à la racine).
Les parties sont sauvegardées automatiquement dans le navigateur (3 emplacements, export/import JSON).

## Contenu du jeu

| Domaine | Contenu |
|---|---|
| Création d'agence | Nom, slogan, logo, couleur, 9 villes de siège (Lomé, Abidjan, Dakar, Lagos, Paris, Londres, Madrid, New York, Los Angeles) avec loyers, salaires, impôts et marchés proches, 3 niveaux de capital |
| Monde | Vrais championnats et clubs : Premier League, LaLiga, Serie A, Bundesliga, Ligue 1, Liga Portugal, Saudi Pro League, MLS, Ligue 2, grands clubs africains ; NBA (30 franchises), EuroLeague, Betclic Élite, BAL. 210 clubs, ~1 300 vrais joueurs (effectifs de référence 2025-26) complétés par des joueurs générés, 50 agences rivales fictives |
| Staff | Agents, recruteurs, analystes, secrétaires, directeurs de division ; 7 attributs ; moral ; contrats (salaire fixe + part des commissions, clause de non-sollicitation) ; fixe des agents : 2 000-2 500 (débutant), 2 700-3 600 (confirmé), 3 800-5 000 (pointure), selon la ville ; licences par sport ; petites annonces, chasseur de têtes, entretiens |
| Circuit de signature | Détection → rapport (précision selon le recruteur et les analystes) → approbation du big boss → démarchage (chance affichée) → mandat |
| Délégation | Seuils d'autorisation réglables : démarchages, transferts, prolongations, sponsors |
| Économie | Commissions sur salaires (tranches mensuelles), sur transferts (immédiates), sur sponsoring ; part des agents ; loyers, salaires, déplacements, impôts ; compte de résultat mensuel ; paiements toujours à l'heure |
| Clients | Fiche complète, historique saison par saison et club par club, sélections nationales, palmarès, stats de la saison, satisfaction, objectifs personnels, blessures, sponsors, mise sur le marché, changement d'agent |
| Marché | Mercato d'été et d'hiver (football), agence libre en juillet et draft en juin (basket), prolongations, joueurs libres, transferts IA ; un joueur transféré doit finir la saison dans son nouveau club ; proposer un client à un club |
| Négociation | « Faire négocier » (l'agent référent négocie seul) ou « Négocier moi-même » : contre-propositions tour par tour sur l'indemnité, le salaire ou le montant du sponsor, jusqu'à l'accord ou la rupture |
| Saison | Calendrier par sport (mercatos, championnats, trêves internationales, Ligue des champions, playoffs NBA, draft, congés) ; classements des championnats ; champions, Ligue des champions, titre NBA, EuroLeague… ; convocations en sélection |
| Onglet Monde | Calendrier, tous les championnats et leurs classements, fiche de chaque club (effectif, relation, déjeuner, visite d'un agent, proposer un client), palmarès |
| Locaux | 5 niveaux (capacité, loyer selon la ville, prestige) |
| Événements | Scandales, blessures, débauchages, demandes d'augmentation, conflits entre agents, fuites dans la presse, enquêtes de fédération, offre de rachat, démissions |
| Classements | Mondial (CA), valeur sous gestion, nombre de clients, stars, par sport, agent de l'année ; palmarès officiel fin décembre |
| Vie perso | Salaire de PDG, patrimoine séparé, placements (livret, obligations, actions, tech, immobilier locatif, crypto, start-up), achats revendables au prix du marché (cote mensuelle, 5 % de frais), vacances (énergie), points d'action hebdomadaires |
| Messagerie | Onglet Messages : « À décider » (dossiers) et « Messagerie » (signatures, transferts, missions des agents, convocations…), chaque message ouvre la fiche du joueur ; détail des commissions agence / agent dans chaque dossier et message |
| Aide | Agence › Aide : points d'action, commissions, messagerie, mises à jour à venir |
| Sports | Football, basket, **NFL** (32 franchises, AFC/NFC, Super Bowl, draft fin avril), **MLB** (30 équipes, AL/NL, World Series, draft en juillet), **sport auto** (F1 et F2 : 24 Grands Prix, deux baquets par écurie, championnats pilotes et constructeurs), **tennis** (circuits ATP et WTA, Grands Chelems, Masters 1000, 500, 250, Finales, classement sur 52 semaines), **boxe** (9 catégories, ceintures WBC/WBA/IBF/WBO, promoteurs) et **MMA** (8 catégories, UFC, PFL, ONE…) ; vrais noms des stars 2025-26 |
| Sports individuels | Commission sur les gains de tournoi ou sur la bourse ; propositions de combat négociables (bourse, prime de victoire, ceintures en jeu), KO, blessures, bilans, champions ; tableaux de tournois joués chaque semaine |
| Entreprise | Valorisation de l'agence ; levées de fonds (business angels, anciennes stars, fonds, groupes de médias, fonds souverains) avec dilution ; conseil d'administration trimestriel (confiance, éviction possible si vous devenez minoritaire) ; dividendes (prélèvement de 30 %) ; rachat de parts par l'agence ou par le PDG ; vente de parts du PDG ; emprunts bancaires (2, 3, 5 ans, prêt immobilier sur 15 ans) ; achat et revente des locaux ; bureaux régionaux (places de staff, marchés couverts, réputation) ; bilan simplifié |
| Organisation | Organigramme : directeur des opérations, directeurs de division, directeurs marketing / financier / RH, responsables de bureau régional ; analyse et pré-négociation de chaque dossier par le directeur concerné, qui vous le transmet avec sa recommandation ; autorisations par type de dossier (par défaut, seulement les décisions basiques) ; objectifs par division ; rentabilité de chaque directeur (apport comparé au salaire), agents qui s'adressent directement au PDG ; rapports mensuels (trimestriels pour les opérations) ; réunion annuelle au siège avec vision de la saison ; budget marketing ; promotions internes, grades et formations ; contrats CDD / CDI / stage négociables ; comptes par division, siège et consolidé |
| Interface | 6 onglets au pouce, sauvegardes compressées, bouton « Continuer », résumé de la semaine, mode sombre / clair, euro / dollar / franc CFA |

## Améliorations apportées au cahier des charges (après recherche)

- **Commissions réalistes** : le football suit l'esprit du règlement FIFA des agents (2023) — 5 % du salaire sous 200 000 $/an, 3 % au-delà, jusqu'à 10 % de l'indemnité de transfert, mandat de 2 ans maximum. Le basket est plafonné à 4 % (règle du syndicat des joueurs NBA). Le sponsoring, non plafonné, va de 10 à 20 %.
- **Taux de commission = levier stratégique** : un taux élevé rapporte plus mais rend le démarchage plus difficile, et les clients insatisfaits négocient une baisse au renouvellement.
- **Brouillard sur les compétences** : le niveau d'un joueur est inconnu tant qu'il n'a pas été supervisé ; la fourchette se resserre avec de bons recruteurs, des analystes et des suivis.
- **Décisions par défaut** : chaque dossier a une échéance ; s'il n'est pas traité, une décision par défaut s'applique (utile en délégation et pendant les vacances).
- **Aucun achat intégré, 100 % en français, hors ligne** : les critiques des jeux d'agent existants portent surtout sur la monétisation, les traductions et des transferts irréalistes.
- **Vrais joueurs et vrais clubs**, pour un usage personnel. Les effectifs viennent de la saison 2025-26 et peuvent manquer les derniers transferts : ils se corrigent dans `js/realdata.js` (une ligne par club, format `Nom|poste|année|nationalité|niveau`).
- **Vraies photos** sous licence libre (Wikimedia Commons via Openverse), créditées dans Paramètres › Crédits photos.
- **Couleur de l'interface au choix** (émeraude par défaut, bleu, rouge, violet, orange, cyan, argent).

## Points à confirmer (repris du cahier des charges)

- Nom définitif : « Mandat : Sports Agency Empire » est utilisé provisoirement.
- Plateforme : web app installable ; un empaquetage Android/iPhone (Capacitor) est possible ensuite sans réécrire le jeu.
- Vrais noms : utilisés (usage personnel). Les données se corrigent dans `js/realdata.js` et `js/realdata2.js`.

## Pistes pour la suite

Équilibrage après parties longues, éditeur de données dans le jeu, version anglaise, succès.

## Structure du code

```
index.html            point d'entrée
css/style.css         interface mobile (sombre / clair)
js/data.js            données de référence (villes, ligues, règles, noms)
js/util.js            hasard, calendrier, formatage de la monnaie
js/world.js           génération du monde, des joueurs, du staff
js/engine.js          simulation hebdomadaire et règles du jeu
js/season.js          calendrier, championnats, coupes, sélections, historique
js/realdata.js        vrais championnats, clubs et joueurs (football, basket)
js/realdata2.js       NFL, MLB, F1/F2, tennis, boxe, MMA
js/individual.js      tournois de tennis, combats de boxe et de MMA
js/business.js        actionnariat, conseil, dividendes, banque, immobilier, bureaux régionaux
js/ui.js              écrans, navigation, actions
sw.js, manifest       mode hors ligne / installation
```
