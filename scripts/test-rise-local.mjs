import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { localRequest } from "./supabase-local.mjs";

const rollback = process.argv.includes("--rollback");

test(rollback ? "Le retour arrière refuse le tuteur et conserve le module"
  : "La session locale ne reçoit que les contextes autorisés et le chat enregistre M3", async () => {
  const auth = await localRequest("/auth/v1/token?grant_type=password", {
    body: { email: "a@example.invalid", password: "exemple-local-08b" },
  });
  assert.equal(auth.status, 200);
  const token = (await auth.json()).access_token;
  for (const [course, expected] of [["SIM-A", ["M1", "M3"]], ["SIM-B", []]]) {
    const rows = await localRequest(`/rest/v1/modules?select=id&course_id=eq.${course}&order=position.asc`, { token });
    assert.equal(rows.status, 200);
    assert.deepEqual((await rows.json()).map(({ id }) => id), expected);
  }
  const request = { course_id: "SIM-A", module_id: "M3", mode: "F01",
    message: "Question fictive depuis le bouton Rise." };
  const expectations = rollback ? [[{}, 403]] : [[{}, 200], [{ module_id: "M8" }, 400], [{ course_id: "SIM-B" }, 403]];
  for (const [overrides, status] of expectations) {
    const response = await localRequest("/functions/v1/tutor-chat", {
      token, origin: "http://127.0.0.1:5173",
      body: { ...request, ...overrides, request_id: randomUUID() },
    });
    assert.equal(response.status, status);
    if (status === 200) {
      const { conversation_id } = await response.json();
      const saved = await localRequest(`/rest/v1/conversations?select=course_id,module_id&id=eq.${conversation_id}`, { token });
      assert.equal(saved.status, 200);
      assert.deepEqual(await saved.json(), [{ course_id: "SIM-A", module_id: "M3" }]);
    }
  }
});
