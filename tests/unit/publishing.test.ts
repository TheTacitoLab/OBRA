/**
 * The publication webhooks: nothing happens without a valid, fresh
 * signature; a valid published change queues exactly one build; deploy
 * notifications become status documents with bounded fields.
 */
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import { deployStatusHandler, publishHandler } from "@/lib/insights/publishing/handlers";
import { signNetlify, signSanity, verifySanitySignature } from "@/lib/insights/publishing/signatures";
import { ContentLake, actors } from "../emulator/contentLake";

const env = {
  SANITY_WEBHOOK_SECRET: "test-webhook-secret",
  SANITY_DATASET: "staging",
  NETLIFY_BUILD_HOOK_URL: "https://api.netlify.com/build_hooks/0123456789abcdef01234567",
};

function hookSpy() {
  const calls: string[] = [];
  const fn = (async (url: string | URL) => {
    calls.push(String(url));
    return new Response("", { status: 200 });
  }) as typeof fetch;
  return { fn, calls };
}

const post = (body: string, headers: Record<string, string>) => new Request("https://example.test/api/insights/publish", { method: "POST", body, headers });

describe("sanity webhook", () => {
  it("matches the signature scheme of Sanity's webhook toolkit", () => {
    // t=<ms>,v1=base64url(HMAC-SHA256(secret, "<ms>.<body>"))
    const header = signSanity('{"a":1}', "s", 1700000000000);
    assert.equal(header, "t=1700000000000,v1=" + Buffer.from(createHmac("sha256", "s").update('1700000000000.{"a":1}').digest()).toString("base64url"));
    assert.deepEqual(verifySanitySignature('{"a":1}', header, "s", 1700000000000), { ok: true });
    assert.equal(verifySanitySignature('{"a":2}', header, "s", 1700000000000).ok, false);
    assert.equal(verifySanitySignature('{"a":1}', header, "s", 1700000000000 + 10 * 60 * 1000).ok, false, "replay window");
  });

  it("queues one build for a signed, published change in its own dataset", async () => {
    const { fn, calls } = hookSpy();
    const body = JSON.stringify({ _id: "abc", _type: "insight", operation: "update", dataset: "staging" });
    const response = await publishHandler(post(body, { "sanity-webhook-signature": signSanity(body, env.SANITY_WEBHOOK_SECRET) }), env, { fetch: fn });
    assert.equal(response.status, 202);
    assert.equal(calls.length, 1);
    assert.equal(new URL(calls[0]).searchParams.get("trigger_title"), "Insights: update insight");
  });

  it("refuses unsigned, wrongly signed, other-dataset and oversized requests without building", async () => {
    const { fn, calls } = hookSpy();
    const body = JSON.stringify({ _id: "abc", _type: "insight", operation: "update", dataset: "staging" });
    assert.equal((await publishHandler(post(body, {}), env, { fetch: fn })).status, 401);
    assert.equal((await publishHandler(post(body, { "sanity-webhook-signature": signSanity(body, "wrong") }), env, { fetch: fn })).status, 401);
    const other = JSON.stringify({ _id: "abc", _type: "insight", dataset: "production" });
    assert.equal((await publishHandler(post(other, { "sanity-webhook-signature": signSanity(other, env.SANITY_WEBHOOK_SECRET) }), env, { fetch: fn })).status, 400);
    const big = JSON.stringify({ pad: "x".repeat(70 * 1024) });
    assert.equal((await publishHandler(post(big, { "sanity-webhook-signature": signSanity(big, env.SANITY_WEBHOOK_SECRET) }), env, { fetch: fn })).status, 413);
    const draft = JSON.stringify({ _id: "drafts.abc", _type: "insight", dataset: "staging" });
    assert.equal((await publishHandler(post(draft, { "sanity-webhook-signature": signSanity(draft, env.SANITY_WEBHOOK_SECRET) }), env, { fetch: fn })).status, 202);
    assert.equal((await publishHandler(new Request("https://example.test/", { method: "GET" }), env, { fetch: fn })).status, 405);
    assert.equal((await publishHandler(post(body, {}), { ...env, NETLIFY_BUILD_HOOK_URL: undefined }, { fetch: fn })).status, 503);
    assert.equal(calls.length, 0);
  });
});

