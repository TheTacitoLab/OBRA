/**
 * Document IDs in the Content Lake. Deterministic IDs make reservations
 * atomic: creating a document whose ID already exists fails, so two
 * editors (or two imports) can never claim the same URL or create the
 * same draft twice.
 */
export const DRAFT_PREFIX = "drafts.";
export const isDraft = (id: string) => id.startsWith(DRAFT_PREFIX);
export const publishedId = (id: string) => (isDraft(id) ? id.slice(DRAFT_PREFIX.length) : id);
export const draftId = (id: string) => (isDraft(id) ? id : `${DRAFT_PREFIX}${id}`);

/**
 * The claim on one /insights/{slug}/ address, for its whole life: written
 * by the Publish action (Editors only), never deleted, only re-pointed.
 */
export const routeId = (slug: string) => `route.${slug}`;
/**
 * A draft's provisional claim on an address. A "drafts." ID, because a
 * Contributor (writer) can only write drafts; creating it is still atomic.
 */
export const reservationId = (slug: string) => `${DRAFT_PREFIX}route.${slug}`;
/** The verified approval of an article's current revision. */
export const approvalId = (articleId: string) => `approval.${publishedId(articleId)}`;
/**
 * One import of one exact file (its SHA-256). A "drafts." ID so a writer
 * can create it; the create is atomic, so two imports of the same file
 * cannot both succeed.
 */
export const receiptId = (fingerprint: string) => `${DRAFT_PREFIX}importReceipt.${fingerprint}`;
/** An audit entry for a publisher's action (publish, approve, URL, unpublish). */
export const auditId = (uuid: string) => `auditEvent.${uuid}`;
export const personId = (profileId: string) => `person.${profileId}`;
export const profileIdOf = (id: string) => publishedId(id).replace(/^person\./, "");
export const categoryId = (key: string) => `category.${key}`;
export const downloadId = (key: string) => `download.${key}`;
export const publishJobId = (deployId: string) => `publishJob.${deployId}`;

/** A new article ID: a random UUID (v4), never derived from content. */
export function newArticleId(random: () => string = defaultUuid): string {
  return random();
}

function defaultUuid(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  const bytes = new Uint8Array(16);
  cryptoApi.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Short random keys for array items (_key), as the Studio writes them. */
export function newKey(): string {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}
