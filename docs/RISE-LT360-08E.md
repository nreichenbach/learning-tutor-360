# LT360-08E · Intégration Rise 360

## Bouton à préparer dans Rise

Ajouter un bloc **Bouton** dans la leçon. Libellé proposé pour M3 : **Ouvrir le tuteur — Construire une séance**. Choisir une page Web comme destination. Rise ouvre la page dans un nouvel onglet. L’apprenant peut revenir à la leçon en fermant cet onglet. [Guide Articulate des blocs Bouton](https://www.articulatesupport.com/article/Rise-How-to-Use-Button-Blocks)

| Usage | Destination |
|---|---|
| Recette sur ce Mac | `http://127.0.0.1:5173/tutor?course=SIM-A&module=M3` |
| Gabarit à renseigner après autorisation | `https://tuteur.example.invalid/tutor?course=IFAGE-FDF-N1&module=M3` |

Remplacer le domaine d’exemple après choix de la cible HTTPS et vérifier le code de chaque étape contre le référentiel validé. Les seuls paramètres du lancement sont `course` et `module`. Les valeurs sont relues après la connexion et comparées aux listes autorisées par Supabase. Un compte inscrit reçoit uniquement ses cours et les modules correspondants. Un cours non autorisé bloque l’envoi. Un module indisponible demande de choisir une étape autorisée. Une URL ambiguë est rejetée. L’URL ne véhicule aucun jeton d’authentification ni donnée personnelle. Aucun échange de suivi SCORM ou LMS n’est établi.

Pour une première invitation, terminer l’activation du compte depuis la boîte locale, puis ouvrir le bouton de la leçon. La session locale est portée par l’onglet. L’ouverture d’un nouvel onglet sans session fait apparaître la connexion, puis reprend le contexte de l’URL. [Recette d’invitation LT360-08C](TUTOR-CHAT-LT360-08C.md)

## Recette locale reproductible

Démarrer Docker et le banc avec les commandes du guide [LT360-08C](TUTOR-CHAT-LT360-08C.md), jusqu’au reset et à l’activation fictive de SIM-A. Puis ajouter la deuxième étape de la fixture Rise :

```bash
npx --no-install supabase db query --file supabase/fixtures/rise.sql
node --test scripts/test-rise-local.mjs
```

Lancer Vite en mode Auth comme dans le guide LT360-08C. Ouvrir [la page locale de lancement](http://127.0.0.1:5173/tests/fixtures/rise-lancement.html). Cette page est une fixture de test Vite avec trois liens en nouvel onglet. Elle ne fait pas partie du bundle de production.

1. Activer le bouton M3 au clavier. Le nouvel onglet affiche la connexion et le contexte reste dans l’URL.
2. Utiliser le compte fictif `a@example.invalid` et le mot de passe de la fixture LT360-08B. Vérifier le cours SIM-A, l’étape M3 sélectionnée et le badge « Mode simulation ». Envoyer une question fictive, puis recharger et vérifier la sélection du module.
3. Dans le même onglet authentifié, essayer `/tutor?course=SIM-B&module=M1` (cours non autorisé), `/tutor?course=SIM-A&module=M8` (module absent) et `/tutor?course=SIM-A&module=M3&module=M1` (contexte ambigu). Vérifier l’absence de formulaire d’envoi.
4. Refaire le parcours à largeur mobile, vérifier les contrôles sans défilement horizontal et se déconnecter. Tester le retour arrière décrit ci-dessous.

### Résultats observés le 5 décembre 2026

- **Navigateur intégré** — activation au clavier du bouton local, nouvel onglet, connexion réelle sur Auth local, conservation de SIM-A/M3 après connexion et recharge. Envoi et déconnexion vérifiés. Les trois contextes invalides ou non autorisés ont affiché leur état de refus sans formulaire d’envoi. Le message navigateur a été retrouvé dans une conversation SIM-A/M3 en base.
- **Affichage mobile simulé** — fenêtres réglées à 360 et 320 px en portrait. Formulaire utilisable, sélecteurs et conversation dans la largeur disponible. Aucune validation sur appareil physique ni dans un cours Rise publié.
- **Automatisation** — 51 tests applicatifs dont 10 de contexte Rise, 65 assertions pgTAP et six scénarios HTTP de régression et de recette du lien. Lint, vérification TypeScript et compilation réussis.
- **Retour arrière local** — agent fictif désactivé. L’API répond 403 au nouveau message sur SIM-A/M3 et le message mobile précédemment enregistré reste en base. La pile Supabase a été arrêtée après le contrôle.

## Mise en service à préparer après autorisation

| Point de décision | Preuve à obtenir avant ouverture |
|---|---|
| Cible et configuration | Identifier les projets autorisés et le domaine HTTPS. Préparer une version adaptée à la cible. Les URL et identifiants de la simulation 08C–08E sont propres au banc local. |
| Intégration Rise | Mettre à jour un brouillon ou une copie du cours sous contrôle de version. Vérifier les destinations par leçon, le retour au cours, le clavier, les navigateurs mobiles et le rendu dans le LMS cible. |
| Auth et sécurité | Valider les invitations, les URL de retour exactes, le CORS de la passerelle, l’isolation de l’inscription, la révocation, les quotas et les journaux minimisés. Conserver la politique du nouvel onglet. |
| Données et qualité | Valider le corpus et les citations selon LT360-08D. Obtenir la validation institutionnelle des accès, de la conservation, des coûts et de la procédure d’incident avant toute utilisation de données réelles. |
| Autorisation | Archiver la version précédente du cours, les destinations des boutons, les versions applicatives et la configuration de l’agent. Obtenir un accord explicite pour la publication et pour l’activation. |

### Retour arrière

**Banc local.** Depuis le dépôt, exécuter la commande suivante sur le banc de simulation où la recette vient de tourner. Elle désactive le seul agent fictif SIM-A et conserve les conversations. Le test confirme le refus serveur et l’existence du module M3.

```bash
npx --no-install supabase db query --file supabase/rollback/rise-local.sql
node scripts/test-rise-local.mjs --rollback
npx --no-install supabase stop
```

Relancer Vite sans clé anon locale pour revenir au tuteur hors ligne.

**Après une future publication autorisée.** En cas de fuite, de refus d’accès reproductible, de contexte erroné, ou d’échec durable de la connexion, suspendre l’accès à l’agent et au cours côté serveur afin que les liens déjà ouverts cessent d’autoriser de nouveaux échanges. Retirer les boutons Rise concernés ou restaurer leurs destinations précédentes dans la version de cours sauvegardée. Si le LMS utilise un export, rétablir la version approuvée selon sa procédure de versionnement, après vérification de l’impact sur les inscriptions et la progression. Restaurer une version applicative compatible avec le schéma en place. Préserver les données et journaux requis par la politique de conservation. Vérifier le refus via un ancien lien direct, l’accès au cours d’origine et la fermeture de session. Ne rétablir l’accès qu’après correction, nouvelle recette et autorisation.
