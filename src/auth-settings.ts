import { readAuthConfig } from "./auth-config";

export const authConfig = readAuthConfig({
  mode: import.meta.env.VITE_LT360_MODE,
  localKey: import.meta.env.VITE_LT360_LOCAL_ANON_KEY,
  pilotApi: import.meta.env.VITE_SUPABASE_URL,
  pilotKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  course: import.meta.env.VITE_LT360_PILOT_COURSE_ID,
}, window.location.origin);
