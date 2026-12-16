import { EditIcon } from "@sanity/icons/Edit";
import { Button, Card, Checkbox, Flex, Stack, Text, TextInput } from "@sanity/ui";
import { useToast } from "@sanity/ui/toast";
import { useEffect, useState } from "react";
import type { DocumentActionComponent } from "sanity";
import { insightPath } from "@/lib/insights/paths";
import { publishedId } from "@/lib/insights/sanity/ids";
import { changeUrl, planUrlChange, type UrlChangePlan } from "@/lib/insights/sanity/operations";
import { canPublish, useInsightsEnv } from "../lib/useInsights";
import { useOperationErrors } from "./shared";

/**
 * Change URL for a live article: shows the old and new address, asks for
 * confirmation, then moves the article in one transaction. Every earlier
 * address redirects straight to the new one (no chains).
 */
export const ChangeUrlAction: DocumentActionComponent = (props) => {
  const env = useInsightsEnv();
  const toast = useToast();
  const fail = useOperationErrors();
  const [open, setOpen] = useState(false);
  const [slug, setSlug] = useState("");
  const [plan, setPlan] = useState<UrlChangePlan | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const articleId = publishedId(props.id);
  const live = props.published as { _rev?: string; slug?: { current?: string } } | null;

  useEffect(() => {
    if (!open || !env || !slug) {
      setPlan(null);
      return;
    }
    const timer = setTimeout(() => planUrlChange(env, articleId, slug).then(setPlan, fail), 300);
    return () => clearTimeout(timer);
  }, [open, env, articleId, slug, fail]);

  if (!live) return null;
  const allowed = canPublish(env);
  return {
    label: "Change URL",
    icon: EditIcon,
    disabled: !allowed,
    title: allowed ? undefined : "Only publishers can change a live article's address.",
    onHandle: () => {
      setSlug(live.slug?.current ?? "");
      setConfirmed(false);
      setOpen(true);
    },
    dialog: open && {
      type: "dialog",
      header: "Change the article's URL",
      width: "medium",
      onClose: () => setOpen(false),
      content: (
        <Stack gap={4}>
          <Text size={1}>
            Current address: <strong>{insightPath(live.slug?.current ?? "")}</strong>
          </Text>
          <Stack gap={2}>
            <Text size={1} weight="medium">
              New URL slug
            </Text>
            <TextInput value={slug} onChange={(event) => { setSlug(event.currentTarget.value.trim().toLowerCase()); setConfirmed(false); }} />
          </Stack>
          {plan && !plan.ok && (
            <Card padding={3} radius={2} tone="critical">
              <Text size={1}>{plan.error}</Text>
            </Card>
          )}
          {plan?.ok && (
            <Card padding={3} radius={2} tone="caution" border>
              <Stack gap={3}>
                <Text size={1}>
                  Old: <strong>{plan.from}</strong>
                </Text>
                <Text size={1}>
                  New: <strong>{plan.to}</strong>
                </Text>
                <Text size={1}>
                  The old address, and any earlier ones, will redirect permanently (301) straight to the new address. Links inside other articles follow automatically. The change goes live with the next site build.
                </Text>
                <Flex as="label" gap={2} align="center">
                  <Checkbox checked={confirmed} onChange={(event) => setConfirmed(event.currentTarget.checked)} />
                  <Text size={1}>I want to move this article to the new address.</Text>
                </Flex>
              </Stack>
            </Card>
          )}
          <Flex gap={2} justify="flex-end">
            <Button text="Cancel" mode="ghost" onClick={() => setOpen(false)} />
            <Button
              text={busy ? "Changing…" : "Change URL"}
              tone="caution"
              disabled={!plan?.ok || !confirmed || busy || !env || !live._rev}
              onClick={async () => {
                if (!env || !live._rev) return;
                setBusy(true);
                try {
                  const result = await changeUrl(env, { articleId, newSlug: slug, expectedRev: live._rev, confirmed });
                  toast.push({ status: "success", title: "URL changed", description: `${result.from} now redirects to ${result.to}.` });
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
