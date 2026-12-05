# Learning Tutor 360 · LT360-08A

Démonstrateur francophone pour tester un tuteur d’accompagnement des adultes. Les trois espaces affichent **Mode simulation**. Les réponses sont produites par des règles locales et des données inventées. Le navigateur communique uniquement avec le serveur Vite local pour charger l’application.

## Démarrage

Node.js 22.13+ et npm. Depuis le dépôt de l’application :

```bash
cd ~/Documents/LearningTutor360/04_Application
npm ci
npm run dev
```

Ouvrez [le tuteur local](http://127.0.0.1:5173/). Le premier téléchargement npm nécessite l’accès au registre. Les dépendances déjà installées permettent ensuite de lancer et tester la simulation hors ligne. Aucune configuration `.env` n’est requise.

- **Participant** — choisissez une étape et l’un des six modes. Cliquez sur la suggestion ou saisissez une demande, puis utilisez **Envoyer** ou Ctrl/⌘ + Entrée. Essayez « Quelles sont les étapes et la durée du parcours ? », « Quels sont les objectifs des six activités de M3 ? » ou « Expliquez Bloom et SMART ».
- **Ma progression** — consultez les observations fictives du profil participant et le statut de revue. L’historique, limité à 20 tours par étape et mode, se retrouve en changeant de mode dans la session. Il est effacé en quittant le profil ou en rechargeant la page.
- **Formateur** — consultez les modes et les stratégies pour la revue pédagogique.
- **Administrateur** — consultez le diagnostic local. Le sélecteur de profil permet d’essayer ces vues avec les profils prédéfinis. La future authentification par invitation et les permissions serveur feront l’objet d’un lot séparé.

Le lien [simulation contextualisée M3](http://127.0.0.1:5173/tutor?course=IFAGE-FDF-N1&module=M3) suggère une étape connue. Le contexte d’inscription devra être vérifié côté serveur lors de l’intégration réelle.

## Validation et aperçu du build

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
```

L’aperçu du bundle est disponible sur [le port 4173](http://127.0.0.1:4173/).

```bash
npx playwright install chromium
npm run test:e2e
```

## Application et rapports

- `src/app.tsx` et `src/styles.css` — écrans, navigation, styles Tailwind et icônes Lucide. `src/components/ui/button.tsx` suit le modèle shadcn/ui avec CVA et fusion des classes Tailwind.
- `src/contracts.ts`, `src/router.ts`, `src/tools.ts` — cinq interfaces de lecture, sélection par intention, validation des entrées et vérification des sources fictives.
- `src/fixtures.ts`, `src/pedagogy.ts`, `src/tutor.ts` — données inventées, six modes, douze stratégies et génération déterministe.
- [Audit des ressources](docs/AUDIT-LT360-08A.md), [rapport d’exécution](docs/TESTS-LT360-08A.md) et [plan des prochains lots](docs/PLAN-LOTS-SUIVANTS.md).
