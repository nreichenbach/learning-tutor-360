# LT360-08B · Banc Supabase local

Le banc `lt360-08b-local` est indépendant du tuteur Vite. Il utilise son propre réseau Docker, ses propres données et les ports 55421 (API) et 55422 (PostgreSQL). Le navigateur du tuteur conserve le mode simulation LT360-08A. Auth, REST et PostgreSQL suffisent pour cette recette. Studio, Storage, Realtime et Edge Functions sont désactivés.

## Démarrage et recette

Depuis `04_Application`, avec Docker Desktop démarré, Node.js et npm :

```bash
npm ci
export SUPABASE_HOME="$PWD/supabase/.local"
export SUPABASE_TELEMETRY_DISABLED=1
docker network inspect supabase_network_lt360-08b-local >/dev/null 2>&1 ||
  docker network create --opt com.docker.network.bridge.host_binding_ipv4=127.0.0.1 supabase_network_lt360-08b-local
npx --no-install supabase start -x studio,mailpit,realtime,storage-api,imgproxy,edge-runtime,logflare,vector,postgres-meta,supavisor >/dev/null
npx --no-install supabase test db
node --test scripts/test-supabase-http.mjs
npx --no-install supabase db advisors --type security --fail-on error
npx --no-install supabase stop
```

Le téléchargement initial vient du registre npm et des registres d’images Supabase. Les commandes ci-dessus ciblent uniquement le banc local. Aucun jeton de compte Supabase ni projet lié n’est nécessaire. Si le CLI ne trouve pas le moteur Docker Desktop sur Mac, indiquer son socket local avec `export DOCKER_HOST="unix://$HOME/.docker/run/docker.sock"`.

Le réseau est créé avec une préférence de liaison IPv4 en bouclage. Sur le Docker Desktop utilisé pour la recette, les ports hôte étaient néanmoins à l’écoute sur toutes les interfaces. Vérifier la sortie de `docker ps --filter name=lt360-08b-local` et réserver l’exécution à une machine et à un réseau de confiance. La pile a été arrêtée après les tests.

La connexion par courriel est disponible pour les quatre comptes préchargés du domaine fictif `example.invalid`. Les inscriptions publiques et les connexions anonymes sont désactivées. Les comptes couvrent deux participants inscrits, une personne sans inscription et un formateur. Les JWT des tests HTTP sont obtenus auprès d’Auth local et restent dans le processus de test. Les agents pédagogiques de test restent désactivés.

## Migrations et séparation des droits

| Fichier | Rôle |
|---|---|
| `supabase/migrations/20261205130009_baseline_locale_lt360.sql` | Baseline structurelle LT360-06 pour une base neuve. Elle crée les 18 tables, les politiques RLS et le quota. Elle ne contient pas le seed privé du kit. |
| `supabase/migrations/20261205130011_garde_fous_documentaires.sql` | Catalogue ACT privé et résolution des citations accessibles au seul rôle serveur. Réservation durable par utilisateur et identifiant de requête, avec empreinte de la charge utile. |
| `supabase/fixtures/demo.sql` | Identités, inscriptions, activité, conversations, preuves et documents entièrement inventés. Chargé par le reset local. |
| `supabase/tests/*.sql` et `scripts/test-supabase-http.mjs` | Tests pgTAP et tests utilisant l’API Auth et REST locale. |
| `supabase/rollback/documentaire.sql` | Suppression transactionnelle des ajouts de la deuxième migration. Réservée au banc local jetable. |

Le schéma API exposé est `public`. `lt_private` reste inaccessible aux clients et les rôles applicatifs sont déterminés par les inscriptions. Les RPC utilisent `SECURITY INVOKER` et un `search_path` fixé. La résolution d’une citation exige cours actif, document participant approuvé, fichier et empreinte concordants. Lorsque l’objectif d’une activité manque ou échoue à la vérification, le catalogue retourne l’activité avec objectif nul. Le backend authentifié devra faire tous ses contrôles avant d’appeler ces RPC avec le rôle serveur.

### Retour arrière local

Sur cette base fictive uniquement, le script de retour arrière supprime le catalogue, les réservations et leurs deux RPC en gardant la baseline. Il laisse l’historique des migrations intact. Utiliser ensuite `npx --no-install supabase db reset` pour recréer les deux migrations et recharger les fixtures. Pour exécuter le script transactionnel avec `psql` dans le conteneur local :

```bash
docker exec -i supabase_db_lt360-08b-local psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/rollback/documentaire.sql
npx --no-install supabase db reset
```

La baseline sert à reconstruire le banc. Elle ne constitue pas une migration à appliquer sur l’instance du pilote, où le schéma initial existe déjà.

## Rapport d’exécution

- CLI Supabase 3.5.0, Docker Desktop 29.10.1 et PostgreSQL 17. Démarrage, application des deux migrations et rechargement des fixtures exécutés sur Docker local. Les deux versions se retrouvent dans l’historique de la base locale.
- **51 assertions pgTAP réussies.** Contrôles d’ACL et RLS, absence d’accès anonyme, isolation A/B et entre cours, compte sans inscription, formateur, révocation immédiate et absence d’écritures client. Vérification des RPC privées, du registre, des lacunes ACT, du quota et des contraintes de réservation et de rattachement.
- **2 scénarios d’intégration HTTP réussis.** Quatre authentifications réelles auprès d’Auth local, filtrage REST, refus d’écriture de rôle et d’exposition du schéma privé, refus d’accès sans clé et d’inscription publique.
- **Analyseur de sécurité local :** aucune alerte au niveau avertissement ou erreur.
- **Retour arrière et reconstruction :** suppression des deux tables et RPC ajoutées vérifiée, les trois cours fictifs sont conservés. Le reset réapplique les migrations, puis la suite SQL et les scénarios HTTP passent à nouveau.

Le lot prépare la contrainte d’unicité des requêtes. Le traitement transactionnel des messages, la reprise après erreur, la comparaison d’empreintes dans le backend et les tests de concurrence de bout en bout relèvent du lot suivant. Aucune connexion au projet hébergé, aucun appel OpenAI et aucune donnée institutionnelle transférée.
