"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatDisplayDate, londonDate } from "@/lib/insights/format";
import { INSIGHTS_BASE } from "@/lib/insights/paths";
import { MAX_QUERY, search, type SearchHit, type SearchIndex } from "@/lib/insights/search";

type State =
  | { kind: "idle" }
  | { kind: "loading"; query: string }
  | { kind: "error"; query: string }
  | { kind: "done"; query: string; hits: SearchHit[] };

/**
 * Results for /insights/search/?q=…, worked out in the browser from the
 * index the build wrote (public fields only). The query comes from the
 * address bar; the form above submits there as an ordinary GET. The count
 * is announced politely; nothing is sent anywhere, and the query is not
 * added to analytics.
 */
export function SearchResults({ indexPath, maxResults }: { indexPath: string; maxResults: number }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const index = useRef<Promise<SearchIndex> | null>(null);

  useEffect(() => {
    const input = document.querySelector<HTMLInputElement>("[data-search-input]");
    const form = input?.form ?? null;
    const load = () => {
      index.current ??= fetch(indexPath, { credentials: "same-origin" }).then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<SearchIndex>;
      });
      return index.current;
    };
    const run = (raw: string) => {
      const query = raw.trim().slice(0, MAX_QUERY);
      if (!query) {
        setState({ kind: "idle" });
        return;
      }
      setState({ kind: "loading", query });
      load()
        .then((data) => setState({ kind: "done", query, hits: search(data, query, maxResults) }))
        .catch(() => {
          index.current = null;
          setState({ kind: "error", query });
        });
    };
    const fromUrl = () => new URLSearchParams(window.location.search).get("q") ?? "";
    const initial = fromUrl();
    if (input) input.value = initial.slice(0, MAX_QUERY);
    run(initial);

    // Submitting stays on this page: update the address and the results
    // without a reload. Clear empties both.
    const onSubmit = (event: Event) => {
      if (!input) return;
      event.preventDefault();
      const query = input.value.trim().slice(0, MAX_QUERY);
      const url = new URL(window.location.href);
      if (query) url.searchParams.set("q", query);
      else url.searchParams.delete("q");
      window.history.pushState(null, "", url);
      run(query);
    };
    const onReset = () => {
      const url = new URL(window.location.href);
      url.searchParams.delete("q");
      window.history.pushState(null, "", url);
      run("");
      requestAnimationFrame(() => input?.focus());
    };
    const onPop = () => {
      const query = fromUrl();
      if (input) input.value = query;
      run(query);
    };
    form?.addEventListener("submit", onSubmit);
    form?.addEventListener("reset", onReset);
    window.addEventListener("popstate", onPop);
    return () => {
      form?.removeEventListener("submit", onSubmit);
      form?.removeEventListener("reset", onReset);
      window.removeEventListener("popstate", onPop);
    };
  }, [indexPath, maxResults]);

  const status =
    state.kind === "loading"
      ? "Searching…"
      : state.kind === "error"
        ? "Search could not load just now."
        : state.kind === "done"
          ? state.hits.length === 0
            ? `No articles match “${state.query}”.`
            : `${state.hits.length} ${state.hits.length === 1 ? "article matches" : "articles match"} “${state.query}”.`
          : "";

  return (
    <div className="search-results">
      <p className="type-lede search-results__status" role="status" aria-live="polite" aria-atomic="true">
        {status}
      </p>
      {state.kind === "error" && (
        <p className="type-body mt-3 text-muted">
          Try again in a moment, or <Link href={INSIGHTS_BASE} className="text-link">browse every article</Link>.
        </p>
      )}
      {state.kind === "done" && state.hits.length === 0 && (
        <p className="type-body mt-3 text-muted">
          Try a different word (“minimum order” or “MOQ”, “football shirt” or “jersey”), or{" "}
          <Link href={INSIGHTS_BASE} className="text-link">browse by topic</Link>.
        </p>
      )}
      {state.kind === "done" && state.hits.length > 0 && (
        <ol className="index-list mt-body" aria-label="Search results">
          {state.hits.map(({ doc }) => (
            <li key={doc.id}>
              <Link href={doc.path} className="index-row group block">
                <p className="type-meta flex flex-wrap items-baseline gap-x-2 text-muted">
                  <span>{doc.category}</span>
                  <span aria-hidden="true">&middot;</span>
                  <time dateTime={londonDate(doc.date)}>{formatDisplayDate(doc.date)}</time>
                </p>
                <h2 className="type-title mt-2">
                  <span className="u-wipe u-lime">{doc.title}</span>
                </h2>
                <p className="type-body mt-2 text-muted">{doc.excerpt}</p>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
