import { Box, Button, Card, Flex, Stack, Text } from "@sanity/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import type { UserViewComponent } from "sanity/structure";
import { PREVIEW_MESSAGE, PREVIEW_READY } from "@/components/insights/previewProtocol";
import { insightPath } from "@/lib/insights/paths";
import { projectArticle } from "@/lib/insights/project";
import { publishedId } from "@/lib/insights/sanity/ids";
import { sanityImage } from "@/lib/insights/sanity/images";
import { docToRecord, type InsightDoc } from "@/lib/insights/sanity/mapping";
import { loadWorkingSet, publishedPath, type WorkingSet } from "@/lib/insights/sanity/operations";
import type { PublicArticle } from "@/lib/insights/types";
import { siteConfig } from "@/lib/siteConfig";
import { useStudioEnv } from "../lib/env";
import { useInsightsEnv } from "../lib/useInsights";

const WIDTHS = [320, 390, 768, 1280];

/**
 * Private preview: the site's own /insights/preview/ page in a frame,
 * sent this revision's public projection by message. Nothing is stored
 * or cached anywhere: the preview lasts as long as this tab, and the page
 * is no-store, noindex and analytics-free.
 */
export const PreviewView: UserViewComponent = (props) => {
  const env = useInsightsEnv();
  const studioEnv = useStudioEnv();
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [width, setWidth] = useState(1280);
  const [ws, setWs] = useState<WorkingSet | null>(null);
  const doc = props.document.displayed as InsightDoc | null;
  const origin = studioEnv.previewOrigin;

  useEffect(() => {
    if (env) loadWorkingSet(env).then(setWs, () => setWs(null));
  }, [env]);

  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.origin === origin && event.data?.type === PREVIEW_READY) setReady(true);
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, [origin]);

  const message = useMemo(() => {
    if (!doc || !ws) return null;
    const { record } = docToRecord(doc, studioEnv);
    const pathOf = (id: string) => (id === record.id ? insightPath(record.slug || "draft") : publishedPath(ws, id));
    const context = {
      persons: ws.persons,
      pathOfArticle: pathOf,
      downloadAt: () => null,
      image: sanityImage,
      brand: siteConfig.name,
    };
    try {
      const article = projectArticle({ ...record, slug: record.slug || "draft", publishedAt: record.publishedAt ?? new Date().toISOString() }, context);
      const related: PublicArticle[] = record.related.flatMap((id) => {
        const legacy = ws.legacy.find((entry) => entry.id === id);
        if (legacy) return [legacy];
        const published = ws.articles.get(id)?.published;
        if (!published) return [];
        try {
          return [projectArticle(docToRecord(published, studioEnv).record, context)];
        } catch {
          return [];
        }
      });
      return { type: PREVIEW_MESSAGE, version: 1, article, related };
    } catch (error) {
      return { error: (error as Error).message };
    }
  }, [doc, ws, studioEnv]);

  useEffect(() => {
    if (!ready || !message || "error" in message) return;
    frame.current?.contentWindow?.postMessage(message, origin);
  }, [ready, message, origin]);

  return (
    <Stack gap={3} padding={3} style={{ height: "100%" }}>
      <Flex gap={2} align="center" wrap="wrap">
        {WIDTHS.map((value) => (
          <Button key={value} text={`${value}px`} mode={value === width ? "default" : "ghost"} fontSize={1} onClick={() => setWidth(value)} />
        ))}
        <Text size={1} muted>
          Draft preview from {publishedId(props.documentId) && origin}. Not published.
        </Text>
      </Flex>
      {message && "error" in message && (
        <Card padding={3} tone="critical" radius={2}>
          <Text size={1}>The preview cannot be drawn yet: {message.error}</Text>
        </Card>
      )}
      <Box flex={1} style={{ overflow: "auto", background: "#f4f4f4", minHeight: 600 }}>
        <iframe
          ref={frame}
          title="Article preview"
          src={`${origin}/insights/preview/`}
          style={{ width, height: "100%", minHeight: 1200, border: 0, display: "block", margin: "0 auto", background: "#fff" }}
          referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-same-origin"
        />
      </Box>
    </Stack>
  );
};
