import type { ModuleId, Mode, ToolContext } from "./contracts";
import { routeIntent } from "../supabase/functions/_shared/routing";
import type { Route } from "../supabase/functions/_shared/routing";
import { permitted } from "./tools";

export function routeMessage(message: string, module: ModuleId, mode: Mode, context: ToolContext, followUp = false): Route {
  if (!permitted(context)) return { intent: "refus", tools: [], module, activities: false };
  return routeIntent(message, module, mode, followUp);
}
