type PublicConfig = {
  mode?: string; localKey?: string; pilotApi?: string; pilotKey?: string; course?: string;
};
type AuthConfig = { kind: "offline" } | { kind: "unavailable" } |
  { kind: "local"; api: string; publicKey: string } |
  { kind: "pilot"; api: string; publicKey: string; course: string };

export function readAuthConfig(env: PublicConfig, origin: string): AuthConfig {
  if (env.mode === "pilot") {
    try {
      const api = new URL(env.pilotApi ?? "");
      if (api.protocol !== "https:" || api.origin !== env.pilotApi ||
        !origin.startsWith("https://") || !env.course || !/^[A-Z0-9-]{1,40}$/.test(env.course) ||
        (env.course.startsWith("SIM-") && env.course !== "SIM-01") || !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(env.pilotKey ?? "")) {
        return { kind: "unavailable" };
      }
      return { kind: "pilot", api: api.origin, publicKey: env.pilotKey!, course: env.course };
    } catch {
      return { kind: "unavailable" };
    }
  }
  if (env.mode && env.mode !== "simulation") return { kind: "unavailable" };
  if (env.localKey && origin === "http://127.0.0.1:5173") {
    return { kind: "local", api: "http://127.0.0.1:55421", publicKey: env.localKey };
  }
  return { kind: "offline" };
}
