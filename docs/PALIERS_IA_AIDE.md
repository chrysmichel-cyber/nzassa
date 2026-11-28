# v0.23.0 : paliers payants, IA pour les mots, aide guidée

Réponse aux trois remarques du jury. Ce document dit ce qui est **fait et testé**, ce qui est **simulé**, et ce qui **reste à décider**.

## 1. Accès payant : musée, jeux, quiz

| | Coulé | Semi-coulé | Debout |
|---|---|---|---|
| Prix (XOF / 30 jours) | 0 | 2 000 | 5 000 |
| Quiz du village | 1 essai / jour | 5 essais / jour | illimité |
| Musée | aperçu (3 objets) | complet | complet |
| Jeux | Awalé | Awalé, Dames, Bataille, Menteur | tous (+ Échecs, Belote) |

Tout est dans `server/plans.json` (hypothèses de l'équipe à valider : durée, nombre d'essais, jeux par palier). Regarder une partie reste gratuit.

**Équité** : payer n'achète jamais un meilleur classement. Seul le premier quiz de la journée compte (`rankedPerDay`), pour tous les paliers ; les essais en plus sont de l'entraînement (message affiché au joueur).

**Qui fait autorité** : le serveur (`server/entitlements.cjs`) pour le quiz et les tables en ligne (erreurs `quota` et `palier`). Le musée et les jeux hors connexion sont verrouillés côté interface seulement : un navigateur ne peut pas protéger un contenu hors ligne. Les invités sont en Coulé.

**Paiement** (`server/payments/`) : `NZASSA_PAYMENT=none` (défaut) : aucun paiement, l'interface le dit. `sandbox` : **simulation marquée DÉMO**, aucun argent. Un vrai fournisseur (Wave, Orange Money, MTN MoMo, CinetPay…) reste **à brancher** : même interface, confirmation par rappel serveur-à-serveur signé, jamais depuis le navigateur. Rien n'est encaissé aujourd'hui.

Routes : `GET /v1/plans`, `GET /v1/entitlement`, `POST /v1/checkout`, `POST /v1/checkout/confirm` (simulé seulement), `POST /v1/entitlement/redeem` (code de démonstration `NZASSA_DEMO_CODE`, désactivé par défaut ; palier Debout 1 jour pour le jury).

Persistance : `NZASSA_DATA_DIR` (fichier JSON). Sur Render gratuit le disque est effacé au redémarrage : prévoir une base (Supabase) avant un vrai lancement.

## 2. IA : mise à jour des mots de chaque langue

