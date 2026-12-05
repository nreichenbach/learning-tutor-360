import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { authConfig } from "./auth-settings";
import "./styles.css";

const App = lazy(() => import("./app").then(({ App }) => ({ default: App })));
const AuthApp = lazy(() => import("./local-auth").then(({ AuthApp }) => ({ default: AuthApp })));

if (authConfig.kind === "pilot") document.title = "Learning Tutor 360 — Tuteur pédagogique";
const root = document.getElementById("root");
if (!root) throw new Error("Point de montage introuvable.");
createRoot(root).render(<StrictMode>
  <Suspense fallback={<main className="shell main" role="status">Chargement du tuteur…</main>}>
    {authConfig.kind === "offline" ? <App /> : authConfig.kind === "unavailable"
      ? <main className="shell main"><h1>Tuteur indisponible</h1><p>La configuration de cet accès est incomplète.</p></main>
      : <AuthApp />}
  </Suspense>
</StrictMode>);
