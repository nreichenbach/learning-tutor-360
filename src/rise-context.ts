import { moduleIds } from "./contracts";
import type { ModuleId } from "./contracts";

export function routeWithinBase(pathname: string, base: string): string {
  return pathname.startsWith(base) ? "/" + pathname.slice(base.length).replace(/\/$/, "") : "";
}

export function readInviteToken(pathname: string, search: string): string | null {
  return pathname === "/invitation" ? new URLSearchParams(search).get("token_hash") : null;
}

export type RiseContext =
  | { kind: "standard" }
  | { kind: "invalid" }
  | { kind: "linked"; courseId: string; moduleId: ModuleId };

export function readRiseContext(pathname: string, search: string): RiseContext {
  if (pathname !== "/tutor" && pathname !== "/tutor/") return { kind: "standard" };
  const query = new URLSearchParams(search);
  const courses = query.getAll("course");
  const modules = query.getAll("module");
  if (!courses.length && !modules.length) return { kind: "standard" };
  const [courseId] = courses;
  const [moduleId] = modules;
  if (courses.length !== 1 || modules.length !== 1 || !courseId ||
    !/^[A-Z0-9-]{1,40}$/.test(courseId) || !isRiseModule(moduleId)) return { kind: "invalid" };
  return { kind: "linked", courseId, moduleId };
}

function isRiseModule(value: unknown): value is ModuleId {
  return moduleIds.some((id) => id === value);
}

// La liste fournie à cette fonction doit déjà être filtrée par Supabase et ses politiques RLS.
export function selectAuthorizedId(rows: readonly { id: string }[], requestedId?: string): string {
  if (requestedId !== undefined) return rows.some(({ id }) => id === requestedId) ? requestedId : "";
  return rows[0]?.id ?? "";
}
