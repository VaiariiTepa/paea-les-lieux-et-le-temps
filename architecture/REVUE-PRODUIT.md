# Revue du prototype Paea · décembre 2026

Cette revue couvre l’application indépendante, pas le site historique ni son corpus de travail. Le prototype distribué n’utilise que six récits d’essai. Les positions et dates d’illustration ne constituent pas des faits historiques.

## Constat initial et évolution

| Sujet | Constat sur la première version | Réponse retenue |
|---|---|---|
| Entrée et navigation | À 320 × 568 px dans Chromium, le menu s’étalait sur une ligne supplémentaire et la première action de l’accueil commençait vers 630 px. | Menu compact, hiérarchie claire, action prioritaire et recherche directe. |
| Quartiers | Carte et liste se répétaient ; les six récits étaient affichés avant le choix d’un quartier. | Une seule vue active, liste en premier sur petit écran, carte disponible, seuls les récits du quartier choisi sont affichés. Retour et URL partagée. Quand JavaScript est absent, les listes complètes restent consultables. |
| Recherche | Les filtres occupaient l’écran avant les résultats, le corps complet des récits était dupliqué dans le HTML de l’index et jusqu’à 50 fragments pouvaient être chargés. | Filtres rangés dans un volet facultatif ; index de métadonnées compact ; texte intégral sur demande, avec récupération bornée et liste statique de repli. |
| Frise | Les entrées à date indéterminée suivaient les autres sans séparation éditoriale. | Une section séparée distingue ce qui n’a pas de date ; tri et état restent accessibles. |
| Récit | Deux gros boutons se disputaient l’attention ; en démo, le mot « preuve » pouvait évoquer un document réel. | Priorité aux sources d’essai, partage en action secondaire, retour au quartier. La page distingue explicitement l’exercice documentaire d’une preuve réelle. |
| Publication | Le dossier compilé et les sources pouvaient diverger entre deux mises à jour ; aucun inventaire assorti de sommes de contrôle. | Contrôle d’un lot statique avant copie vers Pages : fichiers permis, routes attendues, correspondance de l’index, marqueur de fiction, empreintes SHA-256, huit contrôles de schéma existants. Les empreintes vérifient l’intégrité, pas la provenance ou les droits. |

## Revue 2 : retour à l’endroit utile

Une fiche de récit n’est pas toujours ouverte depuis la carte. La deuxième passe vérifie le retour depuis la recherche, la frise, les thèmes et l’accueil, sans accepter de redirection externe. Depuis une URL directe, le lien de secours retourne au quartier. Le chemin, l’état de recherche et le focus sont restaurés dans le navigateur lorsque le récit vient d’une liste explorée.

Dans la recette Chromium de la frise à 320 × 568 px, le début du premier récit est passé de 718 à 424 px grâce à la coque compacte et au nouveau regroupement. Le titre est désormais lisible sans défilement. Ce sont des mesures de mise en page, pas un test d’usage auprès d’habitants.

## Revue 3 : première réponse visible sur petit écran

Le test à 320 × 568 px a montré que le champ de recherche était devenu visible mais pas le premier résultat. La dernière passe supprime les libellés visibles en double (en conservant le libellé au lecteur d’écran), réduit l’espace entre champ et filtres, et aligne le nombre de résultats avec leur titre. La recette bloque désormais si le premier lien n’est pas entièrement visible à cette taille dans l’état initial.

## Direction graphique

Référence : *Tactile Diorama Studio* de Paea. Les surfaces papier structurent l’orientation, l’argile distingue l’action, la porcelaine privilégie la lecture. Les animations ne portent aucune information indispensable. Sur les petits écrans, priorité à la lecture et aux cibles : ne pas réduire la hauteur d’un bouton pour résoudre un manque d’espace. Les SVG de la démo sont originaux et schématiques ; le ZIP de référence ne fait pas partie du dépôt.

## Reste à faire avant de publier de l’histoire réelle

