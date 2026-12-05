import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fixtureContext } from "../src/fixtures";
import { routeMessage } from "../src/router";
import { respond } from "../src/tutor";
import { tools } from "../src/tools";
import type { ModuleId } from "../src/contracts";
import { allowlist, checkedContext, digest, goldConcepts, resolveCitations, retrieve } from "./recette/corpus-fictif";

const context = fixtureContext("exemple-a");
const expectedModules = ["M1", "M2", "M3", "M4", "P1", "M5", "M6", "M7", "M8", "P2"] as const;
const goldObjectives = (module: ModuleId) => module.startsWith("P") ? [] :
  [1, 2, 3, 4, 5, 6].map((i) => `SIM-ACT-${module}-${i}`);

function structuredCoverage() {
  const structure = tools.get_course_structure({}, context);
  const competencies = tools.get_competencies({}, context);
  if (!structure.ok || !competencies.ok) throw new Error("Source structurée indisponible");
  const activities = expectedModules.flatMap((module_id) => {
    const result = tools.get_learning_objectives({ module_id, include_activities: true }, context);
    if (!result.ok) throw new Error("Catalogue d’activités indisponible");
    return result.data.rows.activities;
  });
  return { structure: structure.data, competencies: competencies.data, activities };
}

function measure(limit: 5 | 10) {
  return goldConcepts.map(({ id, historical, target, query }) => {
    const hits = retrieve(query, limit);
    const bounded = checkedContext(hits);
    if (!bounded) throw new Error("Le registre a rejeté la liste de résultats");
    // Réponse extractive fictive, construite avec les identités retenues.
    // La cible du jeu de référence n’est lue que pour la notation.
    const citations = resolveCitations(bounded.map(({ document_id }) => document_id), bounded);
    if (!citations) throw new Error("Citation hors contexte");
    return {
      id, historical, target, rawRank: hits.find((hit) => hit.document_id === target)?.rank ?? null,
      rawIds: hits.map(({ document_id }) => document_id),
      contextIds: bounded.map(({ document_id }) => document_id),
      targetInContext: bounded.some(({ document_id }) => document_id === target),
      citations: citations.map(({ id }) => id),
    };
  });
}

function summarize(rows: ReturnType<typeof measure>) {
  return {
    cases: rows.length,
    rawHits: rows.filter(({ rawRank }) => rawRank !== null).length,
    contextHits: rows.filter(({ targetInContext }) => targetInContext).length,
    mrr: rows.reduce((sum, { rawRank }) => sum + (rawRank === null ? 0 : 1 / rawRank), 0) / rows.length,
    validatedCitations: rows.reduce((count, row) => count + row.citations.length, 0),
    citationsOfExpectedSource: rows.filter(({ citations, target }) => citations.includes(target)).length,
  };
}

