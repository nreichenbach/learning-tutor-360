import { describe, expect, it, vi } from "vitest";
import { readAuthConfig } from "../src/auth-config";
import { readConfig } from "../supabase/functions/tutor-chat/config";
import { pilotReply, readPilotContext } from "../supabase/functions/tutor-chat/pilot";
import type { Mode } from "../supabase/functions/_shared/routing";

const api = "https://banc.example.invalid";
const ui = "https://tuteur.example.invalid";
const provider = { openaiKey: "factice", model: "modele-factice" };
const env = {
  LT360_MODE: "pilot", SUPABASE_URL: api, LT360_PILOT_SUPABASE_URL: api, SUPABASE_ANON_KEY: "factice",
  SUPABASE_SERVICE_ROLE_KEY: "factice", LT360_PILOT_COURSE_ID: "ATELIER-TEST", LT360_ALLOWED_ORIGINS: ui,
  OPENAI_API_KEY: provider.openaiKey, OPENAI_MODEL: provider.model,
};
const context = (mode: Mode = "F01") => readPilotContext({
  instructions: "Instructions inventées pour les tests.",
  vector_store_id: "vs_fixture",
  strategy_config: { modes: { [mode]: ["SP01"] }, strategies: [{ id: "SP01", nom: "Exemple" }] },
  history: [{ role: "user", content: "Mon courriel est fictif@example.invalid." }],
}, mode);
const fixture = { course_id: "ATELIER-TEST", module_id: "M3" as const, mode: "F01" as const };
const searchResult = { data: [{ file_id: "file-fixture", content: [{ type: "text", text: "Extrait fictif." }] }] };
const citation = { id: "DOC-FICTIF", title: "Exemple vérifié", location: "Fiche de test" };
const providerReply = (sources: string[]) => ({
  status: "completed", output: [{ type: "message", role: "assistant", content: [{ type: "output_text",
    text: JSON.stringify({ reponse: "Voici un exemple.", strategies: ["SP01"], citations: sources,
      orientation_humaine: false, raison_orientation: null }) }] }],
});
const read = vi.fn(async () => { throw new Error("lecture inattendue"); });

describe("Garde-fous de configuration", () => {
  it("la simulation est locale et le pilote dépend de la cible et de l’origine exactes", () => {
    expect(readConfig((key) => ({ ...env, LT360_MODE: "simulation" })[key as keyof typeof env])).toBeNull();
    expect(readConfig((key) => env[key as keyof typeof env])).toMatchObject({ mode: "pilot", api, origins: [ui] });
    for (const overrides of [{ LT360_ALLOWED_ORIGINS: "*" }, { LT360_PILOT_SUPABASE_URL: "https://autre.example.invalid" },
      { LT360_PILOT_COURSE_ID: "SIM-A" }, { OPENAI_MODEL: "" }]) {
      expect(readConfig((key) => ({ ...env, ...overrides })[key as keyof typeof env])).toBeNull();
    }
  });

  it("autorise SIM-01 comme unique exception au préfixe réservé", () => {
    const pilotEnv = { ...env, LT360_PILOT_COURSE_ID: "SIM-01" };
    expect(readConfig((key) => pilotEnv[key as keyof typeof pilotEnv])).toMatchObject({ mode: "pilot", course: "SIM-01" });
    const config = { mode: "pilot", pilotApi: api, course: "SIM-01", pilotKey: "sb_publishable_factice" };
    expect(readAuthConfig(config, ui)).toMatchObject({ kind: "pilot", course: "SIM-01" });
    expect(readAuthConfig({ ...config, course: "SIM-A" }, ui)).toEqual({ kind: "unavailable" });
  });

  it("un frontend pilote incomplet reste indisponible et n’accepte qu’une clé publique", () => {
    expect(readAuthConfig({}, "http://127.0.0.1:5173")).toEqual({ kind: "offline" });
    expect(readAuthConfig({ mode: "pilot", pilotApi: api, course: "ATELIER-TEST", pilotKey: "sb_secret_factice" }, ui)).toEqual({ kind: "unavailable" });
    expect(readAuthConfig({ mode: "pilot", pilotApi: api, course: "ATELIER-TEST", pilotKey: "sb_publishable_factice" }, ui))
      .toEqual({ kind: "pilot", api, publicKey: "sb_publishable_factice", course: "ATELIER-TEST" });
  });

  it("refuse un contexte dépourvu de stratégie effectivement configurée", () => {
    expect(() => readPilotContext({ instructions: "Test", vector_store_id: "vs_fixture",
      strategy_config: { modes: { F01: ["SP01"] }, strategies: [] }, history: [] }, "F01")).toThrow();
  });
});

