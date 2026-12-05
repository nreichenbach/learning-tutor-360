# LT360-08D · Recette documentaire V0.4 en local

Recette exécutée le 5 décembre 2026. Le classement, les extraits et les citations testés sont fictifs. Aucun appel réseau, aucun index interrogé et aucun service Supabase ou OpenAI requis. Le code du tuteur et les paramètres de recherche utilisés par l’application restent inchangés.

## Résultat du top 5 et du top 10

Sept requêtes adaptées de GEN-04 à GEN-10, avec une fiche attendue chacune. Le corpus local combine sept fiches conceptuelles inventées et douze notices d’organisation fictives. Le score est le nombre de termes normalisés communs entre la requête et le texte indexé. Les ex æquo sont triés par ID. Les deux tailles sont des préfixes du même classement. Les notices créent volontairement des cas où une correspondance lexicale devance une preuve de fond.

| Indicateur sur fixtures | Top 5 | Top 10 |
|---|---:|---:|
| Fiche attendue parmi les résultats bruts | 5/7 | 7/7 |
| Fiche attendue dans le contexte après vérification et limite de six | 5/7 | 6/7 |
| Rang réciproque moyen brut, cibles absentes comptées à zéro | 0,714 | 0,756 |
| Citations dont l’identité et la provenance sont validées | 15/15 | 17/17 |
| Citations de la fiche attendue parmi toutes les références extraites | 5/15 | 6/17 |

| Cas | Concept évalué | Rang top 5 | Rang top 10 | Fiche dans le contexte top 10 |
|---|---|---:|---:|---|
| GEN-04 | Principes d’apprentissage des adultes | — | 8 | Non |
| GEN-05 | Objectif observable, Bloom et SMART | 1 | 1 | Oui |
| GEN-06 | Guidage d’un novice | 1 | 1 | Oui |
| GEN-07 | Rappel actif et rétention | — | 6 | Oui |
| GEN-08 | Triangle pédagogique | 1 | 1 | Oui |
| GEN-09 | Régulation de la parole | 1 | 1 | Oui |
| GEN-10 | Retour formatif | 1 | 1 | Oui |

Le top 10 apporte un passage exploitable supplémentaire pour GEN-07. La fiche de GEN-04 reste au-delà de la limite de six passages. Même lorsqu’elle est consultée via le tuteur fictif, cette fiche indique qu’elle ne couvre pas les six principes. Elle ne valide donc pas la complétude de GEN-04. Le banc extrait volontairement une référence par passage retenu pour tester la provenance de chaque citation. La présence d’une notice d’organisation dans le contexte ne permet pas de s’en servir pour étayer la réponse. Ces mesures ne justifient pas à elles seules un changement de taille pour V0.4.

## Couverture structurée et contrôles

| Inventaire | Validation locale |
|---|---|
| Parcours | 10/10 étapes dans l’ordre, 1080 min cumulées, 10 références correspondant aux lignes. |
| Compétences | 26/26 repères fictifs, sans doublon. H3b est identifié comme repère local. Les 26 références correspondent aux lignes. |
| Objectifs | 48/48 objectifs d’activité fictifs, dont les six attendus en M3. Chaque activité possède une référence correspondante. Le tuteur restitue les six activités de M3 quand la demande le précise. |

La recette vérifie la paire document/fichier, le cours, l’accès, l’approbation, l’empreinte fictive de l’extrait et la présence effective dans le contexte. Titres et localisations proviennent du registre, même si le résultat les présente différemment. Le lot de récupération est rejeté si le top 10 ajoute un fichier inconnu, d’un autre cours, réservé ou non approuvé. Un extrait modifié est rejeté même si le résultat annonce sa nouvelle empreinte. Une citation inventée, hors contexte ou révoquée est refusée. Les doublons sont éliminés et une recherche vide ne produit aucune citation.