Flux : proposition (joueur connecté, ou suggestion de l'IA) → contrôles automatiques (format, doublon, filtre) → avis de l'IA → file « à valider » → **relecteur humain** → seuls les mots acceptés sont publiés (`GET /v1/words/approved`) et fusionnés par le jeu avec leur provenance (`validatedBy`).

- L'IA ne publie jamais. Elle répond « douteux » plutôt qu'inventer. Ses suggestions sont marquées `source: ia`.
- Les sens proposés à l'IA sont ceux présents dans au moins 3 autres langues et absents de celle-ci.
- Clé : `NZASSA_AI=anthropic`, `NZASSA_AI_KEY`, `NZASSA_AI_MODEL` (serveur seulement). Fournisseur interchangeable (`server/ai/`). **Le fournisseur Anthropic est testé avec une API simulée, pas contre l'API réelle** (aucune clé ici).
- Relecture : `NZASSA_ADMIN_TOKEN` + page `review.html` (jeton gardé en mémoire de la page).
- Joueurs : formulaire « Proposer un mot » (5 par jour et par compte).
- Limite : la qualité linguistique dépend des relecteurs. Il faut recruter des locuteurs natifs.

## 3. Aide guidée (mobile et ordinateur)

Bouton « ? » (en jeu et à l'accueil, touche `?` ou F1), 9 sujets avec gros pictogrammes, instructions séparées **ordinateur** et **téléphone**, **lecture à voix haute** (voix de l'appareil, français), « Tout écouter », option « Grand texte », proposition d'aide à la première visite, ouverture sur le bon sujet (musée, jeux, quiz, paliers). Sans voix sur l'appareil, l'interface le dit.
Limite : la voix dépend de l'appareil ; non testée sur de vrais téléphones ni avec des personnes qui lisent peu (à faire).

## Tests
`tests/entitlements.test.cjs`, `tests/wordqueue.test.cjs`, `tests/plans-client.test.cjs` : 436 tests, tous verts ; lint 0/239 fichiers ; build OK ; contrôle rapide navigateur (PC 1280 px et téléphone 390 px) : aide et fenêtre des paliers s'ouvrent sans débordement.

---

# v0.24.0 : personnages pédagogiques et lieux du village

**Personnages** (`js/village/teach.js`) : chaque habitant a une fonction annoncée dans le dialogue et une vraie conversation de plusieurs pages, avec traduction et audio (bouton d'écoute) :
- Awa **raconte** (contes de la langue, mots du conte avec leur sens) ; Fatou **fait goûter** (mots du marché et de la cuisine) ; le joueur de tambour **transmet** (rythme, nombres) ; l'ancien **explique** (histoire de la langue, personnalité) ; Maître Ibou **enseigne** (salutations, nombres, puis leçon et quiz).
- Les mots appris pendant la conversation sont ajoutés au carnet.
- **Rien n'est inventé** : mots, traductions, contes et histoire viennent des données de la langue (brouillons non validés). Si une donnée manque, le personnage le dit. Test sur les 42 langues jouables : chaque mot affiché avec son sens existe dans les données.
- **Audio** : voix de synthèse du navigateur, approximative pour les langues africaines, pas une voix de locuteur natif. De vrais enregistrements de locuteurs restent à faire.

**Lieux identifiables** (`js/village/zonesui.js`) : école, espace des contes, marché, cuisine, place du village (jeux), plus atelier, palabres, feu, jardin, eau, tambour, mémoire. Bandeau « Tu es à… » en entrant dans une zone, icônes sur la mini-carte, bouton 📍 « Lieux du village » avec « Y aller » (flèche de guidage).

**Corrigé au passage** : la proposition « Besoin d'aide ? » (v0.23.0) pouvait masquer des commandes en jeu ; elle n'apparaît plus qu'à l'accueil.

**Tests** : `tests/teach.test.cjs` ; e2e mis à jour (dialogues à plusieurs pages) et nouveaux contrôles des lieux. Exécutés : les sections 1 à 13 de l'e2e (88 vérifications, 0 échec) et le bloc des lieux (4/4). Les sections de l'e2e qui exigent la configuration des comptes n'ont pas pu être lancées ici.

## v0.25.0 — Tutoriel de première partie

- Au **tout premier lancement** (aucune sauvegarde, premier village choisi), un tutoriel guidé démarre dès que l'écran d'accueil/panneaux sont fermés (`js/tutorial/tutorial.js`).
- 9 étapes : but du jeu, enjeux (apprendre et préserver langues/cultures, progression, classement équitable), marcher, parler aux habitants, écouter (🔊), repérer les lieux (marché, école, cuisine, place, contes), jeux, paliers (coulé / semi-coulé / debout), fin.
- Étapes « action » validées automatiquement (déplacement, ouverture d'un dialogue…) ; « Passer cette étape » et « Passer le tutoriel » toujours disponibles.
- Mémorisé dans `localStorage` (`lca-tuto`) ; rejouable via Aide → « 🎓 Revoir le tutoriel ».
- Pas de lecture vocale automatique : bouton 🔊 (synthèse du navigateur, approximative).
- Classes CSS dédiées (`tu-m`, `tu-b`, `tu-btns`, `tu-row`) : `tb`, `tbar`, `trow` existaient déjà dans la feuille globale.
- Limites : testé en navigateur simulé (mobile 390×780 et PC), pas sur vrais téléphones ni avec des utilisateurs peu lecteurs ; textes en français uniquement.

## v0.25.1 — Rendu 3D plus naturel

- Village three.js : courbe de tons **ACES Filmic** (exposition 1,2) : sol moins « brûlé », hautes lumières conservées, ombres plus lisibles. Aucun changement de moteur ni de format.
- Le moteur reste **three.js** (site statique, léger sur téléphone). Remplacer par Unreal Engine n'est pas faisable sans application installée ou streaming GPU (pas d'export web depuis UE5) : écarté.
- Vérifié sur rendu logiciel headless uniquement ; non testé sur vrais téléphones. Les musées (relief) ont leur propre rendu, inchangé.

## v0.25.2 — Ouverture à l'horizontale (appli installée)

- `manifest.webmanifest` : `orientation: "landscape"` ; en plus, verrouillage JS (`screen.orientation.lock`) quand l'appli est lancée en mode installé.
- Android (Chrome) : respecté à l'installation. **iOS/Safari ignore le manifeste et le verrouillage** : l'iPhone peut rester en vertical (non réglable côté web).
- Si l'appli était déjà installée, il faut la **réinstaller** pour que le nouveau manifeste soit pris en compte.
- Non testé sur vrais téléphones.
