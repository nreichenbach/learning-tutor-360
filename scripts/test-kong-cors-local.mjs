import assert from "node:assert/strict";
import { test } from "node:test";

const endpoint = "http://127.0.0.1:55421/functions/v1/tutor-chat";
const authorizedOrigin = "http://127.0.0.1:5173";
const foreignOrigin = "http://127.0.0.1:59999";
const requestedHeaders = ["authorization", "apikey", "content-type", "x-client-info"];

function preflight(origin) {
  return fetch(endpoint, {
    method: "OPTIONS",
    headers: {
      Origin: origin,
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": requestedHeaders.join(", "),
    },
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
}

test("Préflight Kong · origine autorisée et en-têtes nécessaires au navigateur", async () => {
  const response = await preflight(authorizedOrigin);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), authorizedOrigin);
  const split = (value) => value?.toLowerCase().split(",").map((part) => part.trim()) ?? [];
  assert.ok(split(response.headers.get("access-control-allow-methods")).includes("post"));
  assert.ok(requestedHeaders.every((header) => split(response.headers.get("access-control-allow-headers")).includes(header)));
  assert.ok(split(response.headers.get("vary")).includes("origin"));
});

test("Préflight Kong · origine non autorisée sans en-tête d’autorisation CORS", async () => {
  const response = await preflight(foreignOrigin);
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("access-control-allow-origin"), null);
  assert.deepEqual(await response.json(), { code: "origine_interdite" });
});
