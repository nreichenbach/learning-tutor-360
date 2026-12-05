import { moduleIds } from "./contracts";
import type { Passage, Source, ToolContext, ToolOutputs } from "./contracts";

export const profiles = {
  "exemple-a": { role: "participant", enrolled: true },
  "formateur": { role: "formateur", enrolled: true },
  "administrateur": { role: "administrateur", enrolled: true },
} as const;

export function fixtureContext(profile: keyof typeof profiles): ToolContext {
  return { profile, ...profiles[profile], courseEnabled: true, agentEnabled: true, courseId: "simulation" };
}

const titles = ["Cerner le besoin", "Définir un résultat", "Construire un atelier", "Accueillir le groupe",
  "Tester l’ouverture", "Faire participer", "Concevoir un support", "Clore l’atelier",
  "Ajuster sa pratique", "Animer un essai"];
const durations = [60, 90, 90, 120, 180, 120, 90, 90, 60, 180];
export const modules: ToolOutputs["get_course_structure"]["rows"] = moduleIds.map((id, index) => ({
  id, position: index + 1, title: titles[index] ?? id, minutes: durations[index] ?? 0,
  modality: id.startsWith("P") ? "Atelier" : "Module",
  objective: `Décrire une action observable pour l’étape « ${titles[index]} ».`,
}));

export function reference(type: Source["type"], id: string, title: string): Source {
  return { id, title, type, location: "Jeu de données fictif LT360-08A" };
}

const behaviors = ["Décrire", "Préparer", "Choisir", "Présenter", "Faire essayer", "Observer", "Reformuler", "Ajuster"];
const contexts = ["une démonstration", "une consigne", "une activité", "un retour formatif"];
export const competencies: ToolOutputs["get_competencies"]["rows"] = Array.from({ length: 26 }, (_, index) => {
  const id = index === 25 ? "H3b" : `X${index + 1}`;
  const label = `${behaviors[index % behaviors.length]} ${contexts[Math.floor(index / behaviors.length)]}`;
  return { id, source_id: id, label, indicators: ["Présenter une production observable."], level: 1, source: "Référentiel fictif" };
});

const concepts = [
  { title: "Apprentissage des adultes", terms: /knowles|andragog/, excerpt: "Dans cet exemple, partir d’un problème métier et mobiliser l’expérience des adultes donne un but à l’activité. Cette fiche fictive ne couvre pas les six principes attribués à Knowles." },
  { title: "Objectif observable", terms: /bloom|smart|excel|objectif pedagogique/, excerpt: "Remplacez « comprendre » par un verbe observable. Exemple inédit : à l’aide d’un tableau d’essai, filtrer les lignes par catégorie en cinq minutes. Le résultat et le délai rendent l’objectif vérifiable." },
  { title: "Guidage d’un débutant", terms: /novice|geste|demonstration/, excerpt: "Définissez le cadre et les conditions d’arrêt, démontrez le geste, puis faites essayer sous guidage. Vérifiez les prérequis avant tout essai." },
  { title: "Rappel actif", terms: /memor|rappel|reten|consolid|retention/, excerpt: "Demandez un rappel sans support, donnez un retour précis puis posez une question différente lors d’une séance ultérieure." },
  { title: "Triangle pédagogique", terms: /houssaye|triangle/, excerpt: "Le triangle relie l’enseignant, l’apprenant et le savoir. Les relations distinguent enseigner, former et apprendre. Choisissez la posture selon la relation à travailler." },
  { title: "Régulation de la parole", terms: /regul|parole|domin/, excerpt: "Décrivez le comportement observable. Distribuez la parole avec un tour court, puis vérifiez que davantage de personnes ont pu contribuer." },
  { title: "Retour formatif", terms: /feedback|retour formatif|production/, excerpt: "Identifiez une réussite observée, décrivez l’écart avec le critère, proposez une action précise et invitez à un nouvel essai." },
];

export const conceptFixtures = concepts.map((concept, index) => ({
  ...concept, document_id: `SIM-DOC-${index + 1}`, file_id: `sim-file-${index + 1}`,
  location: "Fiche conceptuelle fictive", rank: 1, score: 1,
}));
export type RegistryEntry = Pick<Passage, "document_id" | "file_id" | "title" | "location"> & {
  courseId: string; access: "participant" | "réservé"; approved: boolean;
};
export const registry: RegistryEntry[] = conceptFixtures.map(({ document_id, file_id, title, location }) => ({
  document_id, file_id, title, location, courseId: "simulation", access: "participant", approved: true,
}));

export const observations: Record<string, ToolOutputs["get_learner_progress"]["rows"]> = {
  "exemple-a": [{ competency_id: "X2", status: "en travail", feedback: "Précisez la durée dans la prochaine consigne.",
    observations: [{ date: "2026-12-01", criterion: "Le résultat attendu est observable.", assistance: "indice", review_status: "candidate" }] }],
  "exemple-b": [{ competency_id: "X3", status: "en travail", feedback: "Explicitez votre choix.",
    observations: [{ date: "2026-12-02", criterion: "La méthode est justifiée.", assistance: "aucune", review_status: "revue" }] }],
};
