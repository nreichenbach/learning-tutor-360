import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { test } from "node:test";
import { inviteLocal, localRequest } from "./supabase-local.mjs";

const localOrigin = "http://127.0.0.1:5173";
const chat = "/functions/v1/tutor-chat";
const fixturePass = "exemple-local-08b";

async function signIn(email, password = fixturePass) {
  const response = await localRequest("/auth/v1/token?grant_type=password", { body: { email, password } });
  assert.equal(response.status, 200, "Authentification locale");
  return (await response.json()).access_token;
}

function payload(overrides = {}) {
  return { request_id: randomUUID(), course_id: "SIM-A", module_id: "M1", mode: "F01",
    message: "Expliquez le rappel actif avec un exemple fictif.", ...overrides };
}

async function call(body, token, origin = localOrigin) {
  const response = await localRequest(chat, { body, token, origin });
  return { status: response.status, data: await response.json(), headers: response.headers };
}

async function mailToken(email) {
  const root = "http://127.0.0.1:55424/api/v1";
  for (let attempt = 0; attempt < 20; attempt++) {
    const search = await fetch(root + "/messages", { redirect: "error", signal: AbortSignal.timeout(3000) });
    assert.equal(search.status, 200);
    const { messages } = await search.json();
    const match = messages.find((message) => message.To.some((to) => to.Address === email));
    if (match) {
      const response = await fetch(root + "/message/" + match.ID, { redirect: "error", signal: AbortSignal.timeout(3000) });
      const mail = await response.json();
      const token = /\/invitation\?token_hash=([\w-]+)/.exec(mail.HTML)?.[1];
      if (token) return token;
    }
    await wait(150);
  }
  throw new Error("Le lien d’invitation attendu est absent de la boîte locale.");
}

test("Invitation reçue localement, jeton à usage unique, choix du mot de passe et connexion", async () => {
  const email = `invite-${randomUUID().slice(0, 8)}@example.invalid`;
  await inviteLocal(email, "SIM-A");
  const tokenHash = await mailToken(email);
  const verification = { token_hash: tokenHash, type: "invite" };
  const verified = await localRequest("/auth/v1/verify", { body: verification });
  assert.equal(verified.status, 200);
  const token = (await verified.json()).access_token;
  const again = await localRequest("/auth/v1/verify", { body: verification });
  assert.ok(!again.ok, "L’invitation ne doit pas être réutilisable");
  const password = "mot-de-passe-invite-local";
  const updated = await fetch("http://127.0.0.1:55421/auth/v1/user", {
    method: "PUT", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ password }), redirect: "error", signal: AbortSignal.timeout(6000),
  });
  assert.equal(updated.status, 200);
  const result = await call(payload(), await signIn(email, password));
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.equal(result.data.simulation, true);
});

test("Authentification, inscription, rôle, cours, module, conversation, origine et schéma", async () => {
  const [a, b, trainer, outsider] = await Promise.all(
    ["a", "b", "formateur", "sans-inscription"].map((part) => signIn(`${part}@example.invalid`)),
  );
  for (const [body, token, status] of [
    [payload(), undefined, 401],
    [payload(), "jeton-fictif-invalide", 401],
    [payload(), trainer, 403],
    [payload(), outsider, 403],
    [payload({ course_id: "SIM-INACTIF" }), a, 403],
    [payload({ course_id: "SIM-B" }), b, 403],
    [payload({ module_id: "M8" }), a, 400],
    [payload({ conversation_id: "20000000-0000-4000-8000-000000000002" }), a, 403],
    [payload({ conversation_id: "20000000-0000-4000-8000-000000000001", mode: "F06" }), a, 403],
    [payload({ role: "admin" }), a, 400],
    [payload({ user_id: "10000000-0000-4000-8000-000000000002" }), a, 400],
    [payload({ vector_store_id: "factice" }), a, 400],
    [payload({ message: "x".repeat(501) }), a, 400],
  ]) {
    const result = await call(body, token);
    assert.equal(result.status, status, JSON.stringify(result.data));
  }
  const origin = await call(payload(), a, "http://127.0.0.1:59999");
  assert.equal(origin.status, 403);
  assert.equal(origin.data.code, "origine_interdite");
  const success = await call(payload({ mode: "F03" }), a);
  assert.equal(success.status, 200, JSON.stringify(success.data));
  assert.ok([localOrigin, "*"].includes(success.headers.get("access-control-allow-origin")));
  assert.equal(success.data.reply.mode, "F03");
  assert.equal(success.data.reply.observation_candidate, null);
  const rpc = await localRequest("/rest/v1/rpc/lt_chat_release", {
    token: a, body: { p_user: randomUUID(), p_request: randomUUID(), p_token: randomUUID() },
  });
  assert.equal(rpc.status, 403);
});

test("Requêtes simultanées, réponse persistante et conflit de charge utile", async () => {
  const b = await signIn("b@example.invalid");
  const input = payload();
  const competing = await Promise.all(Array.from({ length: 6 }, () => call(input, b)));
  const completed = competing.find((result) => result.status === 200);
  assert.ok(completed, JSON.stringify(competing.map(({ status, data }) => ({ status, data }))));
  for (const result of competing) {
    if (result.status === 200) assert.deepEqual(result.data, completed.data);
    else {
      assert.equal(result.status, 409);
      assert.equal(result.data.code, "requete_en_cours");
    }
  }
  const replay = await call(input, b);
  assert.equal(replay.status, 200);
  assert.deepEqual(replay.data, completed.data);
  const conflict = await call({ ...input, message: "Autre texte fictif." }, b);
  assert.equal(conflict.status, 409);
  assert.equal(conflict.data.code, "conflit_idempotence");
  const { conversation_id } = completed.data;
  const messages = await localRequest(`/rest/v1/messages?select=role&conversation_id=eq.${conversation_id}&order=role.asc`, { token: b });
  assert.equal(messages.status, 200);
  assert.deepEqual(await messages.json(), [{ role: "assistant" }, { role: "user" }]);
  const continuation = await call(payload({ conversation_id, message: "Une autre question." }), b);
  assert.equal(continuation.status, 200);
  assert.equal(continuation.data.conversation_id, conversation_id);
});
