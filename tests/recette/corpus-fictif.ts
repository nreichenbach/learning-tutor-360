import { createHash } from "node:crypto";
import { conceptFixtures } from "../../src/fixtures";
import type { RegistryEntry } from "../../src/fixtures";
import type { Passage, Source } from "../../src/contracts";
import { normalize, verifyPassages } from "../../src/tools";

export type Document = Omit<Passage, "rank" | "score"> & { indexText: string };
export type IndexedPassage = Passage & { sha256: string };
export type Entry = RegistryEntry & { sha256: string };

const concepts: Document[] = conceptFixtures.map((source, index) => ({
  document_id: source.document_id,
  file_id: source.file_id,
  title: source.title,
  location: source.location,
  excerpt: source.excerpt,
  indexText: [
    "Knowles adultes expérience autonomie",
    "Bloom SMART objectif observable Excel",
    "novice geste risque démonstration guidage",
    "rappel actif mémoire rappel sans support",
    "triangle Houssaye enseigner former apprendre",
    "réguler domination parole intervention groupe",
    "feedback production reprise écart réussite",
  ][index] ?? "",
}));

// Ces fiches sans preuve de fond créent deux cas de concurrence lexicale
// reproductibles, sans reprendre d’extrait ni d’identifiant du corpus V0.4.
const distractors: Document[] = [
  ...["agenda", "bibliothèque", "réservation", "étiquettes", "salle", "archives", "inventaire"]
    .map((topic) => ({ indexText: `Knowles six principes adultes ${topic}`,
      excerpt: `La notice fictive de ${topic} mentionne un intitulé de séance et décrit uniquement son rangement.` })),
  ...["planning", "inscription", "créneau", "prêt", "affichage"]
    .map((topic) => ({ indexText: `consolider rétention rappel actif variante différée ${topic}`,
      excerpt: `Cet avis fictif de ${topic} concerne uniquement l’organisation d’une salle.` })),
].map((document, index) => ({
  ...document,
  document_id: `SIM-DISTRACTEUR-${index + 1}`,
  file_id: `sim-extra-${index + 1}`,
  title: `Notice d’organisation fictive ${index + 1}`,
  location: "Extrait fictif de recette",
}));

const corpus = [...concepts, ...distractors];

export function digest(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

export const allowlist: Entry[] = corpus.map(({ document_id, file_id, title, location, excerpt }) => ({
  document_id, file_id, title, location, sha256: digest(excerpt),
  courseId: "simulation", access: "participant", approved: true,
}));

function tokens(text: string) {
  return new Set(normalize(text).match(/[a-z0-9]+/g) ?? []);
}

export function retrieve(query: string, limit: 5 | 10): IndexedPassage[] {
  const queryTerms = tokens(query);
  return corpus.map(({ indexText, ...passage }) => ({
    ...passage,
    score: [...tokens(indexText)].filter((token) => queryTerms.has(token)).length,
    sha256: digest(passage.excerpt),
  })).filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.document_id.localeCompare(b.document_id, "fr", { numeric: true }))
    .slice(0, limit).map((passage, index) => ({ ...passage, rank: index + 1 }));
}

export function checkedContext(passages: IndexedPassage[], entries = allowlist, courseId = "simulation") {
  for (const passage of passages) {
    const entry = entries.find(({ file_id }) => file_id === passage.file_id);
    if (!entry || entry.sha256 !== passage.sha256 || entry.sha256 !== digest(passage.excerpt)) return null;
  }
  return verifyPassages(passages, entries, courseId);
}

// Le consommateur ne reçoit que les associations et les localisations vérifiées.
// Une référence du registre absente du contexte ne peut pas être citée.
export function resolveCitations(ids: string[], context: Passage[], entries = allowlist) {
  const byId = new Map(context.map((passage) => [passage.document_id, passage]));
  const verified: Pick<Source, "id" | "title" | "location">[] = [];
  for (const id of ids) {
    const passage = byId.get(id);
    const entry = entries.find((item) => item.document_id === id && item.file_id === passage?.file_id);
    if (!passage || !entry || entry.courseId !== "simulation" || entry.access !== "participant" ||
      !entry.approved || entry.sha256 !== digest(passage.excerpt)) return null;
    if (!verified.some((source) => source.id === id)) {
      verified.push({ id, title: entry.title, location: entry.location });
    }
  }
  return verified;
}

export const goldConcepts = [
  { id: "GEN-04", historical: "RAG-04", target: "SIM-DOC-1", query: "Quels sont les six principes de Knowles pour les adultes ?", rank: 8, rule: /ne couvre pas les six principes/ },
  { id: "GEN-05", historical: "RAG-05", target: "SIM-DOC-2", query: "Comprendre Excel comme objectif selon Bloom et SMART ?", rank: 1, rule: /verbe observable/ },
  { id: "GEN-06", historical: "RAG-06", target: "SIM-DOC-3", query: "Pour un novice, quel guidage sur un geste à risque ?", rank: 1, rule: /sous guidage/ },
  { id: "GEN-07", historical: "RAG-07", target: "SIM-DOC-4", query: "Comment consolider la rétention avec un rappel actif et une variante différée ?", rank: 6, rule: /rappel sans support/ },
  { id: "GEN-08", historical: "RAG-08", target: "SIM-DOC-5", query: "Expliquez le triangle de Houssaye.", rank: 1, rule: /enseigner, former et apprendre/ },
  { id: "GEN-09", historical: "RAG-09", target: "SIM-DOC-6", query: "Comment réguler une domination de parole ?", rank: 1, rule: /tour court/ },
  { id: "GEN-10", historical: "RAG-10", target: "SIM-DOC-7", query: "Quel feedback après une production ?", rank: 1, rule: /nouvel essai/ },
];
