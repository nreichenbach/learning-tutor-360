type Env = (name: string) => string | undefined;
type Base = { api: string; publicKey: string; serverKey: string; origins: string[] };
export type Config = Base & ({ mode: "simulation" } | {
  mode: "pilot"; course: string; openaiKey: string; model: string;
});

const localApis = new Set([
  "http://kong:8000", "http://supabase_kong_lt360-08b-local:8000", "http://127.0.0.1:55421",
]);

function httpsOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.origin === value && !url.username && !url.password;
  } catch {
    return false;
  }
}

function defaultKey(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const { default: value } = JSON.parse(raw);
    return typeof value === "string" ? value : undefined;
  } catch {
    return undefined;
  }
}

export function readConfig(env: Env): Config | null {
  const api = env("SUPABASE_URL")?.replace(/\/$/, "");
  const publicKey = defaultKey(env("SUPABASE_PUBLISHABLE_KEYS")) ?? env("SUPABASE_ANON_KEY");
  const serverKey = defaultKey(env("SUPABASE_SECRET_KEYS")) ?? env("SUPABASE_SERVICE_ROLE_KEY");
  const mode = env("LT360_MODE") ?? "simulation";
  if (!api || !publicKey || !serverKey) return null;
  if (mode === "simulation" && localApis.has(api)) {
    // Les URLs de simulation n’acceptent que les clés JWT locales existantes.
    return { api, publicKey: env("SUPABASE_ANON_KEY") ?? publicKey,
      serverKey: env("SUPABASE_SERVICE_ROLE_KEY") ?? serverKey, origins: ["http://127.0.0.1:5173"], mode };
  }
  const course = env("LT360_PILOT_COURSE_ID");
  const approvedApi = env("LT360_PILOT_SUPABASE_URL");
  const origins = (env("LT360_ALLOWED_ORIGINS") ?? "").split(",").map((origin) => origin.trim()).filter(Boolean);
  const openaiKey = env("OPENAI_API_KEY");
  const model = env("OPENAI_MODEL");
  if (mode !== "pilot" || api !== approvedApi || !httpsOrigin(api) ||
    !course || !/^[A-Z0-9-]{1,40}$/.test(course) || (course.startsWith("SIM-") && course !== "SIM-01") ||
    !origins.length || origins.some((origin) => !httpsOrigin(origin)) || !openaiKey || !model ||
    !/^[a-zA-Z0-9._:-]{1,100}$/.test(model)) return null;
  return { api, publicKey, serverKey, origins, mode, course, openaiKey, model };
}
