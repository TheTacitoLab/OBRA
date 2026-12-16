/**
 * The HTTP store speaks the Content Lake API: pinned version, token only
 * in a header, one POST per transaction, and conflicts and refusals
 * mapped to the errors the operations understand.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { httpStore } from "@/lib/insights/sanity/httpStore";
import { ConflictError, PermissionError } from "@/lib/insights/sanity/store";

type Call = { url: string; init: RequestInit };

function fakeFetch(responses: { status: number; body: unknown }[]) {
  const calls: Call[] = [];
  const fn = (async (url: string | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const next = responses.shift() ?? { status: 200, body: {} };
    return new Response(JSON.stringify(next.body), { status: next.status, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  return { fn, calls };
}

describe("http store", () => {
  it("queries with the pinned API version and an explicit perspective", async () => {
    const { fn, calls } = fakeFetch([{ status: 200, body: { result: [{ _id: "a", _type: "insight" }] } }]);
    const store = httpStore({ projectId: "abc123", dataset: "staging", token: "secret-token", fetch: fn });
    const docs = await store.ofType("insight", { perspective: "published" });
    assert.equal(docs.length, 1);
    const url = new URL(calls[0].url);
    assert.equal(url.origin, "https://abc123.api.sanity.io");
    assert.equal(url.pathname, "/v2025-02-19/data/query/staging");
    assert.equal(url.searchParams.get("$type"), '"insight"');
    assert.equal(url.searchParams.get("perspective"), "published");
    assert.ok(!calls[0].url.includes("secret-token"), "token never in the URL");
    assert.equal((calls[0].init.headers as Record<string, string>).Authorization, "Bearer secret-token");
  });

  it("sends a transaction as one mutate request and maps errors", async () => {
    const { fn, calls } = fakeFetch([
      { status: 200, body: { results: [] } },
      { status: 409, body: { error: { description: 'Document by ID "x" already exists' } } },
      { status: 403, body: { error: { description: "Insufficient permissions" } } },
      { status: 500, body: {} },
    ]);
    const store = httpStore({ projectId: "abc123", dataset: "staging", token: "secret-token", fetch: fn });
    await store.commit([{ create: { _id: "drafts.x", _type: "insight" } }, { delete: { id: "drafts.y" } }]);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].init.method, "POST");
    assert.match(calls[0].url, /\/data\/mutate\/staging\?returnIds=true&visibility=sync$/);
    assert.equal(JSON.parse(String(calls[0].init.body)).mutations.length, 2);
    await assert.rejects(store.commit([{ create: { _id: "x", _type: "insight" } }]), ConflictError);
    await assert.rejects(store.commit([{ create: { _id: "x", _type: "insight" } }]), PermissionError);
    await assert.rejects(store.commit([{ create: { _id: "x", _type: "insight" } }]), (error: Error) => !error.message.includes("secret-token"));
  });

  it("refuses malformed configuration", () => {
    assert.throws(() => httpStore({ projectId: "../evil", dataset: "staging", token: "t" }));
    assert.throws(() => httpStore({ projectId: "abc", dataset: "Staging!", token: "t" }));
    assert.throws(() => httpStore({ projectId: "abc", dataset: "staging", token: "" }));
  });
});
