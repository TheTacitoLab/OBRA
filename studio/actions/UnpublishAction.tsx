import { UnpublishIcon } from "@sanity/icons/Unpublish";
import { Button, Card, Checkbox, Flex, Spinner, Stack, Text } from "@sanity/ui";
import { useToast } from "@sanity/ui/toast";
import { useEffect, useState } from "react";
import type { DocumentActionComponent } from "sanity";
import { publishedId } from "@/lib/insights/sanity/ids";
import { planUnpublish, unpublish, type IncomingLink } from "@/lib/insights/sanity/operations";
import { canPublish, useInsightsEnv } from "../lib/useInsights";
import { useOperationErrors } from "./shared";

/**
 * Unpublish: lists the published articles that link here, then withdraws
 * the article. Its address answers 410 Gone with a way back to Insights;
 * the words stay as a private draft.
 */
export const UnpublishAction: DocumentActionComponent = (props) => {
  const env = useInsightsEnv();
  const toast = useToast();
  const fail = useOperationErrors();
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState<{ path: string; incoming: IncomingLink[] } | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const articleId = publishedId(props.id);
  const live = props.published as { _rev?: string } | null;

  useEffect(() => {
    if (!open || !env) return;
    setPlan(null);
    planUnpublish(env, articleId).then(setPlan, (error) => {
      fail(error);
      setOpen(false);
    });
  }, [open, env, articleId, fail]);

  if (!live) return null;
  const allowed = canPublish(env);
  return {
    label: "Unpublish",
    icon: UnpublishIcon,
    tone: "critical",
    disabled: !allowed,
    title: allowed ? undefined : "Only publishers can unpublish.",
    onHandle: () => {
      setConfirmed(false);
      setOpen(true);
    },
    dialog: open && {
      type: "dialog",
      header: "Unpublish this article",
      width: "medium",
      onClose: () => setOpen(false),
      content: !plan ? (
        <Flex justify="center" padding={4}>
          <Spinner />
        </Flex>
      ) : (
        <Stack gap={4}>
          <Text size={1}>
            <strong>{plan.path}</strong> will answer “410 Gone” with a link back to Insights, and leave the listings, search and sitemap with the next build. The text stays here as a private draft.
          </Text>
          {plan.incoming.length > 0 ? (
            <Card padding={3} radius={2} tone="caution" border>
              <Stack gap={3}>
                <Text size={1} weight="medium">
                  These published articles link to it. Their links will be removed from the page until you fix them:
                </Text>
                {plan.incoming.map((entry) => (
                  <Text key={entry.id} size={1}>
                    {entry.title} ({entry.path}) via {entry.via.join(" and ")}
                  </Text>
                ))}
              </Stack>
            </Card>
          ) : (
            <Text size={1} muted>
              No other published article links to it.
            </Text>
          )}
          <Flex as="label" gap={2} align="center">
            <Checkbox checked={confirmed} onChange={(event) => setConfirmed(event.currentTarget.checked)} />
            <Text size={1}>I want to take this article off the site.</Text>
          </Flex>
          <Flex gap={2} justify="flex-end">
            <Button text="Cancel" mode="ghost" onClick={() => setOpen(false)} />
            <Button
              text={busy ? "Unpublishing…" : "Unpublish"}
              tone="critical"
              disabled={!confirmed || busy || !env || !live._rev}
              onClick={async () => {
                if (!env || !live._rev) return;
                setBusy(true);
                try {
                  await unpublish(env, { articleId, expectedRev: live._rev, confirmed });
                  toast.push({ status: "success", title: "Unpublished", description: "The site updates with the next build." });
                  setOpen(false);
                } catch (error) {
                  fail(error);
                } finally {
                  setBusy(false);
                }
              }}
            />
          </Flex>
        </Stack>
      ),
    },
  };
};
UnpublishAction.action = "unpublish";
