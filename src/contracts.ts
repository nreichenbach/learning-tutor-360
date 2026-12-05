import type { ModuleId } from "../supabase/functions/_shared/routing";
export { moduleIds } from "../supabase/functions/_shared/routing";
export type { ModuleId, Mode } from "../supabase/functions/_shared/routing";
export type Role = "participant" | "formateur" | "administrateur";
export type Source = {
  id: string;
  title: string;
  location: string;
  type: "structure" | "competence" | "objectif" | "concept";
};
export type Observation = {
  date: string;
  criterion: string;
  assistance: "aucune" | "indice" | "guidage" | "non observable";
  review_status: "candidate" | "revue" | "rejetée";
};
type Complete = { complete: boolean; source_refs: Source[] };
type Limits = { limitations: string[] };
type CompetencyFilter = { competency_id?: string };
export type Passage = {
  document_id: string;
  file_id: string;
  title: string;
  location: string;
  excerpt: string;
  rank: number;
  score: number;
};
export interface ToolInputs {
  get_course_structure: { module_id?: ModuleId };
  get_competencies: CompetencyFilter;
  get_learning_objectives: { module_id: ModuleId; include_activities: boolean };
  search_knowledge: { query: string; module_id?: ModuleId };
  get_learner_progress: CompetencyFilter;
}
export interface ToolOutputs {
  get_course_structure: Complete & {
    rows: { id: ModuleId; position: number; title: string; minutes: number; modality: string; objective: string }[];
    total_minutes: number;
  };
  get_competencies: Complete & {
    rows: { id: string; source_id: string; label: string; indicators: string[]; level: 1; source: string }[];
  };
  get_learning_objectives: Complete & Limits & {
    rows: {
      module: ModuleId;
      objectives: string[];
      activities: { id: string; title: string; objective: string | null; source_ref: Source }[];
    };
  };
  search_knowledge: Limits & { passages: Passage[]; source_refs: Source[] };
  get_learner_progress: Limits & {
    rows: { competency_id: string; status: "en travail"; observations: Observation[]; feedback: string }[];
    complete: boolean;
  };
}
export type ToolName = keyof ToolInputs;
export type ToolResult<T> = { ok: true; data: T } | { ok: false; code: "interdit" | "entrée_invalide" | "source_non_autorisée" | "indisponible" };
export type ToolContext = Readonly<{
  profile: "exemple-a" | "exemple-b" | "formateur" | "administrateur";
  role: Role;
  enrolled: boolean;
  courseEnabled: boolean;
  agentEnabled: boolean;
  courseId: "simulation";
}>;
export type Tools = { [K in ToolName]: (input: ToolInputs[K], context: ToolContext) => ToolResult<ToolOutputs[K]> };
