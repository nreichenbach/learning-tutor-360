import { afterEach, expect, it, vi } from "vitest";

const api = "https://supabase-fixture.example.invalid";
const origin = "https://tuteur-fixture.example.invalid";
const config = {
  LT360_MODE: "pilot", LT360_PILOT_SUPABASE_URL: api, SUPABASE_URL: api, LT360_ALLOWED_ORIGINS: origin,
  SUPABASE_ANON_KEY: "clé-publique-fictive", SUPABASE_SERVICE_ROLE_KEY: "clé-serveur-fictive",
  LT360_PILOT_COURSE_ID: "SIM-01", OPENAI_API_KEY: "clé-fictive", OPENAI_MODEL: "modele-fictif",
};
const body = { request_id: "50000000-0000-4000-8000-000000000001", course_id: "SIM-01",
  module_id: "M1", mode: "F01", message: "Expliquez le rappel actif." };
const user = "10000000-0000-4000-8000-000000000001";

afterEach(() => vi.unstubAllGlobals());

it("valide l’identité et le bail avant le fournisseur, puis finalise la réponse sourcée", async () => {
  let handle: ((request: Request) => Promise<Response>) | undefined;
  const calls: string[] = [];
  let replayFixture = false;
  vi.stubGlobal("Deno", { env: { get: (name: keyof typeof config) => config[name] },
    serve: (callback: (request: Request) => Promise<Response>) => { handle = callback; } });
  vi.stubGlobal("fetch", vi.fn<typeof fetch>(async (url, init) => {
    const path = new URL(String(url)).pathname;
    calls.push(path);
    const data = init?.body ? JSON.parse(String(init.body)) : {};
    switch (path) {
      case "/auth/v1/user": return Response.json({ id: user, role: "authenticated", is_anonymous: false });
      case "/rest/v1/rpc/lt_chat_claim":
        expect(data.p_user).toBe(user);
        if (replayFixture) return Response.json({ state: "termine", response: { simulation: true } });
        return Response.json({ state: "reserve", token: body.request_id });
      case "/rest/v1/rpc/lt_pilot_context":
        expect(data.p_token).toBe(body.request_id);
        return Response.json({ instructions: "Instructions fictives.", vector_store_id: "vs_fixture",
          strategy_config: { modes: { F01: ["SP01"] }, strategies: [{ id: "SP01", nom: "Exemple" }] }, history: [] });
      case "/v1/vector_stores/vs_fixture/search": return Response.json({ data: [
        { file_id: "fictif", content: [{ type: "text", text: "Une fiche de test." }] },
      ] });
      case "/rest/v1/rpc/lt_pilot_source": return Response.json([{ id: "SIM-1", title: "Document fictif", location: "Section 1" }]);
      case "/v1/responses": return Response.json({ status: "completed", output: [
        { type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify({
          reponse: "Exemple.", strategies: ["SP01"], citations: ["SIM-1"], orientation_humaine: false,
          raison_orientation: null,
        }) }] },
      ] });
      case "/rest/v1/rpc/lt_chat_finish":
        expect(data.p_reply.sources).toEqual([{ id: "SIM-1", title: "Document fictif", location: "Section 1" }]);
        return Response.json({ state: "termine", response: { simulation: false, reply: data.p_reply } });
      default: throw new Error("Appel inattendu");
    }
  }));
  await import("../supabase/functions/tutor-chat/index");
  expect(handle).toBeTypeOf("function");
  const request = () => new Request(api + "/functions/v1/tutor-chat", { method: "POST",
    headers: { Origin: origin, Authorization: "Bearer jeton-fictif", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await handle!(request());
  expect(result.status, calls.join(", ")).toBe(200);
  expect(result.headers.get("Access-Control-Allow-Origin")).toBe(origin);
  expect((await result.json()).simulation).toBe(false);
  expect(calls).toEqual([
    "/auth/v1/user", "/rest/v1/rpc/lt_chat_claim", "/rest/v1/rpc/lt_pilot_context",
    "/v1/vector_stores/vs_fixture/search", "/rest/v1/rpc/lt_pilot_source", "/v1/responses",
    "/rest/v1/rpc/lt_chat_finish",
  ]);
  calls.length = 0;
  replayFixture = true;
  expect((await handle!(request())).status).toBe(403);
  expect(calls).toEqual(["/auth/v1/user", "/rest/v1/rpc/lt_chat_claim"]);
});
