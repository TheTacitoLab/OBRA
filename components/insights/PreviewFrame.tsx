"use client";

import { useEffect, useState } from "react";
import { publicArticleProblems } from "@/lib/insights/validate";
import type { PublicArticle } from "@/lib/insights/types";
import { Section } from "@/components/site/Section";
import { InsightArticle } from "./InsightArticle";
import { InsightGrid } from "./InsightCard";

export const PREVIEW_MESSAGE = "mbo-insights-preview";
export const PREVIEW_READY = "mbo-insights-preview-ready";

type Incoming = { type: typeof PREVIEW_MESSAGE; version: 1; article: unknown; related?: unknown };

/**
 * The private preview. This page ships empty: it holds no draft and has
 * no address that reveals one. The Studio, where the editor is signed in,
 * frames it and posts the draft's public projection; only messages from
 * the Studio's own origins are read, and each is checked against the same
 * allowlist the build uses before anything is drawn. Nothing is stored,
 * fetched or sent on: closing the tab is the end of it. The CDN marks the
 * page no-store and noindex and only lets the Studio frame it
 * (scripts/insights-postbuild.ts), and analytics never load here
 * (lib/consent.ts NO_TRACK_PATHS).
 */
export function PreviewFrame({ origins }: { origins: string[] }) {
  const [article, setArticle] = useState<PublicArticle | null>(null);
  const [related, setRelated] = useState<PublicArticle[]>([]);
  const [problems, setProblems] = useState<string[]>([]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!origins.includes(event.origin)) return;
      const data = event.data as Incoming | null;
      if (!data || data.type !== PREVIEW_MESSAGE || data.version !== 1) return;
      const found = publicArticleProblems(data.article, "draft", { preview: true });
      const extra = Array.isArray(data.related)
        ? data.related.filter((entry) => publicArticleProblems(entry, "related").length === 0)
        : [];
      setProblems(found);
      setArticle(found.length ? null : (data.article as PublicArticle));
      setRelated(extra as PublicArticle[]);
    };
    window.addEventListener("message", onMessage);
    // Tell the Studio the frame is ready for a draft.
    if (window.parent !== window) {
      for (const origin of origins) window.parent.postMessage({ type: PREVIEW_READY }, origin);
    }
    return () => window.removeEventListener("message", onMessage);
  }, [origins]);

  if (problems.length) {
    return (
      <Section tone="paper" size="large" hero>
        <div role="alert">
          <p className="type-title">This draft cannot be previewed yet.</p>
          <ul className="type-body mt-3 list-disc pl-5">
            {problems.slice(0, 8).map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      </Section>
    );
  }
  if (!article) {
    return (
      <Section tone="paper" size="large" hero>
        <p className="type-title">Private preview</p>
        <p className="type-body mt-2 text-muted">Open an article in the editor and choose Preview to see it here.</p>
      </Section>
    );
  }
  return (
    <>
      <p className="preview-banner type-meta" role="note">
        Draft preview. Not published.
      </p>
      <InsightArticle article={article} />
      {related.length > 0 && (
        <Section tone="lilac-soft" size="compact">
          <h2 className="type-display-sm">More Insights.</h2>
          <div className="mt-body">
            <InsightGrid articles={related} heading="h3" />
          </div>
        </Section>
      )}
    </>
  );
}
