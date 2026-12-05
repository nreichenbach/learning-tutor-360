# LT360-08C · Invitation et tuteur authentifié

Le banc utilise Supabase Auth, PostgREST, PostgreSQL, Edge Runtime et la boîte Mailpit de Docker Desktop. Tous les comptes, messages et cours sont fictifs. Le générateur est déterministe : il est embarqué dans la fonction et n’effectue aucun appel à OpenAI. Le frontend hors ligne reste disponible par défaut.

## Démarrer le banc

Depuis `04_Application`, avec Docker Desktop démarré :

```bash
npm ci
export SUPABASE_HOME="$PWD/supabase/.local"
export SUPABASE_TELEMETRY_DISABLED=1
docker network inspect supabase_network_lt360-08b-local >/dev/null 2>&1 ||
  docker network create --opt com.docker.network.bridge.host_binding_ipv4=127.0.0.1 supabase_network_lt360-08b-local
npx --no-install supabase start -x studio,realtime,storage-api,imgproxy,logflare,vector,postgres-meta,supavisor >/dev/null
npx --no-install supabase db reset
npx --no-install supabase db query --file supabase/fixtures/chat.sql
```

Le reset efface uniquement les données du banc local. La dernière commande active explicitement le seul agent fictif SIM-A pour ce lancement. Le seed par défaut conserve cet agent désactivé. L’API est sur `127.0.0.1:55421` et la boîte locale sur `127.0.0.1:55424`. Sur Docker Desktop dans cet environnement, les ports sont publiés sur toutes les interfaces malgré l’option de bouclage. Exécuter le banc sur un réseau de confiance et l’arrêter après usage.

## Inviter et se connecter

Démarrer le frontend avec la clé **anon locale**, transmise au processus Vite sans l’afficher :

```bash
VITE_LT360_LOCAL_ANON_KEY="$(./node_modules/.bin/supabase status -o json |
  node -e 'const s=JSON.parse(require("node:fs").readFileSync(0,"utf8")); if(s.API_URL!=="http://127.0.0.1:55421"||!s.ANON_KEY) process.exit(1); process.stdout.write(s.ANON_KEY)')" npm run dev
```

Dans un second terminal avec le même `SUPABASE_HOME`, envoyer une invitation fictive :

```bash
node scripts/invite-local.mjs exemple@example.invalid
```

