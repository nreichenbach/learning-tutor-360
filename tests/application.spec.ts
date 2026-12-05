import { expect, test } from "@playwright/test";

test("session locale, clavier, citations, six modes, reprise et progression", async ({ page }) => {
  const external: string[] = [];
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== "http://127.0.0.1:4173") {
      external.push(url.origin);
      return route.abort();
    }
    return route.continue();
  });
  await page.goto("/tutor?course=IFAGE-FDF-N1&module=M3");
  await expect(page.getByText("Mode simulation")).toBeVisible();
  await expect(page.getByLabel("Étape du parcours")).toHaveValue("M3");
  const message = page.getByLabel("Votre message");
  await page.getByRole("button", { name: "Expliquez le rappel actif." }).click();
  await expect(message).toBeFocused();
  await message.press("Control+Enter");
  await expect(page.getByRole("log")).toContainText("rappel sans support");
  await page.getByText("Sources fictives (1)").click();
  await expect(page.getByText(/SIM-DOC-4/)).toBeVisible();
  for (const name of ["Réfléchir", "S’entraîner", "Vérifier les acquis", "Préparer une session", "Suivre la progression", "Comprendre"]) {
    await page.getByRole("button", { name: new RegExp(`^${name} F0`) }).click();
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  }
  await expect(page.getByRole("log")).toContainText("rappel sans support");
  await page.getByRole("button", { name: "Ma progression" }).click();
  await expect(page.getByText("candidate", { exact: true })).toBeVisible();
  await expect(page.getByText("Niveau d’aide")).toBeVisible();
  expect(external).toEqual([]);
});

test("profils sans accès aux conversations, déconnexion et vue mobile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/tutor?course=INCONNU&module=M8");
  await expect(page.getByLabel("Étape du parcours")).toHaveValue("M2");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const profile = page.getByLabel("Profil de simulation");
  await profile.selectOption("formateur");
  await expect(page.getByRole("heading", { name: "Préparer la revue pédagogique" })).toBeVisible();
  await expect(page.getByRole("log")).toHaveCount(0);
  await expect(page.getByText("Mode simulation")).toBeVisible();
  await profile.selectOption("administrateur");
  await expect(page.getByRole("heading", { name: "Diagnostic de simulation" })).toBeVisible();
  await expect(page.getByRole("log")).toHaveCount(0);
  await expect(page.getByText("Mode simulation")).toBeVisible();
  await page.getByRole("button", { name: "Fermer la session de simulation" }).click();
  await expect(page.getByRole("heading", { name: "Ouvrir une session de démonstration" })).toBeVisible();
  await page.getByRole("button", { name: "Participant" }).click();
  await expect(page.getByRole("heading", { name: "Mon tuteur pédagogique" })).toBeVisible();
});