1. **Bloquant éditorial :** produire un premier export public autorisé avec identifiants stables, droits par média, précision du lieu et de la date, références d’affirmation, variante d’orthographe, liens retirables. L’état « validé » dans le corpus ne vaut pas permission de publier. Mettre une double revue éditoriale et diffusion dans le processus, sans créer de base de données serveur.
2. **Bloquant technique pour un lot réel :** fabriquer un contrat public versionné à côté du schéma de démonstration. Ajouter des jeux de contrôle prouvant qu’un brouillon, un passage privé, une localisation sensible ou un média non autorisé ne peuvent apparaître dans le HTML, une copie brute, l’index, le dépôt ou ses versions. Le vérificateur actuel reste volontairement en mode démo.
3. **Avant un gros catalogue :** mettre en recette un export purement synthétique de taille comparable (par exemple 400 entrées) ; tester pertinence, variantes tahitiennes, temps de réponse, navigation doublée par une liste et poids transféré à la première recherche. Ne pas importer de recensions réelles pour le benchmark. Vérifier aussi les liens retirés et les redirections d’URL.
4. **Qualité réelle en usage :** faire essayer « trouver son quartier », « retrouver un ancien nom » et « partager une source » sur Android et iPhone, puis tester avec VoiceOver ou NVDA. Les tests Chromium et le contrôle du clavier ne sont pas une certification WCAG. Mesurer le temps et le nombre de reprises avant d’ajouter des réglages.
5. **Maintenance :** garder dépendances verrouillées, retester les SVG et mises à jour du compilateur sur données approuvées ; surveiller les alertes sans forcer de changement majeur à l’aveugle. Documenter la restauration du dernier lot public.

## Architecture retenue

Pas de backend HTTP, de connexion, de base hébergée, de traceur ni de PWA. Les opérations sensibles sont en amont : sélection, validation du lot, compilation et publication statique. Préférer un seul parcours « quartier → récit → source → retour » solide à des ajouts comme comptes, recommandations, carte plein écran ou favoris multi-appareils.

## Revue 4 : répétition sur 400 fiches artificielles

- Le premier essai reproduit un faux « Aucun résultat » sur un mot présent uniquement dans le corps du récit attendu : le quartier et le thème étaient appliqués après la sélection de 24 des résultats généraux. Les filtres Pagefind s’appliquent maintenant avant la sélection ; la fiche attendue ressort dans trois essais.
- Les résultats de recherche et les cartes de quartier ou de thème s’affichent par groupes de 12. Au clavier, « Afficher plus » donne le focus au premier élément ajouté. Le retour à la liste retrouve le lien ouvert et, pour le quartier testé, les 24 éléments déjà révélés. Les liens statiques restent consultables sans JavaScript.
- Simulation Chromium, 390 × 844 px, processeur ralenti quatre fois, latence 150 ms et débit 1,6 Mbit/s : sur trois essais, médiane de recherche large à froid de 2,37 à 2,08 s. Sur ce scénario, 42 chargements de fragments plutôt que 147 sur les trois suites comparables. Les cartes restent prérendues dans le HTML : environ 239 ko non comprimés dans le jeu de recherche mesuré. Les 12 éléments visibles réduisent l’effort de lecture, pas la taille initiale de ce HTML.
- Le générateur isolé et la recette browser sont reproductibles. Leur sortie à 400 fiches n’est pas publiée, et le préparateur de publication refuse ce lot. Les tests sur téléphones physiques et la validation des droits d’un premier paquet réel restent distincts.

## Revue 5 : mouvements qui expliquent un changement

Les formes de papier changent réellement de contour pour distinguer la carte, la liste, les quartiers, les filtres, l’absence de résultat et les sources. Les sélections de Tiapa, Papehue et Maraʻa ont des silhouettes différentes. Le même geste est repris près du contenu actualisé lorsque c’est utile : les textes restent lisibles, et le focus comme l’état des filtres sont indépendants de l’animation.

Les pages restent des documents séparés et empruntent les vrais liens. La transition de papier entre pages est un enrichissement natif lorsque le navigateur la prend en charge. Sans prise en charge, le lien ouvre simplement la page suivante. La préférence de mouvement réduit s’applique au changement de page et aux animations locales. Aucun mouvement en boucle n’est nécessaire à la visite.
