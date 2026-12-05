# Learning Tutor 360 — dossier de validation finale

**Lots LT360-08A à LT360-08E** · **5 décembre 2026**
**Décision proposée** · Clore la recette locale sur données fictives. Reporter la mise en service jusqu’à la levée des conditions ci-dessous et à l’accord explicite des responsables.

Le périmètre validé couvre le démonstrateur hors ligne, un banc Supabase local, une Edge Function avec réponses déterministes et un lien simulant l’ouverture depuis Rise 360. La recette de la cible hébergée, la génération réelle, le cours Rise publié et le LMS restent à valider. Ce dossier a été préparé en local, sans déploiement, connexion aux projets distants ni modification des sources institutionnelles.

## 1. Synthèse par lot

| Lot | Preuves locales disponibles | Portée et écarts |
|---|---|---|
| **08A · Démonstrateur** | 27 tests Vitest au lot. Lint, TypeScript strict et compilation réussis. Essais dans le navigateur intégré sur les six modes, les citations fictives, le clavier, la progression et les trois profils. | Les deux scénarios Playwright ont été bloqués au démarrage de Chromium par le bac à sable macOS. Les vérifications manuelles couvrent les parcours observés. La conformité d’accessibilité complète reste à évaluer. |
| **08B · Supabase local** | Deux migrations PostgreSQL 17 rejouées après reset. 51 assertions pgTAP et deux scénarios HTTP Auth/REST réussis. Isolation par cours et par personne, révocation, écritures client refusées, schéma privé inaccessible. Retour arrière documentaire puis reconstruction testés. | Docker Desktop a écouté sur toutes les interfaces malgré l’option de bouclage. Banc réservé aux données fictives et arrêté après les essais. La baseline du kit sert aux bases locales neuves. |
| **08C · Invitation et tutor-chat** | Trois migrations cumulées, 65 assertions pgTAP et cinq scénarios HTTP cumulés. Invitation Mailpit à usage unique, définition du mot de passe et connexion. Six appels simultanés pour un identifiant de requête ont produit une seule paire de messages. Rejeu identique, conflit sur charge modifiée, expiration et révocation testés. | Le générateur est simulé. Kong local remplace l’en-tête CORS par `*` et intercepte les prérequêtes. La fonction directement testée applique sa liste d’origines et refuse les POST d’origine étrangère. Le comportement de la passerelle cible reste à valider. |
| **08D · Recette documentaire** | 14 tests documentaires et deux contrôles en lecture seule des traces V0.4. Inventaire fictif complet. Vérification du cours, du fichier, de l’approbation, de l’empreinte et de l’appartenance au contexte pour les citations. | Classement lexical fictif. Les gains observés ne sont pas des mesures du Vector Store V0.4. La pertinence, la couverture sur le corpus réel et la génération restent à valider. |
| **08E · Lancement Rise** | 10 tests de contexte Rise, un nouveau scénario HTTP et essai navigateur à 320 et 360 px simulés. Nouvel onglet depuis le clavier, connexion, conservation de SIM-A/M3, envoi et déconnexion. Message enregistré sous SIM-A/M3. Cours non autorisé, module absent et lien ambigu traités sans formulaire d’envoi. | Le bouton venait d’une page locale. Un cours Rise publié, le LMS cible, les appareils physiques et les parcours d’accessibilité complets restent à tester. Le retour arrière local a refusé l’envoi en 403 et conservé le message enregistré. |

**Relecture et contrôle de clôture.** Lint, vérification TypeScript, compilation Vite, **51 tests applicatifs** et **2 contrôles de traces** ont été rejoués pour ce dossier. Les derniers rapports SQL et HTTP attestent **65 assertions pgTAP** et **6 scénarios HTTP** cumulés, complétés par le contrôle de retour arrière. Les suites SQL, Auth et navigateur n’ont pas été relancées pour cette consolidation. Les totaux des lots intermédiaires se recouvrent. Pour ce contrôle, Vitest a été exécuté sans cache et Vite a compilé dans un dossier temporaire afin de conserver le dépôt applicatif en lecture seule.

**Traçabilité de version.** Le commit local `a023956` identifie le socle 08A. Le tag local annoté `lt360-08a-08e` identifie la référence consolidée des lots 08A–08E, avec le verrou de dépendances, les migrations, les fixtures et les preuves de recette.

## 2. Résultats documentaires et écarts de preuve

| Indicateur des sept requêtes fictives | Top 5 | Top 10 |
|---|---:|---:|
| Fiche attendue dans les résultats bruts | 5/7 | 7/7 |
| Fiche attendue après contrôle et limite de six passages | 5/7 | 6/7 |
| Citations dont la provenance est vérifiée | 15/15 | 17/17 |
| Citations de la fiche attendue parmi les références extraites | 5/15 | 6/17 |

La couverture structurée fictive atteint **10 étapes sur 10, 1 080 minutes, 26 compétences sur 26 et 48 objectifs d’activité sur 48**, dont les six de M3. Le top 10 ajoute une fiche exploitable sur le rappel actif. La fiche de Knowles arrive au huitième rang et reste hors contexte après la limite de six. Même lorsqu’elle est retrouvée dans la simulation, sa couverture des six principes reste incomplète. GEN-04 reste ouvert.

Les traces locales rapprochent **93 références approuvées** avec le journal d’indexation et **50 résultats historiques sur 50**, répartis sur dix requêtes et 29 fichiers. Les résultats historiques établissent une correspondance documentaire, sans vérifier les réponses générées. Le classeur de validation XLSX V0.4 à 93 lignes est introuvable dans les ressources inspectées. Quatre traces détaillées supplémentaires n’ont pas été identifiées parmi les quatorze cas RAG mentionnés par la directive. Obtenir ces pièces ou faire acter formellement les preuves de remplacement et le périmètre exact de recette. Les sept candidats V0.5 restent exclus en l’absence de validation et d’autorisation distinctes.