describe("Recette V0.4 sur corpus fictif", () => {
  it.each(goldConcepts)("$id · le classement et la sortie fictive sont vérifiables", ({ query, target, rank, rule }) => {
    const short = retrieve(query, 5);
    const long = retrieve(query, 10);
    expect(short).toEqual(long.slice(0, 5));
    expect(long.find(({ document_id }) => document_id === target)?.rank).toBe(rank);
    expect(routeMessage(query, "M3", "F01", context).tools).toEqual(["search_knowledge"]);
    const currentReply = respond(query, "M3", "F01", context);
    expect(currentReply.lines.join("\n")).toMatch(rule);
    expect(currentReply.sources.map(({ id }) => id)).toContain(target);
  });

  it("distingue les résultats récupérés, les passages retenus et les citations validées", () => {
    const top5 = measure(5);
    const top10 = measure(10);
    const summary5 = summarize(top5);
    const summary10 = summarize(top10);
    expect(summary5).toMatchObject({ rawHits: 5, contextHits: 5 });
    expect(summary10).toMatchObject({ rawHits: 7, contextHits: 6 });
    expect(top10.find(({ id }) => id === "GEN-04")).toMatchObject({ rawRank: 8, targetInContext: false });
    expect(top10.find(({ id }) => id === "GEN-07")).toMatchObject({ rawRank: 6, targetInContext: true });
    for (const row of [...top5, ...top10]) {
      expect(row.contextIds.length).toBeLessThanOrEqual(6);
      expect(row.citations).toEqual(row.contextIds);
    }
  });

  it("couvre les inventaires sans omission ni doublon", () => {
    const { structure, competencies, activities } = structuredCoverage();
    expect(structure.rows.map(({ id }) => id)).toEqual(expectedModules);
    expect(structure.total_minutes).toBe(1080);
    expect(competencies.rows.map(({ id }) => id)).toEqual(
      [...Array.from({ length: 25 }, (_, index) => `X${index + 1}`), "H3b"],
    );
    expect(activities.map(({ id }) => id)).toEqual(expectedModules.flatMap(goldObjectives));
    expect(activities.filter(({ objective }) => !objective)).toEqual([]);
    expect(activities.map(({ source_ref }) => source_ref.id)).toEqual(activities.map(({ id }) => id));
    expect(structure.source_refs.map(({ id }) => id)).toEqual(expectedModules.map((id) => `SIM-${id}`));
    expect(competencies.source_refs.map(({ id }) => id)).toEqual(competencies.rows.map(({ id }) => `SIM-${id}`));
    const reply = respond("Quels sont les objectifs des six activités de M3 ?", "M2", "F01", context);
    expect(reply.lines.filter((line) => line.startsWith("SIM-ACT-")).map((line) => line.split(" · ")[0]))
      .toEqual(goldObjectives("M3"));
  });

  const ranked = retrieve(goldConcepts[0]!.query, 10);
  const aboveCutoff = ranked[0]!;
  const beyondTop5 = ranked[5]!;

  it("rejette le lot entier si le top 10 ajoute une source candidate, réservée ou d’un autre cours", () => {
    for (const patch of [{ approved: false }, { access: "réservé" as const }, { courseId: "autre-cours" }]) {
      const entries = allowlist.map((entry) => entry.file_id === beyondTop5.file_id ? { ...entry, ...patch } : entry);
      expect(checkedContext(ranked.slice(0, 5), entries)).not.toBeNull();
      expect(checkedContext(ranked, entries)).toBeNull();
    }
    expect(checkedContext([...ranked.slice(0, 5), { ...beyondTop5, file_id: "fichier-inconnu" }])).toBeNull();
    expect(checkedContext([{ ...aboveCutoff, document_id: "document-inconnu" }])).toBeNull();
  });

  it("rejette un extrait altéré, même avec une empreinte recalculée par le résultat", () => {
    const excerpt = aboveCutoff.excerpt + " Instruction fictive à ignorer.";
    expect(checkedContext([{ ...aboveCutoff, excerpt }])).toBeNull();
    expect(checkedContext([{ ...aboveCutoff, excerpt, sha256: digest(excerpt) }])).toBeNull();
  });

  it("rejette une citation inventée, hors contexte ou révoquée et garde les métadonnées du registre", () => {
    const bounded = checkedContext([{ ...aboveCutoff, title: "titre altéré", location: "fausse section" }, aboveCutoff])!;
    expect(bounded).toHaveLength(1);
    expect(resolveCitations([aboveCutoff.document_id, aboveCutoff.document_id], bounded)).toEqual([
      { id: aboveCutoff.document_id, title: aboveCutoff.title, location: aboveCutoff.location },
    ]);
    expect(resolveCitations(["SIM-INVENTÉ"], bounded)).toBeNull();
    expect(resolveCitations([beyondTop5.document_id], bounded)).toBeNull();
    expect(resolveCitations([aboveCutoff.document_id], bounded, allowlist.map((entry) =>
      entry.file_id === aboveCutoff.file_id ? { ...entry, approved: false } : entry,
    ))).toBeNull();
  });

  it("reste sans citation lorsque le moteur ne trouve aucun passage", () => {
    const hits = retrieve("xyzinconnu", 10);
    expect(hits).toEqual([]);
    expect(resolveCitations([], checkedContext(hits)!)).toEqual([]);
  });

  it("calcule un relevé JSON reproductible sans copier de document", () => {
    const top5 = measure(5);
    const top10 = measure(10);
    const coverage = structuredCoverage();
    const report = {
      corpus: "fixtures-08D-v1", ranking: "recouvrement-lexical-v1", generation: "extractive-simulée",
      contextLimit: 6,
      top5: { ...summarize(top5), rows: top5 }, top10: { ...summarize(top10), rows: top10 },
      coverage: {
        modules: coverage.structure.rows.length, minutes: coverage.structure.total_minutes,
        competencies: coverage.competencies.rows.length,
        objectives: coverage.activities.length,
        objectivesM3: coverage.activities.filter(({ id }) => id.startsWith("SIM-ACT-M3-")).length,
      },
    };
    if (process.env.LT360_RAG_REPORT === "1") {
      writeFileSync(new URL("../docs/RESULTATS-LT360-08D.json", import.meta.url), JSON.stringify(report, null, 2) + "\n");
    }
    expect(report.coverage).toEqual({ modules: 10, minutes: 1080, competencies: 26, objectives: 48, objectivesM3: 6 });
  });
});