Ouvrir [la boîte Mailpit locale](http://127.0.0.1:55424), suivre le lien, accepter l’invitation et définir un mot de passe. Le tuteur affiche les cours autorisés du participant. L’inscription et le rôle sont attribués par le script administratif sur SIM-A. L’ouverture de compte publique et la connexion anonyme sont désactivées. Si la création Auth réussit mais que l’inscription SQL échoue, l’utilisateur demeure sans accès au cours. Le rôle serveur peut terminer l’inscription via la RPC `lt_enroll_invited` après vérification du compte.

## Contrat et idempotence

- `POST /functions/v1/tutor-chat` accepte `request_id`, `course_id`, `module_id`, `mode`, `message` et, en reprise, `conversation_id`. Le corps est limité à 8 Kio et le message à 500 caractères. Les champs d’identité, rôle et index transmis par le client sont rejetés. La fonction valide le Bearer avec Auth local avant toute RPC privilégiée.
- PostgreSQL vérifie inscription active et rôle participant, cours fictif actif, agent fictif activé, module et appartenance de la conversation. Ces contrôles sont refaits avant la finalisation. Un modèle ou un paramètre client ne confère aucun accès.
- La réservation durable est unique par utilisateur et `request_id`. Un rejeu identique après succès restitue la réponse persistée. Une charge utile divergente renvoie 409. Une réservation en cours renvoie 409 et `Retry-After: 1`. Une réservation expirée peut être reprise. Les rejeux réussis ou encore en cours ne reprennent pas de quota.
- La paire de messages et le résultat idempotent sont écrits dans la même transaction. Une erreur de génération ou d’écriture libère la réservation, avec expiration de secours à 30 secondes. Aucun score, aucune observation de maîtrise et aucune citation fabriquée ne sont enregistrés.
- La fonction accepte l’origine `http://127.0.0.1:5173` et rejette un POST d’origine étrangère. Testée directement, elle rend 204 et l’origine exacte au préflight autorisé, puis 403 à un préflight étranger. Le Kong livré avec le CLI intercepte les préflights et remplace l’en-tête CORS par `*`. Le contrôle d’origine sur le POST reste actif dans la fonction. Ce comportement de la passerelle locale devra être revérifié avant tout autre hébergement.

## Politique CORS de la passerelle locale

Kong 2.8.1, fourni par le CLI du banc, répond par défaut aux prérequêtes de `/functions/v1/` avec une origine générique. La correction locale retire le plugin CORS du seul service `functions-v1`, qui dessert `tutor-chat` dans ce projet. La fonction traite alors les prérequêtes et les POST. Les routes Auth et REST et la transformation d’en-têtes restent en place.

Après démarrage ou redémarrage du conteneur Kong, depuis la racine du dépôt :

```bash
node scripts/configure-kong-cors-local.mjs lt360-08b-local apply
node --test scripts/test-kong-cors-local.mjs
```

Pour le banc de recette isolé, remplacer le nom de projet par `lt360-preprod-local`. Le script utilise le socket Unix Docker et l’Admin API à l’intérieur du seul conteneur Kong local. Il redémarre brièvement Kong pour repartir du fichier généré, puis charge et vérifie la configuration active. Le fichier généré reste intact. Réappliquer le réglage lorsque Kong repart de sa configuration d’origine, notamment après un reset.

Les tests attendent `204` avec l’origine exacte, `POST`, les quatre en-têtes de requête autorisés et `Vary: Origin`. Une origine étrangère doit recevoir `403` sans `Access-Control-Allow-Origin`.

Le retour arrière du réglage local utilise `node scripts/configure-kong-cors-local.mjs lt360-08b-local restore`. Il recharge la configuration d’origine de Kong et rétablit aussi son comportement générique. Après vérification, réappliquer la correction avant une recette CORS supplémentaire. Le contrôle sur la passerelle de préproduction reste à exécuter après autorisation.

## Recette réellement exécutée

Après un reset local, exécuter les tests avant de produire des conversations manuelles. Les assertions du lot 08B comparent certaines lignes aux valeurs exactes de la fixture initiale.

```bash
npx --no-install supabase db reset
npx --no-install supabase test db
node --test scripts/test-supabase-http.mjs
npx --no-install supabase db query --file supabase/fixtures/chat.sql
node --test scripts/test-tutor-chat.mjs
npx --no-install supabase db advisors --type security --fail-on error
npx --no-install supabase stop
```

| Vérification | Résultat |
|---|---|
| Reset Supabase | Les trois migrations et le seed fictif sont réappliqués. |
| pgTAP | 65 assertions réussies, dont 14 pour le nouveau lot. Refus des RPC depuis un rôle client, reprise, expiration de réservation, erreur d’écriture atomique et révocation entre réservation et finalisation. |
| Intégration HTTP | 5 scénarios réussis. Invitation livrée par Mailpit, acceptation à usage unique, choix du mot de passe, refus d’accès et 6 appels concurrents sur le même identifiant. Une seule paire de messages, réponse identique au rejeu et conflit sur charge modifiée. |
| Navigateur intégré | Connexion du participant fictif, lecture du cours inscrit, envoi, réponse simulée et déconnexion vérifiés. Le lien d’invitation et le mot de passe ont été exercés dans la recette HTTP. |
| Application | Lint, TypeScript strict, 27 tests unitaires et build Vite réussis. |
| Analyseur Supabase local | Aucun avertissement ni erreur signalés. |

La pile a été arrêtée après la recette. Ce lot ne prépare aucun déploiement et ne charge aucun corpus institutionnel. Les réponses utilisent les six modes, sans recherche documentaire de production ni fournisseur distant.

Références : [Auth des Edge Functions](https://supabase.com/docs/guides/functions/auth), [invitations Auth](https://supabase.com/docs/reference/javascript/auth-admin-inviteuserbyemail), [contrat Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create).
