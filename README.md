# Paea, les lieux et le temps

Prototype indépendant, sans base de données, sans compte ni PWA. **Les récits et pièces d’essai sont fictifs**, même si les noms de quartiers servent de repères. Ne pas citer ces contenus comme des faits historiques.

## Vérifier et lancer
- Node.js 24 et npm.
- `npm ci`
- `node --test tests/check-data.test.mjs`
- `npm run build`
- `npm run preview -- --host 127.0.0.1`, puis ouvrir `/paea-les-lieux-et-le-temps/`.
- Ouvrir la racine d'un serveur statique avec `PAEA_BASE=/ npm run build`.
- Pour Pages, utiliser le bon sous-chemin dans `PAEA_BASE`. Le workflow construit un paquet statique et ne reçoit aucune base privée.

## Direction et corpus
Tactile Diorama Studio : palette et principes UI repris ; SVG dessinés pour le prototype. Aucun fichier extrait du ZIP, archive privée ou réplique du corpus. L'index Pagefind est généré exclusivement à partir des pages de récits de démonstration. Si l'index est indisponible, recherche sur le petit export local et navigation statique restent accessibles.

Toute intégration réelle requiert un schéma d'export public versionné distinct, la revue de chaque fait et référence et la vérification des droits. Le validateur courant accepte intentionnellement uniquement la démonstration et ne vaut pas audit des droits.

Pour signaler un défaut du prototype, noter la route, la taille d'écran et les étapes de reproduction.


## Recette et préparation d'une publication
- `npm test` vérifie le lot, ses chemins et la recherche.
- Recompiler, puis `npm run release:stage -- /tmp/paea-sortie-neuve` et `npm run release:verify -- /tmp/paea-sortie-neuve`. La destination doit être absente. Le manifeste inventorie les fichiers et leurs SHA-256.
- La configuration active de GitHub Pages publie le lot vérifié dans `main:/docs`. Préparer le lot, vérifier le manifeste et remplacer les anciens fichiers compilés avant l’envoi. Le workflow « Publier la démo Paea » est disponible si la source Pages passe à GitHub Actions : il reconstruit et vérifie le lot, puis publie sur déclenchement manuel. Ce workflow n’est pas la source active.
- Voir [la revue produit et les conditions d’un premier lot réel](architecture/REVUE-PRODUIT.md).

## Revue de charge privée
`node scripts/scale-fixture.mjs` crée un clone d’essai isolé et un jeu déterministe de 400 fiches inventées. Le terminal annonce son dossier compilé. Servir ce seul dossier sous `/paea-les-lieux-et-le-temps/` sur une adresse de boucle locale, puis lancer `PAEA_SCALE_URL=http://127.0.0.1:4353/paea-les-lieux-et-le-temps/ PAEA_LATENCY_MS=100 node scripts/scale-browser.cjs`. Adapter le port au serveur démarré. Ne jamais copier ce build dans `docs/` ; ce lot est incompatible avec le garde de publication normal.
