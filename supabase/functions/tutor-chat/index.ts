import { simulatedResponse, validateReply } from "./simulation.ts";

import { readConfig } from "./config.ts";
import { pilotReply, readPilotContext } from "./pilot.ts";
import { asRecord } from "./documentary.ts";
import { isModule } from "../_shared/routing.ts";
import type { Mode, ModuleId } from "../_shared/routing.ts";

// Surface Deno utilisée par la fonction, également vérifiée par la suite Node.
declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const fields = new Set(["request_id", "course_id", "module_id", "mode", "message", "conversation_id"]);
type Input = {
  request_id: string;
  course_id: string;
  module_id: ModuleId;
  mode: Mode;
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
    !isModule(module_id) ||
    typeof mode !== "string" || !/^F0[1-6]$/.test(mode) ||
    typeof message !== "string" || !message.trim() || message.length > 500 || message.includes("\u0000") ||
    (conversation_id !== undefined && (typeof conversation_id !== "string" || !uuid.test(conversation_id)))) return null;
  return { request_id: request_id.toLowerCase(), course_id, module_id, mode: mode as Mode, message: message.trim(),
    conversation_id: typeof conversation_id === "string" ? conversation_id.toLowerCase() : null };
}

async function hashInput(input: Input) {
  const bytes = new TextEncoder().encode(JSON.stringify(input));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (value) => value.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request: Request) => {
  const config = readConfig((name) => Deno.env.get(name));
  const origin = request.headers.get("origin");
  const allowed = origin !== null && config?.origins.includes(origin) === true;
  const cors = new Headers({ Vary: "Origin", "Cache-Control": "no-store" });
  if (allowed && origin) {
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
  if (!config) return fail(503, "configuration_indisponible");
  if (origin !== null && !allowed) return fail(403, "origine_interdite");
  if (request.method === "OPTIONS") {
    if (!allowed || request.headers.get("access-control-request-method") !== "POST") {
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

  if (config.mode === "pilot" ? input.course_id !== config.course : !input.course_id.startsWith("SIM-")) {
    return fail(403, "contexte_interdit");
  }
  const { api, publicKey, serverKey } = config;
  const serviceHeaders: Record<string, string> = serverKey.startsWith("sb_secret_") ? { apikey: serverKey }
    : { apikey: serverKey, Authorization: `Bearer ${serverKey}` };
  function apiFetch(path: string, init: RequestInit) {
    return fetch(api + path, { ...init, redirect: "error", signal: AbortSignal.timeout(5000) });
  }
  async function rpc(name: string, data: object): Promise<unknown> {
    const response = await apiFetch("/rest/v1/rpc/" + name, {
      method: "POST", headers: { ...serviceHeaders, "Content-Type": "application/json" }, body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error("rpc");
    return response.json();
  }
  async function read(table: string, query: Record<string, string>): Promise<unknown> {
    const response = await apiFetch("/rest/v1/" + table + "?" + new URLSearchParams(query), { headers: serviceHeaders });
    if (!response.ok) throw new Error("lecture");
    return response.json();
  }
  let userId: string;
  try {
    const verified = await apiFetch("/auth/v1/user", {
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
  function stateResponse(data: Record<string, unknown>) {
    switch (data.state) {
      case "termine":
        if (config?.mode === "pilot" && asRecord(data.response).simulation !== false) {
          return fail(403, "contexte_interdit");
        }
        return send(200, data.response);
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
    const claim = asRecord(await rpc("lt_chat_claim", params));
    if (claim.state !== "reserve") return stateResponse(claim);
    token = typeof claim.token === "string" && uuid.test(claim.token) ? claim.token : undefined;
    if (!token) return fail(503, "simulation_indisponible");
    let reply;
    if (config.mode === "simulation") {
      reply = validateReply(simulatedResponse(input.mode, input.message), input.mode);
    } else {
      const deadline = Date.now() + 21000;
      const context = await rpc("lt_pilot_context", {
        p_user: userId, p_course: input.course_id, p_module: input.module_id, p_mode: input.mode,
        p_conversation: input.conversation_id, p_request: input.request_id, p_token: token,
      });
      if (!context) {
        await rpc("lt_chat_release", { p_user: userId, p_request: input.request_id, p_token: token });
        return fail(403, "contexte_interdit");
      }
      reply = await pilotReply(input, userId, readPilotContext(context, input.mode), config, read, rpc, fetch, deadline);
    }
    const result = asRecord(await rpc("lt_chat_finish", { ...params, p_token: token, p_message: input.message, p_reply: reply }));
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
