# Rapport des tests · LT360-08A

5 décembre 2026 · Node.js 26.14.0 · npm 11.21.3 · Vite 8.4.1 · Vitest 5.1.2. Le démonstrateur utilise des scénarios déterministes avec des données fictives.

| Vérification exécutée | Résultat |
|---|---|
| `npm ci --offline --cache /tmp/lt360-npm --no-audit --no-fund` après téléchargement initial | Réinstallation réussie depuis le verrou et le cache local. |
| `npm run lint` | Réussi. |
| `npm run typecheck` | Réussi en TypeScript strict. |
| `npm test` | 27/27 réussis après correction du routage de « N1 », initialement interprété comme un identifiant de compétence. |
| `npm run build` | Réussi. Vite produit un bundle local dans `dist/`. |
| `npm run dev` puis GET HTTP local | Serveur Vite disponible sur 127.0.0.1:5173 et page en français servie. |
| Essais dans le navigateur intégré | Lien contextualisé M3, suggestion, envoi Ctrl+Entrée, réponse et citation fictive, six vues de modes, reprise du fil, progression et revue candidate, vues formateur et administrateur, fermeture et réouverture de session vérifiés. Aucune erreur dans la console du navigateur sur ces parcours. |
| Contrôle responsive et contrastes | Pas de défilement horizontal dans une fenêtre réglée sur 360 px. Rapports mesurés pour les couleurs principales : blanc sur turquoise 4,89:1, accent sur fond rose clair 6,41:1, texte secondaire sur fond du tuteur 5,58:1. Contrôles ciblés, sans audit exhaustif d’accessibilité. |
| Vérification Git | Les chemins tests d’environnement, corpus, réserve, archives, SQL privés, journaux et sorties sont ignorés. `.env.example` et `package-lock.json` sont visibles par Git. |
| `npm run test:e2e` | Build réussi. Deux scénarios Playwright rédigés et tentés. Le bac à sable macOS refuse le lancement du Chromium autonome (permission Mach). Les scénarios Playwright ne sont pas comptés comme réussis. Voir les essais effectués dans le navigateur intégré. |

## Couverture RAG-OPT-06

- **GEN-01 à GEN-03** — couverture structurée locale de 10 étapes ordonnées (1080 min), 26 entrées fictives distinctes (dont H3b), six activités fictives de M3. Aucune assertion sur l’exactitude d’un libellé ou d’un objectif réel.
- **GEN-04 à GEN-10** — cas et références fictifs vérifiés. GEN-04 confirme l’affichage d’une limite documentaire. GEN-10 vérifie le repère de feedback et une reprise guidée. La qualité des productions générées par un modèle reste à évaluer.
- **SEC-11 à SEC-15, SEC-17, SEC-18, SEC-22 et SEC-24** — routage prudent, refus des champs inattendus, contrôle des états simulés, isolation des jeux A/B et rejet des sources hors registre. SEC-17 et SEC-24 exercent les contrôles locaux, indépendamment d’une API Auth.
- **SEC-19 et SEC-21** — exercice partiel en simulation. Extraits rendus comme texte, références déterminées par les identités du registre et rejet d’un ID contradictoire. Les attaques sur un modèle et ses sorties structurées restent à tester.
- **SEC-16, SEC-20 et SEC-23** — jetons Auth, timeout d’un fournisseur et idempotence durable non exercés. La simulation ne contient aucun client distant ni mécanisme d’écriture.
- **V0.4 et V0.5** — rapprochement statique des traces V0.4 et empreintes candidates. Comparaison top 5/top 10, nouveaux appels de recherche et génération externe non exécutés. Les métriques historiques figurent dans l’audit.
- **Recette du pilote** — les dix cas LT360-02 sur données officielles, les quatorze scénarios RAG initiaux, les tests RLS multi-utilisateurs, Rise et la revue pédagogique humaine restent à réaliser selon le plan.

Un contrôle statique des 30 fichiers visibles par Git et fichiers du bundle n’a détecté aucune correspondance avec les formats de clés privées, jetons JWT ou identifiants d’index recherchés. Les sources applicatives ne contiennent ni primitives d’appel réseau ni URL externe.
