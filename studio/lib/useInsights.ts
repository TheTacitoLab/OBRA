import { useMemo } from "react";
import { useClient, useCurrentUser } from "sanity";
import { legacyArticles } from "@/lib/insights/legacy";
import type { Env } from "@/lib/insights/sanity/operations";
import type { Actor, Role } from "@/lib/insights/sanity/store";
import { clientStore } from "./clientStore";
import { API_VERSION, useStudioEnv } from "./env";

const ROLE_ORDER: Role[] = ["administrator", "editor", "contributor", "viewer"];

/** The signed-in person's strongest project role, as the operations name it. */
export function roleOf(roles: { name: string }[] | undefined): Role {
  const names = new Set((roles ?? []).map((role) => role.name));
  return ROLE_ORDER.find((role) => names.has(role)) ?? "viewer";
}

const LEGACY = legacyArticles();

/** Everything an operation needs, bound to this person's session. */
export function useInsightsEnv(): Env | null {
  const client = useClient({ apiVersion: API_VERSION });
  const user = useCurrentUser();
  const { projectId, dataset } = useStudioEnv();
  return useMemo(() => {
    if (!user) return null;
    const actor: Actor = { id: user.id, name: user.name || user.email || user.id, role: roleOf(user.roles) };
    return {
      store: clientStore(client),
      actor,
      cdn: { projectId, dataset },
      legacy: LEGACY,
    };
  }, [client, user, projectId, dataset]);
}

export const canPublish = (env: Env | null) => env?.actor.role === "editor" || env?.actor.role === "administrator";
export const canWrite = (env: Env | null) => Boolean(env && env.actor.role !== "viewer");

/** Europe/London display of a stored UTC instant. */
export function londonTime(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));
}