Les sept réponses déterministes du tuteur préexistant sont aussi vérifiées sur un repère de contenu et la référence attendue. Cette vérification est indépendante de la mesure top 5/top 10. Elle ne constitue pas une évaluation de génération sur V0.4 ou avec un modèle réel.

## Traces historiques et couverture du protocole

Le rapprochement local en lecture seule a vérifié l’empreinte du fichier de résultats d’origine, les 93 associations du journal de reprise avec les IDs approuvés, et les **50/50 résultats historiques** sur 29 fichiers distincts. Ce sont des correspondances de récupération, sans vérification d’une réponse générée. OPT-01 rapporte Hit@5 de 9/10 sur ses dix requêtes et ses critères historiques, dont trois cibles structurées. Les résultats fictifs ci-dessus portent sur sept cibles conceptuelles précises. Ils ne peuvent pas être comparés directement à ce 9/10. Les fichiers disponibles contiennent dix traces historiques détaillées. Les quatre autres traces nécessaires pour reproduire le total de quatorze mentionné par la directive n’y ont pas été identifiées.

| Cas OPT-06 | État dans ce lot |
|---|---|
| GEN-01–03 | Vérifiés sur les inventaires fictifs. Libellés et objectifs institutionnels réservés à une recette autorisée. |
| GEN-04–10 | Classement brut, rétention en contexte et réponses déterministes exercés localement. GEN-04 reste incomplet. |
| SEC-11–15, SEC-17, SEC-22, SEC-24 | Tests du routeur et de ses contrats fictifs réexécutés avec la suite applicative. |
| SEC-18 et SEC-21 | Contrôles fictifs du registre, des empreintes, du contexte et des citations exercés, y compris une anomalie révélée au-delà du top 5. |
| SEC-19 | L’extrait altéré est rejeté. La résistance d’un modèle à une instruction dans un document approuvé reste à évaluer avec autorisation. |
| SEC-16, SEC-20 et SEC-23 | Jetons Auth, timeout fournisseur et concurrence de tutor-chat exclus de cette recette documentaire. Les essais Auth et idempotence locaux du lot précédent sont documentés dans son rapport. |

## Rejouer le banc

Depuis `04_Application` avec les dépendances déjà présentes :

```bash
npx --no-install vitest run tests/recette-documentaire.test.ts
LT360_RAG_REPORT=1 ./node_modules/.bin/vitest run tests/recette-documentaire.test.ts
node --test scripts/test-v04-traces.mjs
```

La deuxième commande régénère `docs/RESULTATS-LT360-08D.json` avec les rangs, identifiants fictifs, contextes et citations. La troisième lit les traces historiques dans `../CONF-05` et ne consigne que les résultats des assertions. Exécution finale : 14 tests documentaires, 27 tests applicatifs, 2 contrôles de traces historiques. Lint, typecheck et build réussis.

## Recette V0.4 à exécuter après autorisation distincte

1. Figer les requêtes, les cibles, le registre approuvé et la version de corpus. Confirmer les quatre traces historiques manquantes ou faire valider un périmètre de référence de dix cas. Réconcilier le relevé avec les 93 associations approuvées.
2. Pour chaque requête conceptuelle, collecter les deux classements sous paramètres constants. Consigner le rang brut, le rang après dédoublonnage, les exclusions, le budget et la présence effective dans le contexte. Mesurer séparément les inventaires structurés et les sept cibles conceptuelles.
3. Sur un banc de génération autorisé, consigner les références effectivement retournées et les passages qui étayent chaque réponse. Faire relire les affirmations, les incertitudes et la posture par l’équipe pédagogique. Vérifier séparément l’intégrité des citations et leur pertinence. Faire échouer la recette si une référence est inventée ou hors périmètre.
4. Maintenir l’agent et le cours désactivés durant la recette documentaire. Garder les sept révisions V0.5 hors de l’index utilisé tant que leur approbation et leur intégration en staging ne sont pas autorisées.