describe("Pilote sans réseau", () => {
  it("produit un inventaire structuré à partir de la base sans appeler le fournisseur", async () => {
    const catalogue = vi.fn(async () => [{ id: "M3", title: "Module fictif", minutes: 45, modality: "atelier" }]);
    const fetcher = vi.fn<typeof fetch>();
    const reply = await pilotReply({ ...fixture, message: "Quelle est la durée du module M3 ?" }, "utilisateur", context(),
      provider, catalogue, vi.fn(), fetcher);
    expect(catalogue).toHaveBeenCalledWith("modules", expect.objectContaining({ course_id: "eq.ATELIER-TEST", id: "eq.M3" }));
    expect(reply.lines[0]).toContain("45 min");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("n’envoie au modèle que des extraits vérifiés et résout les citations côté serveur", async () => {
    const rpc = vi.fn(async () => [citation]);
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(searchResult))
      .mockResolvedValueOnce(Response.json(providerReply([citation.id])));
    const reply = await pilotReply({ ...fixture, message: "Expliquez le rappel actif." }, "utilisateur", context(), provider, read, rpc, fetcher);
    expect(fetcher.mock.calls[0]?.[0]).toBe("https://api.openai.com/v1/vector_stores/vs_fixture/search");
    expect(rpc).toHaveBeenCalledWith("lt_pilot_source", { p_file: "file-fixture", p_course: fixture.course_id });
    expect(fetcher.mock.calls[1]?.[0]).toBe("https://api.openai.com/v1/responses");
    const request = JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body));
    expect(request.instructions).toContain("courts paragraphes");
    expect(request.instructions).toContain("puces Markdown");
    expect(request.instructions).toContain("**gras**");
    expect(request.store).toBe(false);
    expect(request.input).not.toContain("fictif@example.invalid");
    expect(reply.sources).toEqual([citation]);
  });

  it("interrompt le chemin documentaire si un fichier est absent ou ambigu", async () => {
    for (const entries of [[], [citation, citation]]) {
      const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json(searchResult));
      const reply = await pilotReply({ ...fixture, message: "Expliquez le rappel actif." }, "utilisateur", context(),
        provider, read, vi.fn(async () => entries), fetcher);
      expect(fetcher).toHaveBeenCalledTimes(1);
      expect(reply.reponse).toContain("passages approuvés");
      expect(reply.sources).toEqual([]);
    }
  });

  it("refuse une citation inventée et renvoie une limite explicite", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(searchResult))
      .mockResolvedValueOnce(Response.json(providerReply(["INVENTÉ"])));
    const reply = await pilotReply({ ...fixture, message: "Expliquez le rappel actif." }, "utilisateur", context(),
      provider, read, vi.fn(async () => [citation]), fetcher);
    expect(reply.reponse).toContain("passages approuvés");
    expect(reply.sources).toEqual([]);
  });

  it("ne transmet pas une demande protégée ni une règle officielle au fournisseur", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const reply = await pilotReply({ ...fixture, message: "Quel est le seuil officiel FO-004 ?" }, "utilisateur", context(),
      provider, read, vi.fn(), fetcher);
    expect(reply.orientation_humaine).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("fait remonter une indisponibilité si le fournisseur échoue hors recherche", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 503 }));
    await expect(pilotReply({ ...fixture, message: "Aidez-moi à raisonner." }, "utilisateur", context(),
      provider, read, vi.fn(), fetcher)).rejects.toThrow("génération_indisponible");
  });
});
