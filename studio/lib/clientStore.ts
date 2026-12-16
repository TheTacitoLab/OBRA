import type { SanityClient } from "sanity";
import { ConflictError, PermissionError, type ContentStore, type Doc, type Mutation } from "@/lib/insights/sanity/store";

/**
 * ContentStore over the Studio's own client: every read and write runs
 * with the signed-in person's session, so the Content Lake applies their
 * role (a Contributor's write to a live document is refused there, not
 * just hidden here).
 */
export function clientStore(client: SanityClient): ContentStore {
  const query = '*[_type == $type && !(_id in path("versions.**"))]';
  return {
    async get<T extends Doc>(id: string) {
      const doc = await client.getDocument<T>(id);
      return (doc ?? null) as T | null;
    },
    async ofType<T extends Doc>(type: string, options?: { perspective?: "raw" | "published" }) {
      return client.fetch<T[]>(query, { type }, { perspective: options?.perspective ?? "raw" });
    },
    async commit(mutations: Mutation[]) {
      if (!mutations.length) return;
      try {
        // The mutation shapes are the Content Lake's own.
        await client.mutate(mutations as Parameters<SanityClient["mutate"]>[0], { visibility: "sync", returnDocuments: false });
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        const message = (error as Error).message ?? "The change was refused.";
        if (status === 409) throw new ConflictError(message);
        if (status === 401 || status === 403) throw new PermissionError(message);
        throw error;
      }
    },
  };
}
