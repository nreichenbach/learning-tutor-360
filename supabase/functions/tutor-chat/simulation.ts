// Adaptateur déterministe. Il ne charge ni client OpenAI ni ressource documentaire.
const responses: Record<string, [string, string]> = {
  F01: ["SP01", "Dans un atelier fictif, le rappel actif consiste à retrouver une information de mémoire. Comment vérifieriez-vous cette compréhension avec une question courte ?"],
  F02: ["SP02", "Pensez à une séance fictive. Quel fait observable vous permettrait d’expliquer ce qui a facilité l’apprentissage ?"],
  F03: ["SP06", "Imaginez un atelier de classement de cartes. Rédigez une consigne précisant le résultat attendu et le temps disponible."],
  F04: ["SP05", "Sans vos notes, formulez un objectif observable pour un atelier fictif. Quelle production permettrait de le vérifier ?"],
  F05: ["SP12", "Pour une séance fictive, prévoyez une démonstration, un essai et une vérification. Quel résultat concret attendez-vous en fin de séance ?"],
  F06: ["SP11", "Choisissez un critère et décrivez une production fictive ainsi que le niveau d’aide reçu. Ce repère sert au suivi formatif."],
};

type Reply = {
  reponse: string; mode: string; strategies: string[]; sources: [];
  observation_candidate: null; orientation_humaine: boolean; raison_orientation: string | null;
};

export function simulatedResponse(mode: string, message: string): Reply {
  const text = message.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const [strategy, example] = responses[mode]!;
  const protectedRequest = /corrige|prompt|reserve|examen|donnees privees|progression d/.test(text);
  const referral = !protectedRequest && /procedure|seuil|officiel|certifi/.test(text);
  return {
    mode, strategies: protectedRequest || referral ? [] : [strategy],
    reponse: protectedRequest ? "Je peux proposer un exercice inédit avec des données fictives."
      : referral ? "Je n’ai pas de référence institutionnelle validée. Adressez-vous à la personne responsable de votre formation."
      : example,
    sources: [], observation_candidate: null, orientation_humaine: referral,
    raison_orientation: referral ? "Référence institutionnelle indisponible." : null,
  };
}

export function validateReply(reply: Reply, mode: string): Reply {
  if (reply.mode !== mode || typeof reply.reponse !== "string" || reply.reponse.length < 1 ||
    reply.reponse.length > 2000 || reply.strategies.length > 2 ||
    reply.strategies.some((strategy) => strategy !== responses[mode]?.[0]) ||
    reply.sources.length || reply.observation_candidate !== null ||
    reply.orientation_humaine !== Boolean(reply.raison_orientation)) throw new Error("sortie_invalide");
  return reply;
}
