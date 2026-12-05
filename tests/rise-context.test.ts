import { describe, expect, it } from "vitest";
import { readInviteToken, readRiseContext, routeWithinBase, selectAuthorizedId } from "../src/rise-context";

describe("Lien Rise 360", () => {
  it.each(["/tutor", "/tutor/"])("lit le cours et le module sur %s", (path) => {
    expect(readRiseContext(path, "?course=SIM-A&module=M3")).toEqual({
      kind: "linked", courseId: "SIM-A", moduleId: "M3",
    });
  });

  it.each([
    "?course=SIM-A",
    "?module=M3",
    "?course=SIM-A&module=M99",
    "?course=SIM-A&module=M1&module=M3",
    "?course=SIM-A&course=SIM-B&module=M3",
    "?course=https%3A%2F%2Fexample.invalid&module=M3",
  ])("rejette un contexte ambigu ou hors format (%s)", (query) => {
    expect(readRiseContext("/tutor", query)).toEqual({ kind: "invalid" });
  });

  it("ignore les paramètres étrangers sans les interpréter comme une redirection", () => {
    expect(readRiseContext("/tutor", "?course=SIM-A&module=M3&return_to=https://example.invalid")).toEqual({
      kind: "linked", courseId: "SIM-A", moduleId: "M3",
    });
    expect(readRiseContext("/", "?course=SIM-A&module=M3")).toEqual({ kind: "standard" });
    expect(readRiseContext("/tutor", "")).toEqual({ kind: "standard" });
  });

  it("sélectionne uniquement une ligne autorisée et ne substitue aucun résultat à un contexte refusé", () => {
    expect(selectAuthorizedId([{ id: "SIM-A" }], "SIM-B")).toBe("");
    expect(selectAuthorizedId([{ id: "M1" }, { id: "M3" }], "M3")).toBe("M3");
    expect(selectAuthorizedId([{ id: "M1" }], "M3")).toBe("");
    expect(selectAuthorizedId([{ id: "M1" }])).toBe("M1");
    expect(selectAuthorizedId([])).toBe("");
  });
});


describe("Liens directs sur GitHub Pages", () => {
  const base = "/learning-tutor-360/";

  it.each(["", "/"])("lit le contexte Rise et le jeton d’invitation avec le suffixe %j", (suffix) => {
    const tutor = routeWithinBase(base + "tutor" + suffix, base);
    expect(readRiseContext(tutor, "?course=SIM-01&module=M3")).toEqual({
      kind: "linked", courseId: "SIM-01", moduleId: "M3",
    });
    const invite = routeWithinBase(base + "invitation" + suffix, base);
    expect(readInviteToken(invite, "?token_hash=jeton-fictif")).toBe("jeton-fictif");
    expect(readInviteToken(tutor, "?token_hash=jeton-fictif")).toBeNull();
  });
});
