import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const base = "http://127.0.0.1:55421";
const status = JSON.parse(execFileSync("./node_modules/.bin/supabase", ["status", "-o", "json"], {
  encoding: "utf8", stdio: ["ignore", "pipe", "ignore"],
}));
assert.equal(status.API_URL, base, "Le banc doit utiliser l’API locale LT360.");

export async function localRequest(path, { server = false, token, body, origin } = {}) {
  const key = server ? status.SERVICE_ROLE_KEY : status.ANON_KEY;
  const headers = { apikey: key };
  if (token || server) headers.Authorization = `Bearer ${token ?? key}`;
  if (origin) headers.Origin = origin;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return fetch(base + path, {
    headers, body: body === undefined ? undefined : JSON.stringify(body),
    method: body === undefined ? "GET" : "POST", redirect: "error", signal: AbortSignal.timeout(16000),
  });
}

export async function inviteLocal(email, course) {
  assert.match(email, /^[a-z0-9][a-z0-9.-]{0,60}@example\.invalid$/);
  assert.equal(course, "SIM-A", "Seul le cours fictif SIM-A est proposé pour les invitations.");
  const response = await localRequest("/auth/v1/invite", { server: true, body: { email } });
  assert.ok(response.ok, `Invitation impossible (HTTP ${response.status}).`);
  const { id } = await response.json();
  assert.match(id, /^[a-f0-9-]{36}$/);
  const enrollment = await localRequest("/rest/v1/rpc/lt_enroll_invited", {
    server: true, body: { p_user: id, p_course: course },
  });
  assert.ok(enrollment.ok, `Inscription impossible (HTTP ${enrollment.status}).`);
  return id;
}
