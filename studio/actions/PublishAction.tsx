import { PublishIcon } from "@sanity/icons/Publish";
import { Button, Card, Checkbox, Flex, Spinner, Stack, Text } from "@sanity/ui";
import { useToast } from "@sanity/ui/toast";
import { useEffect, useState } from "react";
import type { DocumentActionComponent } from "sanity";
import { publishedId } from "@/lib/insights/sanity/ids";
import { checkPublish, publish, type PublishCheck } from "@/lib/insights/sanity/operations";
import { IssueList } from "../components/IssueList";
import { canPublish, useInsightsEnv } from "../lib/useInsights";
import { useOperationErrors } from "./shared";

/**
 * Publish: runs the release checks on exactly this revision, shows every
 * problem by field, and only then writes the live version, claims the
 * address and starts the site build. The same checks run again at build.
 */
export const PublishAction: DocumentActionComponent = (props) => {
  const env = useInsightsEnv();
  const toast = useToast();
  const fail = useOperationErrors();
  const [open, setOpen] = useState(false);
  const [check, setCheck] = useState<PublishCheck | null>(null);
  const [busy, setBusy] = useState(false);
  const [markRevised, setMarkRevised] = useState(false);
  const articleId = publishedId(props.id);
  const revision = (props.draft as { _rev?: string } | null)?._rev;

  useEffect(() => {
    if (!open || !env) return;
    setCheck(null);
    checkPublish(env, articleId).then(setCheck, (error) => {
      fail(error);
      setOpen(false);
    });
  }, [open, env, articleId, revision, fail]);

  const allowed = canPublish(env);
  return {
    label: props.published && !props.draft ? "Published" : "Publish",
    icon: PublishIcon,
    tone: "positive",
    disabled: !props.draft || !allowed || !props.ready,
    title: !allowed ? "Only publishers can publish. Ask a publisher to review it." : !props.draft ? "There are no unpublished changes." : undefined,
    onHandle: () => setOpen(true),
    dialog: open && {
      type: "dialog",
      header: "Publish this revision",
      width: "medium",
      onClose: () => setOpen(false),
      content: !check ? (
        <Flex justify="center" padding={4}>
          <Spinner />
        </Flex>
      ) : (
        <Stack gap={4}>
          <Text size={1}>
            {check.ok ? "Everything required is in place." : "Fix these before publishing. Nothing has been changed."}
          </Text>
          <IssueList issues={check.issues} empty="All release checks pass." />
          {check.ok && (
            <Card padding={3} radius={2} tone="transparent" border>
              <Stack gap={3}>
                <Text size={1}>
                  Address: <strong>{check.path}</strong>
                </Text>
                {props.published ? (
                  <Flex as="label" gap={2} align="center">
                    <Checkbox checked={markRevised} onChange={(event) => setMarkRevised(event.currentTarget.checked)} />
                    <Text size={1}>Mark as a material revision (shows an “Updated” date on the article)</Text>
                  </Flex>
                ) : (
                  <Text size={1} muted>
                    First publication: today’s date is recorded once and never changes.
                  </Text>
                )}
                <Text size={1} muted>
                  The site rebuilds after publishing; it usually takes a few minutes. Progress is under Publishing.
                </Text>
              </Stack>
            </Card>
          )}
          <Flex gap={2} justify="flex-end">
            <Button text="Cancel" mode="ghost" onClick={() => setOpen(false)} />
            <Button
              text={busy ? "Publishing…" : "Publish"}
              tone="positive"
              icon={PublishIcon}
              disabled={!check.ok || busy || !env || !revision}
              onClick={async () => {
                if (!env || !revision) return;
                setBusy(true);
                try {
                  await publish(env, { articleId, expectedRev: revision, markRevised });
                  toast.push({ status: "success", title: "Published", description: `${check.path} will update when the site build finishes.` });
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
PublishAction.action = "publish";
