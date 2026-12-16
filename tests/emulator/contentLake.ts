import { randomBytes } from "node:crypto";
import {
  ConflictError,
  PermissionError,
  type Actor,
  type ContentStore,
  type Doc,
  type Mutation,
} from "@/lib/insights/sanity/store";

/**
 * An in-memory stand-in for the Content Lake, for tests only: the same
 * transaction semantics the operations rely on (all-or-nothing, `create`
 * fails on an existing ID, `ifRevisionID` fails on a changed document,
 * mutations applied in order) and the same role rule (a Contributor can
 * write "drafts." IDs only; a Viewer cannot write). It is a test double,
 * not a second CMS adapter; nothing in the site uses it.
 */
export class ContentLake {
  private docs = new Map<string, Doc>();
  /** Every committed transaction, newest last (like the history API). */
  readonly log: { actor: string; at: string; mutations: Mutation[] }[] = [];
  private clock = Date.parse("2026-12-16T09:00:00.000Z");

  /** Seed documents directly (fixtures), bypassing permissions. */
  seed(docs: Doc[]) {
    for (const doc of docs) this.docs.set(doc._id, { ...structuredClone(doc), _rev: rev(), _createdAt: this.stamp(), _updatedAt: this.stamp() });
  }

  all(): Doc[] {
    return [...this.docs.values()].map((doc) => structuredClone(doc));
  }

  storeFor(actor: Actor, options: { yieldOnRead?: boolean } = {}): ContentStore {
    const pause = () => (options.yieldOnRead ? new Promise<void>((resolve) => setImmediate(resolve)) : Promise.resolve());
    return {
      get: async <T extends Doc>(id: string) => {
        await pause();
        const doc = this.docs.get(id);
        return (doc ? structuredClone(doc) : null) as T | null;
      },
      ofType: async <T extends Doc>(type: string, opts?: { perspective?: "raw" | "published" }) => {
        await pause();
        return [...this.docs.values()]
          .filter((doc) => doc._type === type)
          .filter((doc) => opts?.perspective !== "published" || (!doc._id.startsWith("drafts.") && !doc._id.startsWith("versions.")))
          .map((doc) => structuredClone(doc)) as T[];
      },
      commit: async (mutations: Mutation[]) => {
        await pause();
        this.commit(actor, mutations);
      },
    };
  }

  private stamp() {
    this.clock += 1000;
    return new Date(this.clock).toISOString();
  }

  private commit(actor: Actor, mutations: Mutation[]) {
    if (actor.role === "viewer") throw new PermissionError("Viewers cannot write.");
    const next = new Map(this.docs);
    const touched = new Set<string>();
    const at = this.stamp();
    const writable = (id: string) => {
      if (actor.role === "contributor" && !id.startsWith("drafts.")) {
        throw new PermissionError(`Contributors can only write drafts (tried ${id}).`);
      }
    };
    for (const mutation of mutations) {
      if ("create" in mutation) {
        const doc = mutation.create;
        writable(doc._id);
        if (next.has(doc._id)) throw new ConflictError(`Document by ID "${doc._id}" already exists`);
        next.set(doc._id, { ...structuredClone(doc), _createdAt: at });
        touched.add(doc._id);
      } else if ("createIfNotExists" in mutation) {
        const doc = mutation.createIfNotExists;
        writable(doc._id);
        if (!next.has(doc._id)) {
          next.set(doc._id, { ...structuredClone(doc), _createdAt: at });
          touched.add(doc._id);
        }
      } else if ("createOrReplace" in mutation) {
        const doc = mutation.createOrReplace;
        writable(doc._id);
        const existing = next.get(doc._id);
        next.set(doc._id, { ...structuredClone(doc), _createdAt: existing?._createdAt ?? at });
        touched.add(doc._id);
      } else if ("patch" in mutation) {
        const { id, ifRevisionID, set, unset } = mutation.patch;
        writable(id);
        const existing = next.get(id);
        if (!existing) throw new ConflictError(`Document "${id}" not found`);
        if (ifRevisionID !== undefined && existing._rev !== ifRevisionID) {
          throw new ConflictError(`Document "${id}" has unexpected revision ID ("${existing._rev}"), expected "${ifRevisionID}"`);
        }
        const doc = structuredClone(existing);
        for (const [path, value] of Object.entries(set ?? {})) setPath(doc, path, structuredClone(value));
        for (const path of unset ?? []) unsetPath(doc, path);
        next.set(id, doc);
        touched.add(id);
      } else if ("delete" in mutation) {
        writable(mutation.delete.id);
        next.delete(mutation.delete.id);
        touched.delete(mutation.delete.id);
      }
    }
    for (const id of touched) {
      const doc = next.get(id);
      if (doc) next.set(id, { ...doc, _rev: rev(), _updatedAt: at });
    }
    this.docs = next;
    this.log.push({ actor: actor.id, at, mutations: structuredClone(mutations) });
  }
}

const rev = () => randomBytes(8).toString("hex");

function setPath(doc: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split(".");
  let node = doc;
  for (const part of parts.slice(0, -1)) {
    if (typeof node[part] !== "object" || node[part] === null) node[part] = {};
    node = node[part] as Record<string, unknown>;
  }
  node[parts[parts.length - 1]] = value;
}

function unsetPath(doc: Record<string, unknown>, path: string) {
  const parts = path.split(".");
  let node: Record<string, unknown> | undefined = doc;
  for (const part of parts.slice(0, -1)) node = node?.[part] as Record<string, unknown> | undefined;
  if (node) delete node[parts[parts.length - 1]];
}

export const actors = {
  writer: { id: "user-writer", name: "Test Writer", role: "contributor" },
  publisher: { id: "user-publisher", name: "Test Publisher", role: "editor" },
  admin: { id: "user-admin", name: "Test Admin", role: "administrator" },
  viewer: { id: "user-viewer", name: "Test Viewer", role: "viewer" },
} satisfies Record<string, Actor>;
