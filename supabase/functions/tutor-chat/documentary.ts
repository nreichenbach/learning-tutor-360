import type { Route } from "../_shared/routing.ts";

export type Row = Record<string, unknown>;
export type Rpc = (name: string, data: object) => Promise<unknown>;
export type Read = (table: string, query: Record<string, string>) => Promise<unknown>;
export type Citation = { id: string; title: string; location: string };

export function asRecord(value: unknown): Row {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("format");
  return value as Row;
}

export function rows(value: unknown, max: number): Row[] {
  if (!Array.isArray(value) || value.length > max) throw new Error("couverture");
  return value.map(asRecord);
}

export function field(row: Row, key: string): string {
  const value = row[key];
  if (typeof value !== "string" || !value.trim()) throw new Error("champ");
  return value;
}

export async function structuredEvidence(route: Route, course: string, user: string, read: Read, rpc: Rpc) {
  const lines: string[] = [];
  const sources = new Map<string, Citation>();
  const trustedForModel: string[] = [];
  const scope = { course_id: `eq.${course}` };
  const module = { module_id: `eq.${route.module}` };
  const competency: Record<string, string> = route.competency ? { competency_id: `eq.${route.competency}` } : {};
  function add(line: string, id: string, title: string, location: string) {
    lines.push(line);
    sources.set(id, { id, title, location });
  }
  if (route.tools.includes("get_course_structure")) {
    const modules = rows(await read("modules", {
      ...scope, ...(route.explicitModule ? { id: `eq.${route.explicitModule}` } : {}),
      select: "id,title,minutes,modality,position", order: "position.asc", limit: "21",
    }), 20);
    let total = 0;
    for (const row of modules) {
      const id = field(row, "id");
      const title = field(row, "title");
      if (!Number.isInteger(row.minutes) || Number(row.minutes) <= 0) throw new Error("durée");
      total += Number(row.minutes);
      add(`${id} · ${title} · ${row.minutes} min · ${field(row, "modality")}`, `PAR-${id}`, title, "Catalogue des modules");
    }
    if (!modules.length) lines.push("Aucune étape n’est disponible pour cette demande.");
    else lines.unshift(route.explicitModule ? `Durée de l’étape ${route.explicitModule} : ${total} min.` : `Durée du parcours : ${total} min.`);
    if (!route.explicitModule && (modules.length !== 10 || total !== 1080)) lines.push("La couverture du catalogue du parcours est incomplète.");
  }
  if (route.tools.includes("get_competencies")) {
    const list = rows(await read("competencies", {
      ...scope, ...(route.competency ? { id: `eq.${route.competency}` } : {}),
      level: "eq.1", select: "id,label", order: "id.asc", limit: "101",
    }), 100);
    for (const row of list) {
      const id = field(row, "id");
      const label = field(row, "label");
      add(`${id} · ${label}${id === "H3b" ? " (repère local)" : ""}`, `COMP-${id}`, label, "Référentiel des compétences");
    }
    if (!list.length) lines.push("Aucune compétence trouvée pour cette demande.");
    else if (!route.competency && list.length !== 26) lines.push("La couverture du référentiel est incomplète.");
  }
  if (route.tools.includes("get_learning_objectives")) {
    const objectives = rows(await read("learning_objectives", {
      ...scope, ...module, select: "id,label", order: "id.asc", limit: "21",
    }), 20);
    for (const row of objectives) {
      const label = field(row, "label");
      const line = `${route.module} · ${label}`;
      add(line, `OBJ-${field(row, "id")}`, label, `Objectifs du module ${route.module}`);
      trustedForModel.push(line);
    }
    if (!objectives.length) lines.push("Les objectifs de ce module ne sont pas disponibles.");
    if (route.activities) {
      const activities = rows(await rpc("lt_read_activity_objectives", {
        p_course: course, p_module: route.module,
      }), 100);
      for (const row of activities) {
        const title = field(row, "title");
        if (row.objective === null || row.document_id === null) {
          lines.push(`${title} · objectif approuvé indisponible.`);
          continue;
        }
        const line = `${title} · ${field(row, "objective")}`;
        add(line, field(row, "document_id"), title, `Catalogue des activités · ${route.module}`);
        trustedForModel.push(line);
      }
      if (!activities.length) lines.push("Aucune activité disponible dans le catalogue pour ce module.");
    }
  }
  if (route.tools.includes("get_learner_progress")) {
    const evidence = rows(await read("learning_evidence", {
      ...scope, ...competency, user_id: `eq.${user}`,
      select: "competency_id,criterion,status,assistance,created_at", order: "created_at.desc", limit: "10",
    }), 10);
    if (!evidence.length) lines.push("Vous n’avez aucune observation formative pour ce filtre.");
    for (const row of evidence) {
      const statuses: Record<string, string> = { candidate: "candidate", reviewed: "revue", rejected: "rejetée" };
      const status = statuses[field(row, "status")];
      if (!status) throw new Error("statut");
      lines.push(`${field(row, "created_at").slice(0, 10)} · ${field(row, "competency_id")} · ${field(row, "criterion")} · Aide : ${field(row, "assistance")} · ${status}`);
    }
    if (evidence.length === 10) lines.push("Affichage limité aux dix dernières observations.");
  }
  return { lines, sources: [...sources.values()], trustedForModel };
}
