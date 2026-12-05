import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { LocalAuthApp, localAuthEnabled } from "./local-auth";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Point de montage introuvable.");
createRoot(root).render(<StrictMode>{localAuthEnabled ? <LocalAuthApp /> : <App />}</StrictMode>);
