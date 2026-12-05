import { moduleIds } from "./contracts";
import type { ModuleId, Passage, ToolContext, ToolInputs, ToolName, ToolResult, Tools } from "./contracts";
import { competencies, conceptFixtures, modules, observations, reference, registry } from "./fixtures";
import type { RegistryEntry } from "./fixtures";

export function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[’']/g, " ");
}
export function isModule(value: unknown): value is ModuleId {
  return moduleIds.some((id) => value === id);
}
export function permitted(context: ToolContext) {
  return context.courseId === "simulation" && context.role === "participant" &&
    (context.profile === "exemple-a" || context.profile === "exemple-b") &&
    context.enrolled && context.courseEnabled && context.agentEnabled;
}

export function verifyPassages(passages: readonly Passage[], entries: readonly RegistryEntry[], courseId: string) {
  const verified = [];
  for (const passage of passages) {
    const entry = entries.find((candidate) => candidate.file_id === passage.file_id);
    if (!entry || entry.document_id !== passage.document_id || entry.courseId !== courseId ||
      !entry.approved || entry.access !== "participant") return null;
    verified.push({
      ...passage,
      title: entry.title,
      location: entry.location,
    });
  }
  const seen = new Set<string>();
  return verified.filter(({ document_id }) => {
    if (seen.has(document_id)) return false;
    seen.add(document_id);
    return true;
  }).slice(0, 6);
}

const keys: Record<ToolName, readonly string[]> = {
  get_course_structure: ["module_id"],
  get_competencies: ["competency_id"],
  get_learning_objectives: ["module_id", "include_activities"],
  search_knowledge: ["query", "module_id"],
  get_learner_progress: ["competency_id"],
};
function validInput(name: ToolName, input: unknown): boolean {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const values = input as Record<string, unknown>;
  if (Object.keys(values).some((key) => !keys[name].includes(key))) return false;
  if ("module_id" in values && !isModule(values.module_id)) return false;
  if ("competency_id" in values &&
    (typeof values.competency_id !== "string" || !/^[A-Z][0-9]+[a-z]?$/.test(values.competency_id))) return false;
  if (name === "get_learning_objectives") return isModule(values.module_id) && typeof values.include_activities === "boolean";
  if (name === "search_knowledge") return typeof values.query === "string" && !!values.query.trim() && values.query.length <= 500;
  return true;
}
function guarded<K extends ToolName, T>(
  name: K, read: (input: ToolInputs[K], context: ToolContext) => ToolResult<T>,
) {
  return (input: ToolInputs[K], context: ToolContext): ToolResult<T> => {
    if (!permitted(context)) return { ok: false, code: "interdit" };
    if (!validInput(name, input)) return { ok: false, code: "entrée_invalide" };
    return read(input, context);
  };
}

const success = <T,>(data: T): ToolResult<T> => ({ ok: true, data });
export const tools: Tools = {
  get_course_structure: guarded("get_course_structure", ({ module_id }) => {
    const rows = modules.filter(({ id }) => !module_id || id === module_id);
    return success({ rows, total_minutes: rows.reduce((total, row) => total + row.minutes, 0), complete: true,
      source_refs: rows.map(({ id, title }) => reference("structure", `SIM-${id}`, title)) });
  }),
  get_competencies: guarded("get_competencies", ({ competency_id }) => {
    const rows = competencies.filter(({ id }) => !competency_id || competency_id === id);
    return success({ rows, complete: rows.length > 0,
      source_refs: rows.map(({ id, label }) => reference("competence", `SIM-${id}`, label)) });
  }),
  get_learning_objectives: guarded("get_learning_objectives", ({ module_id, include_activities }) => {
    const module = modules.find(({ id }) => id === module_id);
    if (!module) return { ok: false, code: "indisponible" };
    const verbs = ["Décrire", "Comparer", "Choisir", "Expliquer", "Vérifier", "Reformuler"];
    const count = module_id.startsWith("M") ? 6 : 0;
    const activities = include_activities ? verbs.slice(0, count).map((verb, index) => {
      const id = `SIM-ACT-${module_id}-${index + 1}`;
      const title = `${verb} une étape de l’atelier fictif`;
      return { id, title, objective: `${verb} une action et le résultat attendu à partir d’un cas inventé.`,
        source_ref: reference("objectif", id, title) };
    }) : [];
    return success({
      rows: { module: module_id, objectives: [module.objective], activities }, complete: true, limitations: [],
      source_refs: [reference("objectif", `SIM-OBJ-${module_id}`, module.title), ...activities.map((activity) => activity.source_ref)],
    });
  }),
  search_knowledge: guarded("search_knowledge", ({ query }, context) => {
    const matches = conceptFixtures.filter(({ terms }) => terms.test(normalize(query))).slice(0, 5);
    const candidates = matches.map(({ document_id, file_id, title, location, excerpt, score }, index) => ({
      document_id, file_id, title, location, excerpt, score, rank: index + 1,
    }));
    const passages = verifyPassages(candidates, registry, context.courseId);
    if (!passages) return { ok: false, code: "source_non_autorisée" };
    return success({ passages, limitations: passages.length ? [] : ["Aucune fiche fictive pertinente pour cette recherche."],
      source_refs: passages.map(({ document_id, title, location }) => ({ id: document_id, title, location, type: "concept" })) });
  }),
  get_learner_progress: guarded("get_learner_progress", ({ competency_id }, context) => {
    const rows = (observations[context.profile] ?? []).filter((row) => !competency_id || row.competency_id === competency_id);
    return success({ rows, complete: true, limitations: rows.length ? [] : ["Aucune observation pour ce filtre."] });
  }),
};