Les procédures institutionnelles, la concordance avec le cours Rise publié et l’interprétation de FO-004 restent à confirmer. Les démonstrations n’en déduisent ni seuil automatique, ni score officiel, ni certification.

## 3. Conditions avant ouverture du pilote

Les rôles ci-dessous sont proposés. Chaque condition attend une preuve datée et un visa de la personne responsable.

| Responsable proposé | Condition à lever | Preuve attendue pour autoriser la suite |
|---|---|---|
| Responsable technique | **Cible et version.** Désigner les projets, le domaine HTTPS et la version applicative. Remplacer les URLs et restrictions propres au banc local. Réconcilier l’historique des migrations avec la cible existante. | Version figée, revue du différentiel et plan de migration et de retour arrière validés. Exclure du projet existant la baseline, les réinitialisations et les seeds de simulation. |
| Responsable technique et sécurité | **Accès et exposition.** Paramétrer les invitations et les redirections exactes. Vérifier l’origine à la passerelle et à la fonction, les prérequêtes, RLS, les droits des RPC, la révocation, les jetons invalides ou expirés, les quotas et le cloisonnement des secrets. | Recette sur une cible de validation autorisée, avec cas positifs et négatifs. Aucun accès inter-compte ni inter-cours et aucun échec critique. Journaux sans secrets ni contenu sensible. |
| Équipe pédagogique et responsable documentaire | **Corpus V0.4 et objectifs.** Réconcilier les 93 associations approuvées, récupérer les preuves manquantes ou faire accepter un périmètre prouvé. Alimenter le catalogue ACT privé avec 48 objectifs validés. Fixer le traitement de FO-004, des procédures et du cas Knowles. | Registre, empreintes, droits de consultation et de transfert validés. Les sources réservées et les candidats V0.5 restent hors index participant. |
| Équipe pédagogique et responsable technique | **Recherche et génération.** Autoriser séparément les appels fournisseurs. Exécuter le top 5 et le top 10 sur V0.4, puis la génération sur questions fictives dans un banc contrôlé. | Traçabilité des 10 cas LT360-02, des cas RAG initiaux et des 24 cas OPT-06. Inventaires structurés exhaustifs, 100 % des citations vérifiables, pertinence et qualité revues avec critères approuvés. Tester le timeout fournisseur, les instructions dans un passage autorisé et la reprise sans double écriture. |
| Responsable Rise/LMS et accessibilité | **Lien et parcours publié.** Valider les destinations par leçon, connexion et retour au cours dans un brouillon autorisé. Tester iOS/Android physiques, clavier, lecteur d’écran et navigateurs cibles. Finaliser l’automatisation Playwright dans un environnement compatible. | Recette du cours publié et du LMS cible avant accès aux apprenants, sur une publication de validation autorisée. Aucun transfert automatique de suivi SCORM/LMS. |
| Responsable institutionnel, protection des données et exploitation | **Données et exploitation.** Approuver le cadre de traitement, l’information ou le consentement applicable, la rétention, les accès au support et les règles de suppression. Fixer limites de coûts, règles d’alerte et procédure d’incident. | Décisions écrites, responsables nommés et procédure de suspension vérifiée. |
| Responsable de mise en service | **Autorisation finale.** Recueillir les visas technique, pédagogique, documentaire et institutionnel. | Accords explicites pour les lectures distantes, les appels fournisseurs, la publication et l’activation, selon leur périmètre. Maintenir le cours et l’agent désactivés jusque-là. |

## 4. Suspension et retour arrière

1. **Suspendre l’accès en premier.** Si un incident impose un retrait après une future mise en service autorisée, désactiver l’agent et le cours côté serveur. Vérifier qu’un ancien lien direct cesse d’autoriser de nouveaux échanges.
2. **Rétablir le parcours d’origine.** Retirer ou restaurer les destinations des boutons Rise à partir de la version archivée. Vérifier que le cours reste accessible et que le rétablissement ne compromet pas les inscriptions ni la progression LMS.
3. **Rétablir une version compatible.** Restaurer la dernière version applicative approuvée ou la paire registre/index précédente si le changement concernait le corpus. Conserver les données et les traces requises. Les scripts destructifs de réinitialisation et de rollback du banc restent réservés à ce banc.
4. **Requalifier avant réouverture.** Vérifier accès, révocation, citations, lien et connexion. Enregistrer les résultats et obtenir une nouvelle autorisation.

Le test 08E vérifie localement la première étape et la conservation des messages. La restauration d’un cours Rise publié et le basculement d’un index hébergé restent à exercer sur une cible approuvée.

## 5. Pièces de preuve et visa

Les pièces originales se trouvent dans `~/Documents/LearningTutor360/04_Application/docs/`.

| Lot | Pièces à consulter |
|---|---|
| 08A | `AUDIT-LT360-08A.md`, `TESTS-LT360-08A.md` |
| 08B | `SUPABASE-LT360-08B.md` |
| 08C | `TUTOR-CHAT-LT360-08C.md` |
| 08D | `RECETTE-V04-LT360-08D.md`, `RESULTATS-LT360-08D.json` |
| 08E | `RISE-LT360-08E.md` |
| Transversal | `PLAN-LOTS-SUIVANTS.md`, `../README.md` depuis `docs/` |

- **Clôture de recette locale** — responsable, décision et date à renseigner.
- **Écarts et preuves compensatoires acceptés** — responsable, références des décisions et date à renseigner.
- **Mise en service** — en attente des conditions et visas ci-dessus.
