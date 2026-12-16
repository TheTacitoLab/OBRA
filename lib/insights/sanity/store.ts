/**
 * The little of the Content Lake the editorial operations need: read a
 * document, list documents of a type (drafts and published), and commit a
 * transaction atomically. The mutation shapes are the Content Lake's own
 * (create, createIfNotExists, createOrReplace, patch with ifRevisionID,
 * delete), so the HTTP store passes them straight through and the
 * in-memory emulator used by the tests implements the same semantics:
 * `create` fails if the ID exists, `ifRevisionID` fails if the document
 * changed, and a failed transaction changes nothing.
 *
 * Permissions are the Content Lake's: a Contributor can write drafts only
 * ("drafts." IDs), an Editor or Administrator can publish, a Viewer can
 * only read. The operations never re-implement that check; they rely on
 * the server refusing, and the emulator refuses in the same way.
 */

export type Doc = {
  _id: string;
  _type: string;
  _rev?: string;
  _createdAt?: string;
  _updatedAt?: string;
  [key: string]: unknown;
};

export type Mutation =
  | { create: Doc }
  | { createIfNotExists: Doc }
  | { createOrReplace: Doc }
  | { patch: { id: string; ifRevisionID?: string; set?: Record<string, unknown>; unset?: string[] } }
  | { delete: { id: string } };

export interface ContentStore {
  get<T extends Doc = Doc>(id: string): Promise<T | null>;
  /**
   * Every document of a type: published and drafts ("raw", the default),
   * or published documents only.
   */
  ofType<T extends Doc = Doc>(type: string, options?: { perspective?: "raw" | "published" }): Promise<T[]>;
  /** All or nothing. Rejects with ConflictError or PermissionError. */
  commit(mutations: Mutation[]): Promise<void>;
}

export type Role = "viewer" | "contributor" | "editor" | "administrator";
export type Actor = { id: string; name: string; role: Role };

/** The document already exists, or changed since it was read. */
export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

/** The signed-in person's role does not allow this. */
export class PermissionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermissionError";
  }
}
