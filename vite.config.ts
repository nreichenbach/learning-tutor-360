import { copyFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { readAuthConfig } from "./src/auth-config";

export default defineConfig(({ mode }) => {
  if (mode === "pilot") {
    const env = loadEnv(mode, process.cwd(), "VITE_");
    const config = readAuthConfig({
      mode: env.VITE_LT360_MODE, pilotApi: env.VITE_SUPABASE_URL,
      pilotKey: env.VITE_SUPABASE_PUBLISHABLE_KEY, course: env.VITE_LT360_PILOT_COURSE_ID,
    }, "https://frontend.example.invalid");
    if (config.kind !== "pilot") throw new Error("Configuration publique du pilote incomplète ou invalide.");
  }
  return {
    plugins: [react(), tailwind(), mode === "pilot" && {
      name: "lt360-pilot-static-routes",
      transformIndexHtml: (html) => html.replace("Mode simulation</title>", "Tuteur pédagogique</title>"),
      async writeBundle({ dir }) {
        if (!dir) return;
        for (const route of ["tutor", "invitation"]) {
          const destination = join(dir, route);
          await mkdir(destination, { recursive: true });
          await copyFile(join(dir, "index.html"), join(destination, "index.html"));
        }
      },
    }],
    server: { host: "127.0.0.1", port: 5173, strictPort: true },
    preview: { host: "127.0.0.1", port: 4173, strictPort: true },
  };
});
