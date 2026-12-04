# FitTrack — Suivi entraînement, nutrition & progression

Application web progressive (PWA) en français, mobile-first, pour suivre au quotidien :

- **l'entraînement** : programme, séances, charges série par série, minuteur de repos ;
- **la diète** et **la supplémentation** : validation quotidienne, écarts, adhérence ;
- **les calories et macros** : journal du jour, scan de code-barres, photo de repas analysée par IA ;
- **l'hydratation** ;
- **la progression** : poids, masse grasse, 9 mensurations, photos avant/après, courbes de charges, journal et bilan hebdomadaire par IA.

L'application est pensée pour **faire évoluer ses programmes dans le temps** (nouveau cycle, nouvelle diète, nouveaux suppléments) **sans jamais perdre l'historique**.

Thème sombre par défaut (thème clair et « système » disponibles), installable sur l'écran d'accueil et utilisable hors ligne.

---

## Démarrage

```bash
npm install
npm run dev        # serveur de développement (http://localhost:5173)
npm test           # tests unitaires (import/export JSON, historique)
npm run build      # type-check + build de production dans dist/
npm run preview    # sert le build de production (service worker actif)
```

Prérequis : Node.js 20 ou plus récent.

### Installer sur le téléphone

L'application doit être servie en HTTPS (ou sur `localhost`) pour être installable.

- **Hébergement GitHub Pages** : le workflow `.github/workflows/deploy.yml` publie automatiquement `main`. Activez-le une fois dans *Settings → Pages → Source : GitHub Actions*.
- **iPhone (Safari)** : Partager → « Sur l'écran d'accueil ».
- **Android (Chrome)** : menu ⋮ → « Installer l'application ».

Le build utilise des chemins relatifs (`base: './'`) : le dossier `dist/` peut être déposé sur n'importe quel hébergement statique, y compris dans un sous-dossier.

---

## Fonctionnalités

### Aujourd'hui
- Date du jour et **séance prévue** selon le planning hebdomadaire du plan actif (ou jour de repos), avec bouton pour commencer / reprendre.
- **Ma journée** : quatre anneaux concentriques (Entraînement, Eau, Nutrition, Habitudes) et score global. Un jour de repos compte comme réussi ; la nutrition suit les calories si un objectif existe, sinon les repas cochés. Chaque ligne de la légende mène à la section correspondante.
- **À faire maintenant** : prochaines actions selon l'heure (noter sa nuit le matin, prochain repas, eau en retard sur le rythme de la journée, habitudes restantes, suppléments, protéines en retard l'après-midi, pesée hebdomadaire, bilan IA le dimanche/lundi). Boutons rapides « Mangé », « Pris », « +250 ml ».
- **Célébrations** (confettis) : fin de séance, nouveau record de charge 🏆, toutes les habitudes du jour faites, paliers de série (7, 14, 30, 50, 100… jours) et fin de l'accueil.
- **Calories & macros** du jour par rapport à l'objectif (raccourci vers l'onglet Macros).
- **Hydratation** : boutons +250 ml / +500 ml (et −250 ml pour corriger), objectif personnalisable.
- **Note du jour** : énergie et sommeil (1 à 5) + texte libre, enregistrés automatiquement.

### Premier lancement
- **Accueil en 6 étapes** : objectif, lieu d'entraînement, séances par semaine, niveau et profil (facultatif) → **programme recommandé** (ou programme sur mesure par l'IA, ou garder l'actuel) → **objectifs nutritionnels calculés** (calories, macros, eau) → choix des **habitudes**. « Passer » à tout moment ; « Revoir l'accueil » dans Réglages › À propos.

