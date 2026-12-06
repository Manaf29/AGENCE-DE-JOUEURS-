# Mandat : Sports Agency Empire

> Vous n'êtes pas agent. Vous êtes le big boss.

Jeu mobile de gestion d'agence sportive multisport, en simulation texte, en français.
Construit à partir du cahier des charges v1.0 (Manaf IGAMA, décembre 2026).
Ce dépôt contient la **phase 1 (socle)** de la feuille de route.

## Jouer

Le jeu est une web app (PWA) sans dépendance ni étape de build :

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000 sur le téléphone ou le navigateur
```

Sur mobile, « Ajouter à l'écran d'accueil » installe le jeu et le rend jouable hors ligne.
Les parties sont sauvegardées automatiquement dans le navigateur (3 emplacements, export/import JSON).

## Ce que contient la phase 1

| Domaine | Contenu |
|---|---|
| Création d'agence | Nom, slogan, logo, couleur, 9 villes de siège (Lomé, Abidjan, Dakar, Lagos, Paris, Londres, Madrid, New York, Los Angeles) avec loyers, salaires, impôts et marchés proches, 3 niveaux de capital |
| Monde | 14 championnats fictifs (10 de football, 4 de basket), ~120 clubs, ~2 300 joueurs générés, prospects universitaires, 50 agences rivales |
| Staff | Agents, recruteurs, analystes, secrétaires, directeurs de division ; 7 attributs ; moral ; contrats (salaire fixe + part des commissions, clause de non-sollicitation) ; licences par sport ; petites annonces, chasseur de têtes, entretiens |
| Circuit de signature | Détection → rapport (précision selon le recruteur et les analystes) → approbation du big boss → démarchage (chance affichée) → mandat |
| Délégation | Seuils d'autorisation réglables : démarchages, transferts, prolongations, sponsors |
| Économie | Commissions sur salaires (tranches mensuelles), sur transferts (immédiates), sur sponsoring ; part des agents ; loyers, salaires, déplacements, impôts ; compte de résultat mensuel ; paiements toujours à l'heure |
| Clients | Fiche complète, stats de la saison, satisfaction, objectifs personnels, blessures, sponsors, mise sur le marché, changement d'agent |
| Marché | Mercato d'été et d'hiver (football), agence libre en juillet et draft en juin (basket), prolongations, joueurs libres, transferts IA |
| Locaux | 5 niveaux (capacité, loyer selon la ville, prestige) |
| Événements | Scandales, blessures, débauchages, demandes d'augmentation, conflits entre agents, fuites dans la presse, enquêtes de fédération, offre de rachat, démissions |
| Classements | Mondial (CA), valeur sous gestion, nombre de clients, stars, par sport, agent de l'année ; palmarès officiel fin décembre |
| Vie perso | Salaire de PDG, patrimoine séparé, achats (image), vacances (énergie), points d'action hebdomadaires |
| Interface | 5 onglets au pouce, bouton « Continuer », résumé de la semaine, mode sombre / clair, euro / dollar / franc CFA |

## Améliorations apportées au cahier des charges (après recherche)

- **Commissions réalistes** : le football suit l'esprit du règlement FIFA des agents (2023) — 5 % du salaire sous 200 000 $/an, 3 % au-delà, jusqu'à 10 % de l'indemnité de transfert, mandat de 2 ans maximum. Le basket est plafonné à 4 % (règle du syndicat des joueurs NBA). Le sponsoring, non plafonné, va de 10 à 20 %.
- **Taux de commission = levier stratégique** : un taux élevé rapporte plus mais rend le démarchage plus difficile, et les clients insatisfaits négocient une baisse au renouvellement.
- **Brouillard sur les compétences** : le niveau d'un joueur est inconnu tant qu'il n'a pas été supervisé ; la fourchette se resserre avec de bons recruteurs, des analystes et des suivis.
- **Décisions par défaut** : chaque dossier a une échéance ; s'il n'est pas traité, une décision par défaut s'applique (utile en délégation et pendant les vacances).
- **Aucun achat intégré, 100 % en français, hors ligne** : les critiques des jeux d'agent existants portent surtout sur la monétisation, les traductions et des transferts irréalistes.
- **Joueurs, clubs et agences fictifs** : pas de problème de droits ; les pays et villes sont réels.

## Points à confirmer (repris du cahier des charges)

- Nom définitif : « Mandat : Sports Agency Empire » est utilisé provisoirement.
- Plateforme : web app installable choisie pour la phase 1 ; un empaquetage Android/iPhone (Capacitor) est possible ensuite sans réécrire le jeu.
- Vrais noms : non utilisés (un éditeur de données est prévu en phase 4).

## Suite de la feuille de route

- **Phase 2** : NFL et tennis, directeurs financier / marketing / juridique, investisseurs et conseil d'administration, dividendes.
- **Phase 3** : boxe, MMA, sport auto, bureaux régionaux, rachat d'agences, gestion de patrimoine et d'image des clients.
- **Phase 4** : équilibrage, éditeur de données, autres sports, version anglaise, succès.

## Structure du code

```
index.html            point d'entrée
css/style.css         interface mobile (sombre / clair)
js/data.js            données de référence (villes, ligues, règles, noms)
js/util.js            hasard, calendrier, formatage de la monnaie
js/world.js           génération du monde, des joueurs, du staff
js/engine.js          simulation hebdomadaire et règles du jeu
js/ui.js              écrans, navigation, actions
sw.js, manifest       mode hors ligne / installation
```
