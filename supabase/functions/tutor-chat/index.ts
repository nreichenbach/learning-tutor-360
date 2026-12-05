import { simulatedResponse, validateReply } from "./simulation.ts";

const originAllowed = "http://127.0.0.1:5173";
const runtimeUrls = new Set([
  "http://kong:8000", "http://supabase_kong_lt360-08b-local:8000", "http://127.0.0.1:55421",
]);
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const fields = new Set(["request_id", "course_id", "module_id", "mode", "message", "conversation_id"]);
type Input = {
  request_id: string;
  course_id: string;
  module_id: string;
  mode: string;
  message: string;
  conversation_id: string | null;
};

async function boundedBody(request: Request): Promise<unknown> {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0;
  let json = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.length;
      if (length > 8192) {
        await reader.cancel();
        return null;
      }
      json += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(json + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

function parseInput(value: unknown): Input | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some((key) => !fields.has(key))) return null;
  const { request_id, course_id, module_id, mode, message, conversation_id } = input;
  if (typeof request_id !== "string" || !uuid.test(request_id) ||
    typeof course_id !== "string" || !/^[A-Z0-9-]{1,40}$/.test(course_id) ||
    typeof module_id !== "string" || !/^(?:M[1-8]|P[12])$/.test(module_id) ||
    typeof mode !== "string" || !/^F0[1-6]$/.test(mode) ||
    typeof message !== "string" || !message.trim() || message.length > 500 || message.includes("\u0000") ||
    (conversation_id !== undefined && (typeof conversation_id !== "string" || !uuid.test(conversation_id)))) return null;
  return { request_id: request_id.toLowerCase(), course_id, module_id, mode, message: message.trim(),
    conversation_id: typeof conversation_id === "string" ? conversation_id.toLowerCase() : null };
}

async function hashInput(input: Input) {
  const bytes = new TextEncoder().encode(JSON.stringify(input));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (value) => value.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin");
  const cors = new Headers({ Vary: "Origin", "Cache-Control": "no-store" });
  if (origin === originAllowed) {
    cors.set("Access-Control-Allow-Origin", origin);
    cors.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    cors.set("Access-Control-Allow-Headers", "authorization, apikey, content-type, x-client-info");
    cors.set("Access-Control-Expose-Headers", "Retry-After");
  }
  function send(status: number, data: unknown, retryAfter?: number) {
    const headers = new Headers(cors);
    headers.set("Content-Type", "application/json; charset=utf-8");
    if (retryAfter !== undefined) headers.set("Retry-After", String(retryAfter));
    return new Response(JSON.stringify(data), { status, headers });
  }
  const fail = (status: number, code: string, retryAfter?: number) => send(status, { code }, retryAfter);
  if (origin !== null && origin !== originAllowed) return fail(403, "origine_interdite");
  if (request.method === "OPTIONS") {
    if (origin !== originAllowed || request.headers.get("access-control-request-method") !== "POST") {
      return fail(403, "preverification_refusee");
    }
    return new Response(null, { status: 204, headers: cors });
  }
  if (request.method !== "POST") return fail(405, "methode_interdite");
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    return fail(415, "type_invalide");
  }
  const bearer = /^Bearer ([^\s,]+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!bearer || bearer.length > 4096) return fail(401, "session_requise");
  let input: Input | null;
  try {
    input = parseInput(await boundedBody(request));
  } catch {
    return fail(400, "requete_invalide");
  }
  if (!input) return fail(400, "requete_invalide");

  const api = Deno.env.get("SUPABASE_URL");
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serverKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!api || !runtimeUrls.has(api) || !publicKey || !serverKey) return fail(503, "simulation_indisponible");

  function localFetch(path: string, init: RequestInit) {
    return fetch(api + path, { ...init, redirect: "error", signal: AbortSignal.timeout(6000) });
  }
  async function rpc(name: string, data: object) {
    const response = await localFetch("/rest/v1/rpc/" + name, {
      method: "POST", headers: { apikey: serverKey!, Authorization: `Bearer ${serverKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error("rpc");
    return response.json();
  }
  let userId: string;
  try {
    const verified = await localFetch("/auth/v1/user", {
      headers: { apikey: publicKey, Authorization: `Bearer ${bearer}` },
    });
    if (verified.status >= 500) return fail(503, "auth_indisponible");
    if (!verified.ok) return fail(401, "session_invalide");
    const user = await verified.json();
    if (typeof user.id !== "string" || !uuid.test(user.id) || user.is_anonymous || user.role !== "authenticated") {
      return fail(403, "session_non_autorisee");
    }
    userId = user.id;
  } catch {
    return fail(503, "auth_indisponible");
  }
  const params = {
    p_user: userId, p_request: input.request_id, p_course: input.course_id,
    p_module: input.module_id, p_mode: input.mode, p_conversation: input.conversation_id,
    p_hash: await hashInput(input),
  };
  function stateResponse(data: { state: string; response?: unknown }) {
    switch (data.state) {
      case "termine": return send(200, data.response);
      case "interdit": return fail(403, "contexte_interdit");
      case "contexte_invalide": return fail(400, "contexte_invalide");
      case "conflit": return fail(409, "conflit_idempotence");
      case "en_cours": return fail(409, "requete_en_cours", 1);
      case "quota": return fail(429, "quota_atteint", 60);
      default: return fail(503, "simulation_indisponible");
    }
  }
  let token: string | undefined;
  try {
    const claim = await rpc("lt_chat_claim", params);
    if (claim.state !== "reserve") return stateResponse(claim);
    token = claim.token;
    if (!token) return fail(503, "simulation_indisponible");
    const reply = validateReply(simulatedResponse(input.mode, input.message), input.mode);
    const result = await rpc("lt_chat_finish", { ...params, p_token: token, p_message: input.message, p_reply: reply });
    if (result.state !== "termine") {
      await rpc("lt_chat_release", { p_user: userId, p_request: input.request_id, p_token: token });
    }
    return stateResponse(result);
  } catch {
    if (token) {
      await rpc("lt_chat_release", { p_user: userId, p_request: input.request_id, p_token: token }).catch(() => {});
    }
    return fail(503, "simulation_indisponible");
  }
});
