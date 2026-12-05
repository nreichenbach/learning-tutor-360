import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";

const base = "http://127.0.0.1:55421";
const status = JSON.parse(execFileSync("./node_modules/.bin/supabase", ["status", "-o", "json"], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "ignore"],
}));
assert.equal(status.API_URL, base, "Seule l’API du banc local est autorisée.");

async function request(path, { token, key = status.ANON_KEY, schema, payload, method } = {}) {
  const headers = {};
  if (key) headers.apikey = key;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (schema) headers["Accept-Profile"] = schema;
  if (payload) headers["Content-Type"] = "application/json";
  return fetch(base + path, {
    headers, body: payload ? JSON.stringify(payload) : undefined,
    method: method ?? (payload ? "POST" : "GET"), redirect: "error", signal: AbortSignal.timeout(8000),
  });
}

async function getToken(email) {
  const response = await request("/auth/v1/token?grant_type=password", {
    payload: { email, password: "exemple-local-08b" },
  });
  assert.equal(response.status, 200, `Connexion fictive attendue pour ${email}`);
  const { access_token } = await response.json();
  assert.equal(typeof access_token, "string");
  return access_token;
}

test("Auth et RLS via REST local pour A, B, le formateur et le compte sans inscription", async () => {
  const [a, b, trainer, unregistered] = await Promise.all(
    ["a", "b", "formateur", "sans-inscription"].map((name) => getToken(`${name}@example.invalid`)),
  );
  for (const [token, courses, messages] of [
    [a, ["SIM-A"], ["30000000-0000-4000-8000-000000000001"]],
    [b, ["SIM-A", "SIM-B"], ["30000000-0000-4000-8000-000000000002", "30000000-0000-4000-8000-000000000003"]],
    [trainer, ["SIM-A"], []],
    [unregistered, [], []],
  ]) {
    for (const [table, expected] of [["courses", courses], ["messages", messages]]) {
      const response = await request(`/rest/v1/${table}?select=id&order=id.asc`, { token });
      assert.equal(response.status, 200);
      assert.deepEqual((await response.json()).map(({ id }) => id), expected);
    }
  }
  const roleWrite = await request("/rest/v1/enrollments?course_id=eq.SIM-A", {
    token: a, method: "PATCH", payload: { role: "admin" },
  });
  assert.equal(roleWrite.status, 403);
  const privateSchema = await request("/rest/v1/knowledge_sources?select=id", { token: a, schema: "lt_private" });
  assert.equal(privateSchema.status, 406);
});

test("Passerelle locale et Auth refusent l’accès anonyme et l’inscription publique", async () => {
  const withoutKey = await request("/rest/v1/courses", { key: null });
  assert.equal(withoutKey.status, 401);
  const anon = await request("/rest/v1/courses");
  assert.ok([401, 403].includes(anon.status), `Lecture anonyme refusée, HTTP reçu ${anon.status}`);
  const signup = await request("/auth/v1/signup", {
    payload: { email: "inscription-bloquee@example.invalid", password: "exemple-local-08b" },
  });
  assert.ok([400, 403, 422].includes(signup.status), `Inscription refusée, HTTP reçu ${signup.status}`);
  const payload = await signup.json();
  assert.equal(payload.error_code ?? payload.code, "signup_disabled");
});