describe("deploy notifications", () => {
  it("records a signed notification as a publishJob with bounded fields", async () => {
    const lake = new ContentLake();
    const store = lake.storeFor(actors.publisher);
    const secret = "test-jws-secret";
    const body = JSON.stringify({ id: "0123456789abcdef01234567", state: "error", context: "branch-deploy", branch: "staging", title: "Insights: update insight", error_message: "Build failed: x".padEnd(900, "!"), created_at: "2026-12-16T10:00:00Z" });
    const ok = await deployStatusHandler(new Request("https://example.test/", { method: "POST", body, headers: { "x-webhook-signature": signNetlify(body, secret) } }), { NETLIFY_DEPLOY_WEBHOOK_SECRET: secret, SANITY_DATASET: "staging" }, store);
    assert.equal(ok.status, 200);
    const job = lake.all().find((doc) => doc._type === "publishJob")!;
    assert.equal(job._id, "publishJob.0123456789abcdef01234567");
    assert.equal(job.state, "error");
    assert.equal((job.error as string).length, 500);

    const forged = await deployStatusHandler(new Request("https://example.test/", { method: "POST", body, headers: { "x-webhook-signature": signNetlify(body, "other") } }), { NETLIFY_DEPLOY_WEBHOOK_SECRET: secret, SANITY_DATASET: "staging" }, store);
    assert.equal(forged.status, 401);
    const tampered = await deployStatusHandler(new Request("https://example.test/", { method: "POST", body: body.replace("error", "ready"), headers: { "x-webhook-signature": signNetlify(body, secret) } }), { NETLIFY_DEPLOY_WEBHOOK_SECRET: secret, SANITY_DATASET: "staging" }, store);
    assert.equal(tampered.status, 401);
  });

  it("records each deploy only in its own dataset", async () => {
    const lake = new ContentLake();
    const store = lake.storeFor(actors.publisher);
    const secret = "test-jws-secret";
    const send = (deploy: Record<string, string>, env: Record<string, string>) => {
      const body = JSON.stringify({ id: deploy.id, state: "ready", context: deploy.context, branch: deploy.branch });
      return deployStatusHandler(
        new Request("https://example.test/", { method: "POST", body, headers: { "x-webhook-signature": signNetlify(body, secret) } }),
        { NETLIFY_DEPLOY_WEBHOOK_SECRET: secret, ...env },
        store,
      );
    };
    const live = { id: "a".repeat(24), context: "production", branch: "main" };
    const staging = { id: "b".repeat(24), context: "branch-deploy", branch: "staging" };
    const preview = { id: "c".repeat(24), context: "deploy-preview", branch: "feature" };
    const production = { SANITY_DATASET: "production" };
    const stagingOnly = { SANITY_DATASET: "staging", INSIGHTS_STAGING_BRANCH: "staging" };

    assert.equal((await send(live, production)).status, 200);
    assert.equal((await send(staging, production)).status, 202);
    assert.equal((await send(preview, production)).status, 202);
    assert.equal((await send(live, stagingOnly)).status, 202);
    assert.equal((await send(staging, stagingOnly)).status, 200);
    assert.equal((await send(preview, stagingOnly)).status, 202);
    assert.equal((await send(preview, { SANITY_DATASET: "staging" })).status, 200);
    assert.equal((await send(live, { SANITY_DATASET: "live", INSIGHTS_PRODUCTION_DATASET: "live" })).status, 200);
    assert.equal((await send(live, {})).status, 503);
    const recorded = lake.all().filter((doc) => doc._type === "publishJob").map((doc) => doc.deployId).sort();
    assert.deepEqual(recorded, [live.id, staging.id, preview.id].sort());
  });
});
