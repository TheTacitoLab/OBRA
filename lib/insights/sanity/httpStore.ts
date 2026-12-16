import { ConflictError, PermissionError, type ContentStore, type Doc, type Mutation } from "./store";

/**
 * ContentStore over the Content Lake's HTTP API, for server-side scripts
 * (the build's pull, backups, restore tests). The token is sent only as a
 * header and never appears in errors or logs. The Studio does not use
 * this: it runs the same operations through the signed-in person's
 * session (studio/lib/clientStore.ts).
 *
 * Endpoints (API version pinned): /data/query, /data/doc, /data/mutate on
 * https://{projectId}.api.sanity.io. A mutate request is one transaction.
 */
export const API_VERSION = "2025-02-19";

export type HttpStoreOptions = {
  projectId: string;
  dataset: string;
  token: string;
  /** Request timeout, ms. */
  timeout?: number;
  fetch?: typeof fetch;
};

const PROJECT_ID = /^[a-z0-9]{1,64}$/;
const DATASET = /^[a-z0-9][a-z0-9_-]{0,63}$/;

export function httpStore(options: HttpStoreOptions): ContentStore {
  if (!PROJECT_ID.test(options.projectId)) throw new Error("SANITY_PROJECT_ID is not a valid project ID.");
  if (!DATASET.test(options.dataset)) throw new Error("SANITY_DATASET is not a valid dataset name.");
  if (!options.token) throw new Error("A Sanity token is required.");
  const base = `https://${options.projectId}.api.sanity.io/v${API_VERSION}/data`;
  const doFetch = options.fetch ?? fetch;

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await doFetch(`${base}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${options.token}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
      signal: AbortSignal.timeout(options.timeout ?? 30_000),
    });
    if (response.ok) return (await response.json()) as T;
    const detail = await safeDetail(response);
    if (response.status === 409) throw new ConflictError(detail || "The document changed or already exists.");
    if (response.status === 401 || response.status === 403) throw new PermissionError(detail || "Not allowed.");
    throw new Error(`Content Lake request failed (${response.status})${detail ? `: ${detail}` : ""}`);
  }

  return {
    async get<T extends Doc>(id: string) {
      const body = await request<{ documents?: T[] }>(`/doc/${options.dataset}/${encodeURIComponent(id)}`);
      const doc: T | undefined = body.documents?.[0];
      return doc ?? null;
    },
    async ofType<T extends Doc>(type: string, opts?: { perspective?: "raw" | "published" }) {
      const search = new URLSearchParams({
        query: "*[_type == $type && !(_id in path('versions.**'))]",
        $type: JSON.stringify(type),
        perspective: opts?.perspective ?? "raw",
      });
      const body = await request<{ result: T[] }>(`/query/${options.dataset}?${search.toString()}`);
      return body.result ?? [];
    },
    async commit(mutations: Mutation[]) {
      if (!mutations.length) return;
      await request(`/mutate/${options.dataset}?returnIds=true&visibility=sync`, {
        method: "POST",
        body: JSON.stringify({ mutations }),
      });
    },
  };
}

/** The API's own error description, without echoing request data. */
async function safeDetail(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { description?: string } | string; message?: string };
    const text = typeof body.error === "string" ? body.error : body.error?.description ?? body.message ?? "";
    return text.slice(0, 300);
  } catch {
    return "";
  }
}

/** Configuration from the environment, or null when the CMS is not configured. */
export function storeFromEnv(env: NodeJS.ProcessEnv = process.env, tokenVariable = "SANITY_READ_TOKEN") {
  const projectId = env.SANITY_PROJECT_ID;
  const dataset = env.SANITY_DATASET;
  const token = env[tokenVariable];
  if (!projectId || !dataset || !token) return null;
  return { store: httpStore({ projectId, dataset, token }), cdn: { projectId, dataset } };
}
