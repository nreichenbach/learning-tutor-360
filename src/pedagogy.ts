import type { Mode } from "./contracts";

export const strategies = {
  SP01: "Explication contextualisée", SP02: "Questionnement socratique",
  SP03: "Étayer avec un indice", SP04: "Mobiliser l’expérience",
  SP05: "Rappel actif", SP06: "Étude de cas", SP07: "Feedback formatif",
  SP08: "Métacognition", SP09: "Remédiation", SP10: "Transfert",
  SP11: "Autoévaluation", SP12: "Planification",
} as const;
export type Strategy = keyof typeof strategies;

export const modes = {
  F01: { label: "Comprendre", prompt: "Expliquez le rappel actif.", strategies: ["SP01", "SP02", "SP03"],
    reply: "Pour comprendre une méthode, reliez-la à un exemple concret. Dans notre atelier fictif sur les tableaux de suivi, une personne doit retrouver une information sans aide. Quelle différence voyez-vous entre relire la procédure et l’expliquer de mémoire ?" },
  F02: { label: "Réfléchir", prompt: "Comment analyser une séance qui manque de rythme ?", strategies: ["SP02", "SP04", "SP08"],
    reply: "Appuyez-vous sur votre expérience et distinguez le fait observable de votre interprétation. Quel moment précis d’une séance fictive choisiriez-vous d’analyser ?" },
  F03: { label: "S’entraîner", prompt: "Proposez-moi un exercice inédit.", strategies: ["SP06", "SP03", "SP07", "SP10"],
    reply: "Dans un atelier fictif, six adultes doivent apprendre à filtrer un tableau de suivi. Rédigez une consigne en deux phrases. Elle doit préciser le résultat attendu et le temps disponible. Quelle consigne proposeriez-vous ?" },
  F04: { label: "Vérifier les acquis", prompt: "Donnez-moi une question de rappel.", strategies: ["SP05", "SP07", "SP09", "SP11"],
    reply: "Sans consulter vos notes, formulez un objectif observable pour un atelier fictif de tri d’informations. Il doit inclure une action et un résultat vérifiable. Quel objectif écririez-vous ?" },
  F05: { label: "Préparer une session", prompt: "Aidez-moi à préparer ma séance.", strategies: ["SP12", "SP10", "SP07"],
    reply: "Commencez par le résultat attendu dans l’étape de simulation sélectionnée. Prévoyez une démonstration courte, un essai et une vérification observable. Quelle production les personnes devraient-elles pouvoir réaliser en fin de séance ?" },
  F06: { label: "Suivre la progression", prompt: "Montrez-moi ma progression.", strategies: ["SP11", "SP08", "SP09"],
    reply: "Décrivez une production fictive et le niveau d’aide reçu. Une observation candidate doit rester liée à ce qui est observable. Quel critère souhaitez-vous retravailler ?" },
} as const satisfies Record<Mode, { label: string; prompt: string; strategies: readonly Strategy[]; reply: string }>;

export function chooseStrategies(mode: Mode, message: string, followUp: boolean): Strategy[] {
  const normalized = message.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  if (/(?:bloque|indice)/.test(normalized)) return mode === "F04" ? ["SP09"] : ["SP03"];
  if (followUp && (mode === "F03" || mode === "F04")) return ["SP07", mode === "F03" ? "SP10" : "SP11"];
  const options: readonly Strategy[] = modes[mode].strategies;
  const choice = /experience/.test(normalized) && options.includes("SP04") ? "SP04"
    : /recul|difficulte/.test(normalized) && options.includes("SP08") ? "SP08"
      : modes[mode].strategies[0];
  return [choice];
}