### Entraînement
- **Programmes modèles sans IA** (Programme › Programmes modèles) : Full body 3 jours, Haut/Bas 4 jours, Push/Pull/Legs 3 jours, Maison haltères 3 jours, Poids du corps 3 jours. Détail et muscles travaillés avant de choisir ; l'ancien programme reste restaurable.
- **Mode séance guidée** (plein écran) : un exercice à la fois, charge et répétitions en très gros (toucher le nombre pour le taper, −/+ pour ajuster), valeurs reprises de la série précédente, gros bouton « Valider la série », repos en grand compte à rebours, passage automatique à l'exercice suivant.
- Onglet **Programme** : créer, renommer, dupliquer, réordonner et supprimer des séances ; éditer les exercices (séries, fourchette de répétitions, repos, notes) ; **planning hebdomadaire** (séance ou repos pour chaque jour).
- Onglet **Cardio** : course, marche, randonnée, vélo, natation, rameur, elliptique, HIIT, sport collectif, yoga… avec durée, distance, **intensité ressentie** (léger / modéré / intense), FC moyenne et note. **Allure** calculée (min/km, km/h ou min/100 m) et **calories estimées** (MET × poids × durée, avec la dernière pesée ; équation ACSM pour la course et la marche quand la distance est connue), remplaçables par la valeur de la montre. Résumé de la semaine (durée, distance, kcal) et **repère OMS de 150 min** d'activité modérée (une minute intense compte double). Les activités bouclent l'anneau Entraînement du jour, apparaissent dans le calendrier, le journal, le bilan IA et les sauvegardes.
- Onglet **Séance** : choix de la séance, saisie **charge / répétitions / série validée** pour chaque série, ajout de séries supplémentaires.
- **« Dernière fois : 3×10 à 40 kg »** sous chaque exercice, pour la surcharge progressive. Le lien se fait par **nom d'exercice** : il survit aux changements de cycle.
- Colonne « Précédent » et valeurs de la dernière séance en indication ; valider une série vide reprend automatiquement ces valeurs.
- **Avatar des muscles** sur chaque exercice (silhouette face/dos, muscles principaux en couleur pleine, secondaires atténués) et **muscles de la séance** en en-tête (et sur l'écran Aujourd'hui).
- **Fiche technique** (bouton « Technique » ou toucher l'avatar) : muscles travaillés, 3 points clés d'exécution, bouton **« Voir la technique sur YouTube »** (recherche en français), et possibilité d'**enregistrer sa vidéo préférée** (lien YouTube lu directement dans la fiche, lecteur youtube-nocookie).
- **Bibliothèque intégrée** d'une cinquantaine d'exercices courants (muscles + points clés), reconnus par leur nom ; les muscles sont modifiables dans le programme (principal → secondaire → retiré) et renseignés automatiquement par l'IA.
- **Remplacer un exercice** (machine occupée, mouvement gênant) : alternatives de la bibliothèque qui travaillent les mêmes muscles, avec le matériel indiqué, **pour cette séance seulement** (le programme ne change pas et les historiques des deux exercices restent séparés) ou **dans le programme**. Un autre nom libre est aussi possible.
- **Échauffement et disques** : séries d'échauffement calculées depuis la charge de travail (barre à vide, ≈ 40/60/80 %), et **disques à mettre de chaque côté** (25, 20, 15, 10, 5, 2,5, 1,25 kg) ; barre de 20, 15 ou 10 kg, ou aucune (haltères, machine).
- **Objectif de surcharge progressive** sous chaque exercice (« double progression ») : quand toutes les séries prévues atteignent le haut de la fourchette, l'app propose d'augmenter la charge (+2,5 kg, ou +1 kg sous 20 kg) ; sinon, d'ajouter une répétition ou de consolider. Les cases kg/reps sont préremplies en gris avec cet objectif, et valider une série vide le reprend.
- **Minuteur de repos** (clic sur « Repos 2 min » ou lancement automatique à la validation d'une série) : ±15 s, pause, alerte sonore + vibration + signal visuel. Il reste actif quand on change d'onglet.
- **Notes techniques** par exercice (ex. « banc au cran 3 »), conservées dans le plan.
- **Terminer la séance** : enregistrement daté dans l'historique, bilan (durée, séries, volume) et détection des **records de charge**.
- La séance en cours est sauvegardée en continu : un rechargement de page ne perd rien.

### Diète & Suppléments
- Repas types (nom, horaire, aliments, calories et protéines optionnelles) et suppléments (nom, dosage, moment de prise) : ajout, modification, réordonnancement, suppression via le bouton ⚙.
- Case à cocher quotidienne par repas / supplément, champ **écart / substitution** par repas.
- **Remise à zéro automatique à minuit** : les cases sont indexées par date, l'historique de chaque jour est conservé.
- Graphique d'**adhérence sur 14 jours** et moyenne sur 7 jours.

### Calories & macros (onglet Diète & Suppl. › Macros)
- **Bilan du jour** : calories, protéines, glucides et lipides par rapport aux **objectifs** (saisis, suggérés depuis votre profil, générés par l'IA, ou à défaut la somme des repas du plan). Navigation vers les jours précédents pour compléter un oubli.
- **Repas du plan cochés** : leurs valeurs (calories, protéines, glucides, lipides) s'ajoutent automatiquement et sont figées dans l'historique.
- **Code-barres** : scan avec la caméra (détecteur natif sur Android, bibliothèque ZXing ailleurs) ou saisie du code, puis recherche dans **Open Food Facts** (gratuit) ; choix de la quantité (portion du fabricant, 50 g, 100 g…). Produit inconnu → saisie manuelle.
- **Photo de repas (IA)** : l'IA identifie les aliments et estime quantités, calories et macros ; tout est modifiable avant l'ajout (changer les grammes recalcule les valeurs). La photo n'est pas conservée. Environ 1 centime par photo.
- **Saisie manuelle** (calories calculées depuis les macros si besoin) et **ajout rapide** des aliments récents.
- **Historique** des calories sur 14 jours avec ligne d'objectif, moyennes calories et protéines sur 7 jours.

### Habitudes (style de vie)
- **Habitudes personnalisables** : oui/non (pas d'alcool, étirements…), compteur (fruits et légumes, verres d'eau…) ou durée (marche, méditation…), chaque jour ou X jours par semaine. Cinq habitudes proposées au départ, et des idées à ajouter en un geste.
- **Saisie en un geste** depuis l'onglet ou la carte « Habitudes du jour » de l'écran Aujourd'hui ; les habitudes hebdomadaires disparaissent de la journée une fois l'objectif de la semaine atteint.
- **Séries** (jours ou semaines d'affilée), meilleure série, taux de réussite sur 30 jours et calendrier des 6 dernières semaines par habitude.
- **Sommeil** : heures de coucher et de lever, durée calculée, qualité, graphique des 14 dernières nuits (zone 7–9 h).
- **Humeur, énergie et stress** du jour.
- Inclus dans la sauvegarde, l'import JSON (section `habits`) et le bilan hebdomadaire de l'IA.

### Progression & Notes
- **Mesures corporelles** : poids, % de masse grasse et 9 mensurations (taille, hanches, poitrine, épaules, cou, bras, avant-bras, cuisse, mollet), à une date donnée.
- **Graphiques interactifs** (Recharts) : évolution de chaque mesure ; mode **Comparer** jusqu'à 4 mesures en % d'évolution (unités différentes sur une même échelle) ; progression des charges par exercice (charge max + 1RM estimé), avec filtres de période.
- **Équilibre musculaire** (onglet Charges) : séries par muscle sur 7 jours ou en moyenne sur 4 semaines (muscle principal = 1 série, secondaire = ½), sur l'avatar en dégradé et en barres avec un repère indicatif de 10 à 20 séries par semaine ; muscles négligés signalés.
- **Records personnels** : charge maximale, 1RM estimé et meilleures répétitions par exercice, tous cycles confondus, avec badge « Nouveau ».
- **Calendrier** (onglet Journal) : séances du mois, jours où le journal est rempli, semaines consécutives avec au moins une séance.
- **Photos de progression** (face, profil, dos) : galerie, **comparaison avant/après** avec écart en jours et en kg. Stockées sur l'appareil (IndexedDB), incluses dans la sauvegarde complète.
- **Bilan de la semaine (IA)** : analyse des 7 derniers jours (séances et charges comparées à la fois précédente, calories, adhérence, eau, poids, mesures, ressentis, suivi du bilan précédent) → points forts, points à améliorer, recommandations. Bouton **« Ajuster mon programme »** qui transmet les recommandations au générateur. Bilans conservés dans l'historique.
- **Journal** chronologique des séances terminées (détail dépliable), notes du jour, écarts alimentaires et mesures.

### Réglages · Gestion des plans & sauvegardes (icône ⚙ en haut)
- **Exporter le plan actuel** (entraînement, diète, suppléments, objectif d'eau — sans historique) : copier, télécharger, ou **copier avec les instructions pour une IA**.
- **Rappel de sauvegarde** sur l'écran Aujourd'hui quand aucune sauvegarde n'a été faite depuis 14 jours (ou jamais), et bouton **« Envoyer »** qui ouvre le menu de partage du téléphone (Google Drive, WhatsApp, e-mail…) avec le fichier ; téléchargement en repli. La date de la dernière sauvegarde est affichée.
- **Exporter la sauvegarde complète** (plans + historique + mesures + bilans ; photos de progression en option dans le fichier téléchargé).
- **Importer** (coller un JSON ou choisir un fichier `.json`), avec détection automatique du type de fichier :
  - **Option 1 — Mettre à jour uniquement les plans** (recommandé pour un nouveau cycle) : remplace les sections présentes (séances, repas, suppléments, hydratation — au choix via des cases à cocher) **sans toucher à l'historique**.
  - **Option 2 — Restaurer une sauvegarde complète** : remplace toutes les données.
  - **Aperçu avant application** (avant → après, nombre d'exercices reliés à l'historique), avertissements pour les corrections automatiques, et **erreurs explicites** avec le chemin exact du champ fautif (ex. `training.workouts[0].exercises[2] : « sets » doit être un nombre entre 1 et 20`).
- Thème, **couleur d'accent** (émeraude, bleu, violet, orange), options du minuteur, rechargement du plan d'exemple, effacement des données.

### Intelligence artificielle (facultative)
Génère un programme d'entraînement, une diète (calories et protéines par repas, hydratation) et des suppléments **directement dans l'app**, via l'API Claude.

- **Mise en route :** Réglages › *Intelligence artificielle* › collez votre clé API Anthropic (`sk-ant-…`, créée sur console.anthropic.com) › « Enregistrer et tester ». Fixez une limite de dépense mensuelle dans la console.
- **Utilisation :** bouton **« Générer un programme avec l'IA »** (Entraînement › Programme) ou **« Générer diète et suppléments avec l'IA »** (onglet Diète & Suppl.). Renseignez objectif, niveau, jours, matériel, régime, blessures… puis *Générer*.
- **Aperçu avant application :** avis du coach, avant → après, choix des sections à remplacer, et **ajustements en langage naturel** (« remplace le squat par la presse »). Rien n'est modifié tant que vous ne cliquez pas sur *Appliquer le plan*.
- **Progression réelle :** l'option « Partir de mon programme actuel » envoie vos dernières charges à l'IA pour faire évoluer le cycle (mêmes noms d'exercices → historique conservé).
- **Filet de sécurité :** le plan d'avant la dernière génération peut être restauré (Réglages › Intelligence artificielle).
- **Autres usages :** photo de repas (onglet Macros, ≈ 1 centime) et bilan de la semaine (Progression › Journal, quelques centimes).
- **Coût :** pas d'abonnement, paiement à l'usage. Ordre de grandeur avec Sonnet 5.5 : environ 4 centimes par plan ; le coût de chaque génération et le total du mois sont affichés. Modèles au choix : Haiku 5.5 (le moins cher), Sonnet 5.5 (par défaut), Opus 5.5.
- **Confidentialité :** la clé est stockée dans le `localStorage` de l'appareil (clé `fittrack:ai:v1`), **jamais dans le code du site ni dans les exports JSON**. Les requêtes partent directement de l'appareil vers Anthropic. Sans clé, l'app fonctionne exactement comme avant (import / export JSON).
- Les conseils générés sont généraux et ne remplacent pas un avis médical.


---

## Organisation des données

Tout est sauvegardé automatiquement dans le `localStorage` du navigateur, dans **des clés séparées** :

| Clé | Contenu | Touché par « Mettre à jour les plans » ? |
|---|---|---|
| `fittrack:plans:v1` | **Plans actifs** : programme et planning, repas types, suppléments, objectif d'eau | Oui |
| `fittrack:logs:v1` | **Historique** : séances terminées (charges), activités cardio, journal quotidien (cases avec valeurs nutritionnelles figées, aliments ajoutés, eau, notes, écarts), mesures corporelles, bilans IA | **Non** |
| `fittrack:settings:v1` | Préférences (thème, minuteur) | Non |
| `fittrack:session:v1` | Brouillon de la séance en cours | Seulement si sa séance disparaît du plan |
| `fittrack:ai:v1` | Clé API, modèle, profil de génération, compteur de dépenses (**exclu de tous les exports**) | Non |

Les **photos de progression** sont stockées à part, dans IndexedDB (base `fittrack-media`), car le `localStorage` est limité à quelques Mo.

Chaque séance terminée copie le nom des exercices et du cycle : l'historique reste lisible même si le plan correspondant a été supprimé ou remplacé.

> Les données restent sur l'appareil et dans ce navigateur. Exportez régulièrement une sauvegarde complète.

---

## Format JSON d'un plan

C'est le format produit par « Copier / Télécharger le JSON du plan actuel ». Pour un import en mode *plans*, **chaque section est facultative** : seules les sections présentes sont remplacées.

```json
{
  "type": "fittrack-plan",
  "version": 1,
  "plans": {
    "training": {
      "name": "Cycle 2 — Upper / Lower",
      "workouts": [
        {
          "id": "upper",
          "name": "Upper",
          "focus": "Haut du corps",
          "exercises": [
            { "id": "bench", "name": "Développé couché", "sets": 4, "repsMin": 6, "repsMax": 8, "restSec": 150, "notes": "Banc plat",
              "muscles": { "primary": ["chest"], "secondary": ["triceps", "front_delts"] }, "videoUrl": "https://youtu.be/…" },
            { "id": "pullup", "name": "Tractions", "sets": 4, "repsMin": 6, "repsMax": 10, "restSec": 120 }
          ]
        },
        {
          "id": "lower",
          "name": "Lower",
          "exercises": [
            { "id": "squat", "name": "Squat barre", "sets": 4, "repsMin": 5, "repsMax": 6, "restSec": 180 }
          ]
        }
      ],
      "schedule": { "0": null, "1": "upper", "2": "lower", "3": null, "4": "upper", "5": "lower", "6": null }
    },
    "diet": {
      "targets": { "calories": 2800, "protein": 170, "carbs": 330, "fat": 85 },
      "meals": [
        { "id": "breakfast", "name": "Petit-déjeuner", "time": "07:30", "foods": "Flocons d'avoine, œufs, banane", "calories": 750, "protein": 40, "carbs": 95, "fat": 20 }
      ]
    },
    "supplements": [
      { "id": "creatine", "name": "Créatine", "dosage": "5 g", "timing": "Au réveil" }
    ],
    "hydration": { "goalMl": 3000 }
  }
}
```

- `schedule` : clés `"0"` (dimanche) à `"6"` (samedi) ; valeur = `id` d'une séance ou `null` (repos). Les noms de jours (`"lundi"`, `"monday"`) et les noms de séances sont aussi acceptés.
- `muscles` (facultatif) : identifiants `chest`, `front_delts`, `side_delts`, `rear_delts`, `traps`, `upper_back`, `lats`, `lower_back`, `biceps`, `triceps`, `forearms`, `abs`, `obliques`, `glutes`, `quads`, `hamstrings`, `adductors`, `calves` (noms français acceptés à l'import). Sans ce champ, les muscles sont déduits du nom. `videoUrl` (facultatif) : lien de démonstration.
- **Gardez le même `name` d'exercice** d'un cycle à l'autre pour conserver le lien avec l'historique des charges et la mention « Dernière fois ».
- L'import est tolérant envers les JSON générés par une IA : bloc ```` ```json ```` autour du JSON, `"reps": "8-12"`, `"rest": "2 min"` ou `"90s"`, `"diet"` sous forme de tableau, alias français (`nom`, `aliments`, `dose`, `moment`…), identifiants absents (générés automatiquement).

La sauvegarde complète (`"type": "fittrack-backup"`) contient en plus `logs` (`workouts`, `daily`, `body`) et `settings`.

---

## Stack technique

- React 19 + TypeScript, Vite
- Tailwind CSS 4 (thèmes via variables CSS)
- Zustand + Immer (état), persistance `localStorage` par bloc
- Recharts (graphiques, chargé uniquement dans l'onglet Progression)
- ZXing (lecture des codes-barres quand le navigateur n'a pas de détecteur natif, chargé à la demande) et l'API Open Food Facts
- IndexedDB (photos de progression)
- SDK `@anthropic-ai/sdk` (génération de plans par IA, chargé à la demande)
- vite-plugin-pwa / Workbox (manifeste, service worker, hors ligne)
- Vitest (tests de l'import/export et des calculs d'historique)

```
src/
├── lib/            # modèle de données, import/export JSON, calculs d'historique, utilitaires
├── store/          # état global, persistance, minuteur, notifications, navigation
├── components/     # composants d'interface partagés (cartes, jauges, fenêtres, graphiques…)
└── features/       # un dossier par onglet : today, training, diet, progress, settings
```
