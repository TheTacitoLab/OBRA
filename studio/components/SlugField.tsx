import { Card, Stack, Text } from "@sanity/ui";
import { useEffect, useState } from "react";
import { useClient, useFormValue, type ObjectInputProps } from "sanity";
import { insightPath, slugMessages, slugProblem } from "@/lib/insights/paths";
import { publishedId, reservationId, routeId } from "@/lib/insights/sanity/ids";
import { API_VERSION } from "../lib/env";

type Status = { tone: "positive" | "caution" | "critical"; text: string } | null;

/**
 * The URL slug: editable until the first publication, then fixed (Change
 * URL moves a live article and keeps the old address redirecting). Shows
 * whether the address is free across live, draft, redirected and
 * withdrawn articles while typing.
 */
export function SlugField(props: ObjectInputProps) {
  const client = useClient({ apiVersion: API_VERSION });
  const id = publishedId(String(useFormValue(["_id"]) ?? ""));
  const slug = ((props.value ?? {}) as { current?: string }).current ?? "";
  const [live, setLive] = useState<string | null | undefined>(undefined);
  const [status, setStatus] = useState<Status>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    client
      .fetch<{ slug?: string } | null>('*[_id == $id][0]{"slug": slug.current}', { id }, { perspective: "raw" })
      .then((doc) => active && setLive(doc?.slug ?? null))
      .catch(() => active && setLive(null));
    return () => {
      active = false;
    };
  }, [client, id]);

  useEffect(() => {
    if (live) return;
    if (!slug) {
      setStatus(null);
      return;
    }
    const problem = slugProblem(slug);
    if (problem) {
      setStatus({ tone: "critical", text: slugMessages[problem] });
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      client
        .fetch<{ claims: { articleId: string; kind: string }[]; articles: { _id: string }[] }>(
          '{"claims": *[_id in [$route, $reservation]]{articleId, kind}, "articles": *[_type == "insight" && slug.current == $slug]{_id}}',
          { route: routeId(slug), reservation: reservationId(slug), slug },
          { perspective: "raw" },
        )
        .then((result) => {
          if (!active) return;
          const others = [
            ...result.claims.map((claim) => claim.articleId),
            ...result.articles.map((doc) => publishedId(doc._id)),
          ].filter((articleId) => articleId !== id);
          setStatus(
            others.length
              ? { tone: "critical", text: `${insightPath(slug)} is already used by another article or redirect.` }
              : { tone: "positive", text: `${insightPath(slug)} is free.` },
          );
        })
        .catch(() => active && setStatus({ tone: "caution", text: "Could not check the address just now." }));
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [client, id, live, slug]);

  if (live) {
    return (
      <Card padding={3} radius={2} tone="transparent" border>
        <Stack gap={2}>
          <Text size={1} weight="medium">
            {insightPath(live)}
          </Text>
          <Text size={1} muted>
            This article is live at this address. To move it, use Change URL in the document menu: the old address will keep working and redirect.
          </Text>
        </Stack>
      </Card>
    );
  }
  return (
    <Stack gap={2}>
      {props.renderDefault(props)}
      {status && (
        <Card padding={2} radius={2} tone={status.tone}>
          <Text size={1}>{status.text}</Text>
        </Card>
      )}
    </Stack>
  );
}
