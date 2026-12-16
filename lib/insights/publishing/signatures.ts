import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signature checks for the two inbound webhooks. Server-side only (the
 * Netlify Functions); secrets come from the function's environment.
 */

const base64url = (buffer: Buffer) => buffer.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const sameText = (a: string, b: string) => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

export type Verdict = { ok: true } | { ok: false; reason: string };

/**
 * Sanity webhook: header `sanity-webhook-signature: t=<ms>,v1=<sig>`,
 * where sig is base64url(HMAC-SHA256(secret, "<ms>.<raw body>")). Old or
 * future-dated deliveries are refused (replay window).
 */
export function verifySanitySignature(
  rawBody: string,
  header: string | null,
  secret: string,
  now = Date.now(),
  windowMs = 5 * 60 * 1000,
): Verdict {
  if (!secret) return { ok: false, reason: "not configured" };
  const match = /^t=(\d{13}),\s*v1=([A-Za-z0-9_-]+)$/.exec(header?.trim() ?? "");
  if (!match) return { ok: false, reason: "malformed signature" };
  const timestamp = Number(match[1]);
  if (Math.abs(now - timestamp) > windowMs) return { ok: false, reason: "stale signature" };
  const expected = base64url(createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest());
  return sameText(expected, match[2]) ? { ok: true } : { ok: false, reason: "bad signature" };
}

/** For tests and local tooling: the header Sanity would send. */
export function signSanity(rawBody: string, secret: string, timestamp = Date.now()) {
  return `t=${timestamp},v1=${base64url(createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest())}`;
}

/**
 * Netlify deploy notification: header `X-Webhook-Signature` is a JWS
 * (HS256) whose payload is {"iss":"netlify","sha256":"<hex of body>"}.
 */
export function verifyNetlifySignature(rawBody: string, header: string | null, secret: string): Verdict {
  if (!secret) return { ok: false, reason: "not configured" };
  const parts = (header ?? "").split(".");
  if (parts.length !== 3) return { ok: false, reason: "malformed signature" };
  const [head, payload, signature] = parts;
  let parsedHead: { alg?: string };
  let claims: { iss?: string; sha256?: string };
  try {
    parsedHead = JSON.parse(Buffer.from(head, "base64url").toString("utf8"));
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "malformed signature" };
  }
  if (parsedHead.alg !== "HS256") return { ok: false, reason: "unexpected algorithm" };
  const expected = base64url(createHmac("sha256", secret).update(`${head}.${payload}`).digest());
  if (!sameText(expected, signature)) return { ok: false, reason: "bad signature" };
  if (claims.iss !== "netlify") return { ok: false, reason: "unexpected issuer" };
  const digest = createHash("sha256").update(rawBody).digest("hex");
  if (!claims.sha256 || !sameText(digest, claims.sha256)) return { ok: false, reason: "body does not match signature" };
  return { ok: true };
}

/** For tests: the header Netlify would send. */
export function signNetlify(rawBody: string, secret: string) {
  const head = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ iss: "netlify", sha256: createHash("sha256").update(rawBody).digest("hex") })).toString("base64url");
  return `${head}.${payload}.${base64url(createHmac("sha256", secret).update(`${head}.${payload}`).digest())}`;
}
