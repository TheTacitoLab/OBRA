/**
 * One problem with an article, shown beside the control it belongs to.
 *
 *   error     blocks the action (import: malformed input; publish: release
 *             rule). Nothing is written.
 *   draft     the draft may be saved privately but cannot be published
 *             until this is resolved (e.g. a null that must be filled).
 *   advisory  guidance only (character length and the like).
 */
export type Severity = "error" | "draft" | "advisory";

export type Issue = {
  code: string;
  /** Package field path ("cta.after", "media[0].alt") or "body". */
  field: string;
  message: string;
  severity: Severity;
  /** 1-based line in the imported file, when known. */
  line?: number;
};

export const issue = (
  code: string,
  field: string,
  message: string,
  severity: Severity = "error",
  line?: number,
): Issue => ({ code, field, message, severity, ...(line ? { line } : {}) });

export const hasErrors = (issues: Issue[]) =>
  issues.some((entry) => entry.severity === "error");

/** Issues that stop publication: errors and unresolved draft items. */
export const blocksPublication = (issues: Issue[]) =>
  issues.some((entry) => entry.severity !== "advisory");
