import type { Mode, ModuleId, Source, ToolContext, ToolOutputs } from "./contracts";
import { chooseStrategies, modes } from "./pedagogy";
import type { Strategy } from "./pedagogy";
import { routeMessage } from "./router";
import { tools } from "./tools";

export type Reply = {
  text: string;
  lines: string[];
  sources: Source[];
  strategies: Strategy[];
  humanReferral: boolean;
};
export type Progress = ToolOutputs["get_learner_progress"]["rows"];

export function readProgress(context: ToolContext): Progress {
  const result = tools.get_learner_progress({}, context);
  return result.ok ? result.data.rows : [];
}

export function respond(message: string, module: ModuleId, mode: Mode, context: ToolContext, followUp = false): Reply {
  const route = routeMessage(message, module, mode, context, followUp);
  const reply: Reply = { text: "", lines: [], sources: [], strategies: [], humanReferral: false };
  switch (route.intent) {
    case "refus": return { ...reply, text: "Cette vue ne donne pas accès au tuteur participant." };
    case "protégé": return { ...reply, text: "Je peux proposer un exercice inédit pour vous entraîner dans le cadre de la simulation." };
    case "institutionnel": return { ...reply, text: "Je ne dispose pas de référence institutionnelle validée pour confirmer cette règle. Adressez-vous à la personne responsable de la formation.", humanReferral: true };
    case "clarification": return { ...reply, text: "Sur quelle étape ou action pédagogique souhaitez-vous travailler ?" };
  }
  reply.strategies = chooseStrategies(mode, message, followUp);
  reply.text = modes[mode].reply;
  if (followUp && reply.strategies[0] === "SP07") {
    reply.text = "Comparez votre proposition au critère demandé et relevez un élément vérifiable. Si le résultat attendu reste implicite, ajoutez une action observable. Quelle formulation souhaitez-vous essayer ?";
  }
  if (reply.strategies[0] === "SP03" && /indice|bloqu/i.test(message)) {
    reply.text = "Voici un indice : commencez votre proposition par un verbe d’action, par exemple « expliquer » ou « réaliser ». Quel résultat permettrait de vérifier cette action ?";
  }
  for (const name of route.tools) {
    switch (name) {
      case "get_course_structure": {
        const input = new RegExp(`\\b${route.module}\\b`, "i").test(message) ? { module_id: route.module } : {};
        const result = tools.get_course_structure(input, context);
        if (!result.ok) return unavailable();
        reply.text = `Parcours fictif · ${result.data.rows.length} étape(s) · ${result.data.total_minutes} min.`;
        reply.lines.push(...result.data.rows.map((row) => `${row.position}. ${row.id} · ${row.title} · ${row.minutes} min`));
        reply.sources.push(...result.data.source_refs);
        break;
      }
      case "get_competencies": {
        const result = tools.get_competencies(route.competency ? { competency_id: route.competency } : {}, context);
        if (!result.ok) return unavailable();
        reply.text = result.data.complete ? "Voici les compétences du référentiel fictif correspondant à votre demande." : "Ce repère est absent du référentiel fictif.";
        reply.lines.push(...result.data.rows.map((row) => `${row.id} · ${row.label}${row.id === "H3b" ? " (repère local)" : ""}`));
        reply.sources.push(...result.data.source_refs);
        break;
      }
      case "get_learning_objectives": {
        const result = tools.get_learning_objectives({ module_id: route.module, include_activities: route.activities }, context);
        if (!result.ok) return unavailable();
        if (mode !== "F05") reply.text = `Objectifs fictifs de l’étape ${route.module}.`;
        reply.lines.push(...result.data.rows.objectives, ...result.data.rows.activities.map((activity) =>
          `${activity.id} · ${activity.objective ?? "Objectif indisponible"}`));
        reply.sources.push(...result.data.source_refs);
        break;
      }
      case "search_knowledge": {
        const result = tools.search_knowledge({ query: message, module_id: route.module }, context);
        if (!result.ok) return unavailable();
        if (route.intent === "concept") reply.text = result.data.passages.length ? "Voici les repères disponibles dans les fiches de simulation." : "Je n’ai trouvé aucune source fictive pour cette demande.";
        reply.lines.push(...result.data.passages.map((passage) => passage.excerpt));
        if (route.intent === "mixte") reply.lines.push(...result.data.limitations);
        reply.sources.push(...result.data.source_refs);
        break;
      }
      case "get_learner_progress": {
        const result = tools.get_learner_progress(route.competency ? { competency_id: route.competency } : {}, context);
        if (!result.ok) return unavailable();
        reply.text = "Voici vos observations formatives fictives.";
        reply.lines.push(...result.data.limitations, ...result.data.rows.flatMap((row) =>
          row.observations.map((observation) => `${observation.date} · ${row.competency_id} · ${observation.criterion} · Aide : ${observation.assistance} · ${observation.review_status}. ${row.feedback}`)));
      }
    }
  }
  return reply;
}
function unavailable(): Reply {
  return { text: "La source est indisponible. Vous pouvez reformuler votre demande.", lines: [], sources: [], strategies: [], humanReferral: false };
}
