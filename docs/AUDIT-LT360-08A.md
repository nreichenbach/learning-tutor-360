# Audit des ressources · LT360-08A

Audit local du 5 décembre 2026. Périmètre `~/Documents/LearningTutor360`. Les contrôles ont porté sur les archives, manifestes, classeur, scripts, journaux et rapports locaux. Les scripts de provisioning, synchronisation, indexation et activation ont été examinés comme des fichiers. Le dépôt était initialisé sur `main`, sans commit, avec un `.gitignore` existant.

## Inventaire LT360

| Ressource présente et consultée | Contrôle et incidence |
|---|---|
| `01_Cadrage/LT360-01_Cahier_des_charges.docx` | V1. Rôles, critères F01–F06, périmètre non certificatif, dépendances Rise et validation institutionnelle. Huit modules et deux ateliers totalisent 18 h. |
| `01_Cadrage/LT360-02_Referentiel_pedagogique.xlsx` | Six onglets lus via les données OOXML. Parcours : 10 lignes et 1080 min. Compétences N1 : 26 repères présents dans les fiches COMP V0.4. H3b est local, sans ID dans la carte originale. Douze repères de stratégie et dix cas de recette initiaux. |
| `02_Intelligence_pedagogique/LT360-03_Base_connaissances_RAG.zip` | V0.2. ZIP intègre, 216 entrées participant et 411 réservées. Les 93 empreintes des originaux déclarées par V0.4 correspondent aux fichiers participants V0.2 et se retrouvent dans le seed LT360-06. |
| `02_Intelligence_pedagogique/LT360-04_Instructions_systeme.md` | V0.2. Vouvoiement, andragogie, sources, preuves candidates et orientation. Sa section de sélection documentaire est ajustée par l’addendum prioritaire. |
| `02_Intelligence_pedagogique/LT360-05_Strategies_pedagogiques.json` | V0.2, statut proposition. Les douze IDs SP01–SP12 concordent avec le classeur. Les six associations de modes sont intégrées dans le démonstrateur. |
| `03_Infrastructure/LT360-06_Infrastructure_Supabase.zip` | ZIP intègre, huit entrées. Lecture du README, de la recette, de la structure de schéma, des politiques et des références du seed. Dix objectifs de module et 48 activités recensés dans le kit. 18 définitions de tables. Audit statique uniquement. |
| `03_Infrastructure/LT360-07_Prompt_maitre_Codex.md` | V0.1 historique. La V0.2 de CONF-05.9b régit l’implémentation. |

## Inventaire CONF-05 et CONF-05.9b

- `CONF-05/Corpus_RAG_V04.zip` — archive intègre. Les 93 empreintes correspondent au manifeste. Couverture : 10 étapes, 26 compétences, 48 objectifs d’activité répartis à raison de six par module M1–M8, sept fiches conceptuelles et deux fiches de conseils. Les ateliers P1 et P2 relèvent d’une observation humaine.
- `CONF-05/approved_ids_V04.txt` — 93 IDs. L’ensemble coïncide avec le manifeste et le journal terminé. `lt360_v04_index_result.sql` contient les 93 IDs d’indexation issus du journal. Il s’agit d’indices locaux, sans interrogation de la base distante.
- `CONF-05/lt360_v04_upload_state.jsonl` — un événement de démarrage seul. `lt360_v04_reprise_01.jsonl` — 282 événements, 93 résultats `completed`, événement final de compte 93. Le journal de reprise est la trace complète.
- `CONF-05/CONF05_09_Resultats_RAG.json` — empreinte SHA-256 conforme à OPT-01. Dix requêtes, 50 résultats sur 29 fichiers distincts. Les 50 associations fichier/ID concordent avec le journal de reprise. Le rapport OPT-01 indique Hit@5 9/10 et Hit@1 6/10 pour la récupération. Ces métriques ne mesurent pas les réponses, les citations produites ou les droits d’accès.
- `CONF-05/Rapport_audit_V04.md` — état historique de revue éditoriale. Son statut de validation sur le point d’être engagée précède la liste d’approbation et les traces d’indexation disponibles.
- `RAG-OPT-01_Rapport_recette.md`, `RAG-OPT-02_Architecture_hybride.md` — récupération et séparation entre accès structuré et conceptuel examinés.
- `RAG-OPT-03_Fiches_conceptuelles_candidates.zip` — sept fiches non approuvées, sept empreintes candidates et sept empreintes des versions remplacées vérifiées. Aucun candidat n’est présent dans le moteur de simulation.
- `RAG-OPT-04_Routeur.json`, `RAG-OPT-05_Outils_metiers.json` — règles, priorités de sécurité, cinq schémas d’entrée et de sortie, garde-fous et bornes de récupération examinés.
- `RAG-OPT-06_Protocole_recette.md` — 24 scénarios et quatre phases. Exécution simulée et limites détaillées dans le rapport des tests.
- `RAG-OPT-07_LT360-07_Prompt_maitre_Codex_V02.md` — lu intégralement, y compris l’addendum normatif.

## Ressource manquante et écarts à arbitrer plus tard

| Constat | Traitement pour LT360-08A |
|---|---|
| Le classeur de validation XLSX V0.4 à 93 lignes mentionné par `Rapport_audit_V04.md` est absent de `CONF-05`, du reste de l’arborescence inspectée et de l’archive V0.4. Son nom exact n’est pas précisé dans le rapport. | Consultation de `approved_ids_V04.txt` et recoupement avec le manifeste, les journaux et le résultat SQL. Le classeur absent n’a pas été consulté. |
| La table `activities` ne possède pas de colonne `objective`. Les objectifs stockés dans `learning_objectives` portent sur les étapes. | Objectifs ACT inventés pour la simulation. Catalogue privé approuvé à préparer pour le backend. |
| La V0.1 demande File Search systématiquement. L’addendum V0.2 donne la priorité aux données structurées et à une recherche conceptuelle explicite et contrôlée. | Routage sur interfaces et adaptateurs fictifs. Inventaires complets à partir de lignes, références issues des résultats effectivement utilisés. |
| La documentation historique du kit décrit un projet neuf et zéro source approuvée. Les traces locales ultérieures décrivent 93 indexations dans le contexte du pilote. | Le kit sert à la conception. Le schéma, le seed et les scripts d’activation n’ont pas été exécutés. |
| FO-004 (70/80 %), procédures institutionnelles et concordance Rise restent à confirmer. La fiche SUP-018 ne couvre pas intégralement les six principes attribués à Knowles. | Limite explicite dans la démonstration. Aucun seuil de réussite, délai ou procédure n’est déduit. |
| Les volumes et l’ordre structurants du référentiel sont vérifiables. Les libellés, exemples, objectifs, preuves et fiches institutionnels relèvent des sources réelles. | Le démonstrateur reprend les dimensions et IDs de contexte nécessaires au test, avec titres et contenus inventés. La recette d’exactitude des libellés et objectifs institutionnels est reportée au lot autorisé. |

Les métadonnées et journaux locaux étayent l’inventaire. L’état actuel de l’infrastructure, les inscriptions et les autorisations effectives n’ont pas fait l’objet d’une vérification distante.
