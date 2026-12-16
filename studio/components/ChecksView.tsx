import { Badge, Box, Button, Card, Flex, Heading, Spinner, Stack, Text } from "@sanity/ui";
import { useCallback, useEffect, useState } from "react";
import type { UserViewComponent } from "sanity/structure";
import { articleHashes } from "@/lib/insights/hash";
import { releaseChecks } from "@/lib/insights/checks";
import type { Issue } from "@/lib/insights/issues";
import { suggestMetadata } from "@/lib/insights/importer";
import { insightPath } from "@/lib/insights/paths";
import { suggestDestinations } from "@/lib/insights/registry";
import { publishedId } from "@/lib/insights/sanity/ids";
import { docToRecord, type InsightDoc } from "@/lib/insights/sanity/mapping";
import { loadWorkingSet, releaseContext, type WorkingSet } from "@/lib/insights/sanity/operations";
import { SIGNOFFS, SIGNOFF_KEYS, productByLabel, type HashGroup } from "@/lib/insights/taxonomy";
import { IssueList } from "./IssueList";
import { useStudioEnv } from "../lib/env";
import { londonTime, useInsightsEnv } from "../lib/useInsights";

/**
 * The Checks tab: the release checks for the revision on screen, the
 * approval and its sign-offs, suggestions to choose from, and the
 * article's addresses. The same checks run in Publish and at build.
 */
export const ChecksView: UserViewComponent = (props) => {
  const env = useInsightsEnv();
  const studioEnv = useStudioEnv();
  const doc = (props.document.draft ?? props.document.published) as (InsightDoc & { _rev?: string }) | null;
  const articleId = publishedId(props.documentId);
  const [ws, setWs] = useState<WorkingSet | null>(null);
  const refresh = useCallback(() => {
    if (env) loadWorkingSet(env).then(setWs, () => setWs(null));
  }, [env]);
  useEffect(refresh, [refresh, doc?._rev]);

  if (!doc) return <Box padding={4}><Text>Nothing to check yet.</Text></Box>;
  if (!ws) return <Flex justify="center" padding={5}><Spinner /></Flex>;

  const { record, problems } = docToRecord(doc, studioEnv);
  const issues: Issue[] = [
    ...problems.map((message) => ({ code: "body.convert", field: "body", message, severity: "error" as const })),
    ...releaseChecks(record, releaseContext(ws, { cdn: studioEnv }, articleId)),
  ];
  const hashes = articleHashes(record);
  const approval = ws.approvals.get(articleId);
  const suggestions = suggestMetadata(record);
  const destinations = suggestDestinations({
    products: record.products.map((label) => productByLabel(label)?.code ?? ""),
    sector: record.sector || null,
    segment: record.segment || null,
    hasServices: record.services.length > 0,
  });
  const routes = ws.routes.filter((route) => route.articleId === articleId);
  const copy = (text: string) => navigator.clipboard?.writeText(text);

  return (
    <Box padding={4}>
      <Stack gap={5}>
        <Flex align="center" gap={3}>
          <Heading size={1}>Checks for {props.document.draft ? "the draft" : "the live version"}</Heading>
          <Button text="Refresh" mode="ghost" fontSize={1} onClick={refresh} />
        </Flex>
        <IssueList issues={issues} empty="Everything required for publication is in place." />

        <Stack gap={3}>
          <Heading size={0}>Approval</Heading>
          {!approval ? (
            <Text size={1} muted>Not approved yet. A publisher uses Approve in the document menu.</Text>
          ) : (
            <Card padding={3} radius={2} border>
              <Stack gap={3}>
                <Text size={1}>
                  Approved by {approval.approvedByName ?? approval.approvedBy}, {londonTime(approval.approvedAt)}
                </Text>
                {SIGNOFF_KEYS.map((key) => {
                  const entry = approval.signoffs.find((signoff) => signoff.key === key);
                  const fresh = entry && (SIGNOFFS[key].covers as readonly HashGroup[]).every((group) => approval.hashes[group] === hashes[group]);
                  return (
                    <Flex key={key} gap={2} align="center">
                      <Badge tone={!entry ? "caution" : fresh ? "positive" : "critical"}>{!entry ? "Needed" : fresh ? "Signed" : "Changed since"}</Badge>
                      <Text size={1}>
                        {SIGNOFFS[key].label}
                        {entry ? ` · ${entry.byName ?? entry.by}, ${londonTime(entry.at)}` : ""}
                      </Text>
                    </Flex>
                  );
                })}
              </Stack>
            </Card>
          )}
        </Stack>

        <Stack gap={3}>
          <Heading size={0}>Suggestions (choose, edit or ignore)</Heading>
          {[
            ["SEO title", suggestions.seoTitle],
            ["Description", suggestions.description],
            ["Excerpt", suggestions.excerpt],
          ].map(([label, text]) =>
            text ? (
              <Card key={label} padding={3} radius={2} border>
                <Flex gap={3} align="center">
                  <Stack gap={2} flex={1}>
                    <Text size={1} weight="medium">{label}</Text>
                    <Text size={1}>{text}</Text>
                  </Stack>
                  <Button text="Copy" mode="ghost" fontSize={1} onClick={() => copy(text)} />
                </Flex>
              </Card>
            ) : null,
          )}
          {destinations.length > 0 && (
            <Text size={1}>
              Destination pages that match the tags: {destinations.map((entry) => `${entry.label} (${entry.path})`).join(", ")}.
            </Text>
          )}
        </Stack>

        <Stack gap={3}>
          <Heading size={0}>Addresses</Heading>
          {routes.length === 0 ? (
            <Text size={1} muted>{record.slug ? `Will be ${insightPath(record.slug)} when first published.` : "No URL slug yet."}</Text>
          ) : (
            routes.map((route) => (
              <Flex key={route._id} gap={2} align="center">
                <Badge tone={route.kind === "current" ? "positive" : route.kind === "withdrawn" ? "critical" : "default"}>
                  {route.kind === "current" ? "Live" : route.kind === "previous" ? "Redirects" : "410 Gone"}
                </Badge>
                <Text size={1}>{route.path}</Text>
              </Flex>
            ))
          )}
        </Stack>
      </Stack>
    </Box>
  );
};
