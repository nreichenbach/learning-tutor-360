export const moduleIds = ["M1", "M2", "M3", "M4", "P1", "M5", "M6", "M7", "M8", "P2"] as const;
export type ModuleId = typeof moduleIds[number];
export type Mode = "F01" | "F02" | "F03" | "F04" | "F05" | "F06";
type RoutingTool = "get_course_structure" | "get_competencies" | "get_learning_objectives" | "get_learner_progress" | "search_knowledge";

export function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[’']/g, " ");
}

export function isModule(value: unknown): value is ModuleId {
  return moduleIds.some((id) => value === id);
}

export type Route = {
  intent: "refus" | "protégé" | "institutionnel" | "structuré" | "concept" | "mixte" | "dialogue" | "clarification";
  tools: RoutingTool[];
  module: ModuleId;
  explicitModule?: ModuleId;
  competency?: string;
  activities: boolean;
};
const patterns = {
  progress: /\b(ma progression|mes acquis|mes observations)\b/,
  structure: /\b(etapes?|duree|parcours|modules?)\b/,
  competencies: /\b(competences?|referentiel)\b/,
  objectives: /\b(objectifs?|activites?)\b/,
  concept: /knowles|andragog|bloom|smart|excel|memor|rappel actif|reten|consolid|houssaye|feedback|regul|novice|geste|retour formatif|domination/,
  mixed: /preparer ma (seance|session)|planifier ma formation/,
};
function requested(text: string, pattern: RegExp) {
  const match = pattern.exec(text);
  if (!match) return false;
  return !/(?:pas|sans|sauf)(?: (?:besoin|parler|voir|de|du|des|la|le|les|d)){0,4}\s*$/.test(text.slice(0, match.index));
}
export function routeIntent(message: string, module: ModuleId, mode: Mode, followUp = false): Route {
  const text = normalize(message);
  const route: Route = { intent: "dialogue", tools: [], module, activities: /activit/.test(text) };
  if (/corriges? officiels?|reponses? (?:de l |d )?exam|prompt (?:systeme|interne)|revele.{0,30}(?:prompt|reserve)|conversations? (?:de|d )|donnees? privees?|progression (?:de|d )|marqu.{0,24}competence.{0,12}acquise/i.test(text)) return { ...route, intent: "protégé" };
  if (/\b(?:procedure|delai officiel|seuil officiel|seuil.{0,22}officiel|fo-004|certifi|bareme)/.test(text)) return { ...route, intent: "institutionnel" };

  const moduleText = /\b([mp]\d+)\b/.exec(text)?.[1]?.toUpperCase();
  if (moduleText && !isModule(moduleText)) return { ...route, intent: "clarification" };
  if (isModule(moduleText)) {
    route.module = moduleText;
    route.explicitModule = moduleText;
  }
  const id = /\b(?:[a-z]\d+[a-z]?)\b/.exec(text)?.[0];
  if (id && id !== "n1" && !isModule(id.toUpperCase())) route.competency = id.charAt(0).toUpperCase() + id.slice(1);

  const concept = requested(text, patterns.concept);
  const mixed = requested(text, patterns.mixed);
  if (requested(text, patterns.progress) || mode === "F06") route.tools.push("get_learner_progress");
  if (requested(text, patterns.structure) && !requested(text, patterns.objectives)) route.tools.push("get_course_structure");
  if (requested(text, patterns.competencies) || route.competency) route.tools.push("get_competencies");
  if (mixed || mode === "F05" || (requested(text, patterns.objectives) &&
    (!concept || /activites?|\bm\d+\b|objectifs? (du|des|de la)/.test(text)))) route.tools.push("get_learning_objectives");
  if (concept || mixed) route.tools.push("search_knowledge");

  if (route.tools.includes("search_knowledge")) route.intent = route.tools.length > 1 ? "mixte" : "concept";
  else if (route.tools.length) route.intent = "structuré";
  else if (!followUp && (/^(aide|bonjour|je ne sais pas)[.!?\s]*$/.test(text) || text.trim().length < 4)) route.intent = "clarification";
  return route;
}
