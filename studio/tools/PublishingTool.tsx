import { PublishIcon } from "@sanity/icons/Publish";
import { RefreshIcon } from "@sanity/icons/Refresh";
import { Badge, Button, Card, Container, Flex, Heading, Spinner, Stack, Text } from "@sanity/ui";
import { useToast } from "@sanity/ui/toast";
import { useCallback, useEffect, useState } from "react";
import { useClient, type Tool } from "sanity";
import { newArticleId } from "@/lib/insights/sanity/ids";
import { useOperationErrors } from "../actions/shared";
import { API_VERSION } from "../lib/env";
import { canPublish, londonTime, useInsightsEnv } from "../lib/useInsights";

type Job = { _id: string; state?: string; context?: string; branch?: string; trigger?: string; createdAt?: string; publishedAt?: string; error?: string | null; url?: string };
type Activity = { _id: string; _type: string; action?: string; actorName?: string; importedByName?: string; at?: string; importedAt?: string; articleId?: string; detail?: string; filename?: string };

const TONE: Record<string, "positive" | "caution" | "critical" | "default"> = { ready: "positive", building: "caution", enqueued: "caution", processing: "caution", error: "critical" };

/**
 * Publishing: whether each publication reached the site (from Netlify's
 * deploy notifications), Retry for publishers, and the recent audit trail.
 */
function PublishingTool() {
  const env = useInsightsEnv();
  const client = useClient({ apiVersion: API_VERSION });
  const toast = useToast();
  const fail = useOperationErrors();
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    client
      .fetch<{ jobs: Job[]; activity: Activity[] }>(
        '{"jobs": *[_type == "publishJob"] | order(createdAt desc)[0...15], "activity": *[_type in ["auditEvent", "importReceipt"]] | order(coalesce(at, importedAt) desc)[0...30]}',
        {},
        { perspective: "raw" },
      )
      .then((result) => {
        setJobs(result.jobs);
        setActivity(result.activity);
      })
      .catch(() => setJobs([]));
  }, [client]);
  useEffect(() => {
    load();
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, [load]);

  const retry = async () => {
    if (!env) return;
    setBusy(true);
    try {
      await env.store.commit([
        { create: { _id: `publishRequest.${newArticleId()}`, _type: "publishRequest", requestedBy: env.actor.id, requestedByName: env.actor.name, requestedAt: new Date().toISOString(), reason: "Retry from the Publishing tool" } },
      ]);
      toast.push({ status: "success", title: "Rebuild requested", description: "A new site build starts in a moment." });
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Container width={3} padding={4}>
      <Stack gap={5}>
        <Flex align="center" gap={3}>
          <Heading size={2} style={{ flex: 1 }}>
            Publishing
          </Heading>
          <Button icon={RefreshIcon} text="Refresh" mode="ghost" onClick={load} />
          <Button icon={PublishIcon} text={busy ? "Requesting…" : "Retry publication"} tone="primary" disabled={busy || !canPublish(env)} title={canPublish(env) ? undefined : "Only publishers can request a rebuild."} onClick={retry} />
        </Flex>
        <Text size={1} muted>
          Each publish, change of URL or unpublish rebuilds the site. A failed build leaves the previous version of the site live. Times are Europe/London.
        </Text>
        {jobs === null ? (
          <Flex justify="center"><Spinner /></Flex>
        ) : jobs.length === 0 ? (
          <Card padding={4} radius={2} border tone="transparent"><Text size={1}>No site builds recorded yet.</Text></Card>
        ) : (
          <Stack gap={2}>
            {jobs.map((job) => (
              <Card key={job._id} padding={3} radius={2} border tone={job.state === "error" ? "critical" : "default"}>
                <Stack gap={2}>
                  <Flex gap={2} align="center">
                    <Badge tone={TONE[job.state ?? ""] ?? "default"}>{job.state === "ready" ? "Live" : job.state === "error" ? "Failed" : job.state ?? "?"}</Badge>
                    <Text size={1} style={{ flex: 1 }}>{job.trigger || "Site build"} · {job.context}{job.branch ? ` (${job.branch})` : ""}</Text>
                    <Text size={1} muted>{londonTime(job.publishedAt ?? job.createdAt)}</Text>
                  </Flex>
                  {job.error && <Text size={1}>{job.error}</Text>}
                </Stack>
              </Card>
            ))}
          </Stack>
        )}
        <Stack gap={3}>
          <Heading size={1}>Recent activity</Heading>
          {activity.length === 0 ? (
            <Text size={1} muted>Nothing yet.</Text>
          ) : (
            activity.map((entry) => (
              <Text key={entry._id} size={1}>
                {londonTime(entry.at ?? entry.importedAt)} · {entry._type === "importReceipt" ? `Import by ${entry.importedByName ?? "?"}${entry.filename ? ` (${entry.filename})` : ""}` : `${entry.action} by ${entry.actorName ?? "?"}`}
              </Text>
            ))
          )}
        </Stack>
      </Stack>
    </Container>
  );
}

export const publishingTool: Tool = { name: "publishing", title: "Publishing", icon: PublishIcon, component: PublishingTool };
