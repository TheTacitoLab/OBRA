import { CheckmarkCircleIcon } from "@sanity/icons/CheckmarkCircle";
import { Button, Card, Checkbox, Flex, Spinner, Stack, Text } from "@sanity/ui";
import { useToast } from "@sanity/ui/toast";
import { useEffect, useState } from "react";
import { useClient, type DocumentActionComponent } from "sanity";
import { articleHashes } from "@/lib/insights/hash";
import { approvalId, publishedId } from "@/lib/insights/sanity/ids";
import { docToRecord, type ApprovalDoc, type InsightDoc } from "@/lib/insights/sanity/mapping";
import { approve } from "@/lib/insights/sanity/operations";
import { SIGNOFFS, SIGNOFF_KEYS, type HashGroup, type SignoffKey } from "@/lib/insights/taxonomy";
import { API_VERSION, useStudioEnv } from "../lib/env";
import { canPublish, londonTime, useInsightsEnv } from "../lib/useInsights";
import { useOperationErrors } from "./shared";

/**
 * Approve: a publisher's sign-offs on exactly the revision on screen.
 * Each sign-off is a human statement (no automated certification) and is
 * re-opened by any later change to what it covered.
 */
export const ApproveAction: DocumentActionComponent = (props) => {
  const env = useInsightsEnv();
  const studioEnv = useStudioEnv();
  const client = useClient({ apiVersion: API_VERSION });
  const toast = useToast();
  const fail = useOperationErrors();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState<ApprovalDoc | null | undefined>(undefined);
  const [chosen, setChosen] = useState<Set<SignoffKey>>(new Set());
  const articleId = publishedId(props.id);
  const doc = (props.draft ?? props.published) as (InsightDoc & { _rev?: string }) | null;

  useEffect(() => {
    if (!open) return;
    setCurrent(undefined);
    client.getDocument<ApprovalDoc>(approvalId(articleId)).then((approval) => {
      setCurrent(approval ?? null);
      if (!approval || !doc) return setChosen(new Set());
      const now = articleHashes(docToRecord(doc, studioEnv).record);
      // Pre-tick sign-offs that still hold for this revision.
      const valid = approval.signoffs.filter((entry) => (SIGNOFFS[entry.key].covers as readonly HashGroup[]).every((group) => approval.hashes[group] === now[group]));
      setChosen(new Set(valid.map((entry) => entry.key)));
    }, fail);
  }, [open, client, articleId, doc, fail, studioEnv]);

  const allowed = canPublish(env);
  return {
    label: "Approve",
    icon: CheckmarkCircleIcon,
    disabled: !doc || !allowed,
    title: !allowed ? "Only publishers can approve." : undefined,
    onHandle: () => setOpen(true),
    dialog: open && {
      type: "dialog",
      header: "Approve this revision",
      width: "medium",
      onClose: () => setOpen(false),
      content:
        current === undefined ? (
          <Flex justify="center" padding={4}>
            <Spinner />
          </Flex>
        ) : (
          <Stack gap={4}>
            <Text size={1}>
              Tick only what you have personally checked in the version on screen. Your name and the time are recorded against this exact revision; any later change to what a sign-off covers re-opens it.
            </Text>
            {current && (
              <Text size={1} muted>
                Last approved by {current.approvedByName ?? current.approvedBy}, {londonTime(current.approvedAt)}.
              </Text>
            )}
            <Card padding={3} radius={2} border>
              <Stack gap={3}>
                {SIGNOFF_KEYS.map((key) => (
                  <Flex key={key} as="label" gap={2} align="center">
                    <Checkbox
                      checked={chosen.has(key)}
                      onChange={(event) => {
                        const next = new Set(chosen);
                        if (event.currentTarget.checked) next.add(key);
                        else next.delete(key);
                        setChosen(next);
                      }}
                    />
                    <Text size={1}>{SIGNOFFS[key].label}</Text>
                  </Flex>
                ))}
              </Stack>
            </Card>
            <Flex gap={2} justify="flex-end">
              <Button text="Cancel" mode="ghost" onClick={() => setOpen(false)} />
              <Button
                text={busy ? "Saving…" : "Record approval"}
                tone="positive"
                disabled={busy || chosen.size === 0 || !env || !doc?._rev}
                onClick={async () => {
                  if (!env || !doc?._rev) return;
                  setBusy(true);
                  try {
                    const result = await approve(env, { articleId, expectedRev: doc._rev, signoffs: [...chosen] });
                    toast.push({
                      status: "success",
                      title: "Approval recorded",
                      description: result.missing.length ? `Still needed: ${result.missing.map((key) => SIGNOFFS[key].label).join(", ")}.` : "All sign-offs are in place.",
                    });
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
