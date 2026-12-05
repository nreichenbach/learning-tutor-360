# Learning Tutor 360 · Version candidate du pilote

**Base** · `lt360-08a-08e-cors` · `a4c650e9de8d3cea65d9ab74baf901a028a05dbf`
**Branche locale** · `candidate/pilote-lt360`
**État** · Candidate préparée. Cible à confirmer avant tout déploiement.

## Ce que contient la candidate

- Le frontend du pilote charge Supabase Auth sur HTTPS avec une clé publiable et un seul cours configuré. Il affiche les inventaires et citations renvoyés par le serveur. Le tuteur de simulation et le parcours Auth local continuent de fonctionner avec leur configuration dédiée.
- `tutor-chat` exige en mode pilote une URL Supabase explicitement confirmée, une liste d’origines HTTPS et un seul cours. Les entrées restent strictes. Le Bearer est vérifié avec Auth avant les RPC privilégiées.
- La migration additive `pilot_release_gates` nécessite cours actif, agent associé actif, inscription participant active, autorisation de traitement individuelle pour la version en vigueur et activation serveur du pilote. La réservation, le quota, la finalisation atomique et le contrôle au rejeu sont conservés. La migration ne crée aucune activation ni inscription réelle.
- Le routeur utilise les tables structurées pour les inventaires, objectifs et observations. La recherche conceptuelle porte sur le Vector Store configuré pour le cours. Chaque résultat est rapproché du registre approuvé par identifiant de fichier. Un résultat hors registre ou ambigu empêche la génération documentaire. Le modèle reçoit les extraits sélectionnés et cite les références fournies. La sortie structurée est contrôlée avant restitution.
- Le serveur charge les instructions et stratégies privées de la base, garde au plus les six derniers messages et borne le temps de traitement. Les courriels et longs numéros détectés sont masqués dans le texte transmis. Ce mécanisme ne garantit pas l’anonymisation. `store: false` est demandé à Responses, sans promesse sur la rétention du fournisseur. Les observations existantes sont consultables et la génération n’écrit aucune nouvelle observation ni décision certificative.

L’empreinte de référence est contrôlée dans le registre. L’API de recherche retourne des extraits et l’identité du fichier, sans preuve de l’empreinte intégrale de l’original. Le rapprochement des 93 fichiers avec le manifeste et leurs empreintes reste une étape de qualification documentaire.

## Configuration à renseigner après confirmation de la cible

| Emplacement | Paramètres attendus |
|---|---|
| Build frontend | `VITE_LT360_MODE=pilot`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_LT360_PILOT_COURSE_ID`. Le build pilote refuse une configuration incomplète, une URL non HTTPS et une clé privée. |
| Environnement serveur | `LT360_MODE=pilot`, `LT360_PILOT_SUPABASE_URL` égal à `SUPABASE_URL`, `LT360_PILOT_COURSE_ID` identique au frontend, `LT360_ALLOWED_ORIGINS` avec les origines HTTPS exactes, `OPENAI_API_KEY` et `OPENAI_MODEL`. L’infrastructure doit fournir les clés Auth et serveur Supabase. |
| Base et contenu privé | Confirmer le cours, l’agent et la version de politique, le registre V0.4 approuvé, les objectifs ACT, les instructions et stratégies. Provisionner les inscriptions et autorisations individuelles selon le processus approuvé. |
| Auth, hébergement et Rise/LMS | Activer seulement les accès sur invitation, désactiver les inscriptions publiques et anonymes, paramétrer le lien d’invitation vers `/invitation?token_hash=…`, vérifier `/tutor` et `/invitation` sur l’hébergeur. Utiliser le lien Rise vers le domaine définitif une fois autorisé. |

Les clés de serveur et fournisseur restent dans le canal de secrets approuvé. Le cours pilote `SIM-01` est la seule exception au préfixe réservé `SIM-`. Il doit correspondre à un cours dont la version en base diffère de `fixture`. Les contrôles SQL de consentement, de périmètre et d’activation restent requis. L’accès au fournisseur dépend de la politique de traitement validée et des plafonds approuvés sur la cible. Les accès temporaires, le rôle Auth et le registre doivent être vérifiés avant d’autoriser les premières requêtes.

## Production du build et vérifications

Depuis le dépôt, `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` et `npm run build` vérifient la simulation. Pour un build candidat de production, renseigner les quatre variables frontend et utiliser `npm run build:pilot`. Les paramètres publics d’un build fictif servent au test de compilation. Le build destiné au pilote sera régénéré avec les paramètres confirmés et son artefact sera identifié avec le commit candidat.

La passerelle réelle doit laisser passer les préflights jusqu’à la fonction ou appliquer la même liste d’origines. Le script CORS de Kong livré dans le dépôt sert au banc Docker local. L’exercice A04 sur la cible reste nécessaire.

## Résultats locaux du 5 décembre 2026

- Lint et TypeScript réussis. Vitest a validé 61 tests, dont un appel Edge complet avec Auth, RPC et fournisseur simulés.
- Les quatre migrations se sont appliquées sur une base Docker neuve. Les 79 assertions pgTAP ont réussi et le contrôle de sécurité Supabase local n’a signalé aucun problème.
- Les neuf scénarios d’intégration locale ont réussi. Ils couvrent les préflights Kong autorisé et refusé, Auth et RLS, invitation, tutor-chat, idempotence, contexte Rise et retour arrière.
- Le build simulation et le build pilote avec paramètres fictifs ont réussi. Le build pilote sans paramètres a échoué comme prévu.

L’idempotence garantit un résultat enregistré par identifiant de requête. Une interruption après l’appel au fournisseur et avant l’enregistrement peut entraîner un nouvel appel après expiration du bail.

## Ordre de mise en service à confirmer

1. Identifier l’instance, le domaine, les services Rise/LMS et OpenAI autorisés, ainsi que la version de retour. Rapprocher les migrations existantes. L’enchaînement local de baseline et de fixtures est prévu pour une base neuve de test.
2. Préparer la migration additive compatible et le build exact, avec accès participant fermés. Contrôler Auth, RLS, idempotence, quotas, CORS et absence de secrets dans le bundle ou les journaux.
3. Vérifier la recherche et les citations sur V0.4, les inventaires structurés réels, la qualité pédagogique et le parcours Rise mobile. Les tests locaux de la candidate utilisent un fournisseur simulé. Aucun corpus, modèle ou service hébergé réel n’a été testé par cette branche.
4. Après confirmation de la cible et validation des résultats, consigner la fenêtre et le responsable habilité. Activer seulement les accès et le périmètre approuvés.

## Retour arrière

Fermer d’abord `lt_private.pilot_courses.enabled` pour le cours concerné. La réévaluation serveur bloque les nouvelles demandes et les rejeux. Si l’incident le nécessite, suspendre aussi le cours ou l’agent selon la procédure approuvée. Restaurer la destination Rise et la version applicative compatible. Les tables additives peuvent rester désactivées pour conserver les traces. Ne supprimer ni observations ni historiques dans le cadre du retour arrière. Vérifier le refus depuis un ancien lien et la disponibilité du cours d’origine avant toute réouverture.

Références de conception · [Auth des Edge Functions](https://supabase.com/docs/guides/functions/auth), [recherche Vector Store](https://developers.openai.com/api/reference/resources/vector_stores/methods/search), [sorties structurées](https://developers.openai.com/api/docs/guides/structured-outputs).
