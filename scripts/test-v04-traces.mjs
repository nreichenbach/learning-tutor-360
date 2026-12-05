import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// Ce contrôle local ne journalise ni requête, ni passage, ni identifiant de fichier.
const folder = new URL("../../CONF-05/", import.meta.url);
const historicalBytes = readFileSync(new URL("CONF05_09_Resultats_RAG.json", folder));
const historical = JSON.parse(historicalBytes.toString("utf8"));
const indexedRows = readFileSync(new URL("lt360_v04_reprise_01.jsonl", folder), "utf8")
  .trim().split(/\r?\n/).map((line) => JSON.parse(line))
  .filter(({ event, status }) => event === "index_result" && status === "completed");
const approved = readFileSync(new URL("approved_ids_V04.txt", folder), "utf8").split(/\r?\n/)
  .map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
const index = new Map(indexedRows.map(({ document, id }) => [document, id]));

test("Intégrité des traces d’approbation et d’indexation avant rapprochement", () => {
  assert.equal(createHash("sha256").update(historicalBytes).digest("hex"),
    "6baa83ec20f421d63a3b62bcd7e865a5f194e6893b9f331f6dd27361a9d75f1f");
  assert.equal(approved.length, 93);
  assert.equal(new Set(approved).size, 93);
  assert.equal(indexedRows.length, 93);
  assert.equal(index.size, 93);
  assert.equal(new Set(index.values()).size, 93);
  assert.ok(approved.every((id) => index.has(id)), "Le registre ne correspond pas au journal de reprise.");
});

test("Les 50 résultats de recherche historiques correspondent au registre approuvé", () => {
  assert.equal(historical.length, 10);
  assert.ok(historical.every(({ sources }) => sources.length === 5));
  const hits = historical.flatMap(({ sources }) => sources);
  assert.equal(hits.length, 50);
  assert.equal(new Set(hits.map(({ file_id }) => file_id)).size, 29);
  const valid = hits.filter(({ filename, file_id }) => index.get(filename.replace(/\.md$/, "")) === file_id);
  assert.equal(valid.length, hits.length);
});
