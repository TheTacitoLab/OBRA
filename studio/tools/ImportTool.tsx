import { UploadIcon } from "@sanity/icons/Upload";
import { Badge, Button, Card, Checkbox, Container, Flex, Grid, Heading, Select, Spinner, Stack, Tab, TabList, TabPanel, Text, TextArea } from "@sanity/ui";
import { useToast } from "@sanity/ui/toast";
import { useEffect, useState } from "react";
import { useClient, type Tool } from "sanity";
import { useRouter } from "sanity/router";
import { insightsConfig } from "@/lib/insights/config";
import type { ImportResult } from "@/lib/insights/importer";
import { isDraft, publishedId } from "@/lib/insights/sanity/ids";
import { importDraft, planReplacement, previewImport, replaceDraft, type ReplacementPlan } from "@/lib/insights/sanity/operations";
import { BodyPreview } from "../components/BodyPreview";
import { IssueList } from "../components/IssueList";
import { useOperationErrors } from "../actions/shared";
import { API_VERSION } from "../lib/env";
import { canWrite, useInsightsEnv } from "../lib/useInsights";

type Mode = "new" | "replace";

/**
 * Import: one article package (a .md file, or its whole text pasted) →
 * one private draft. Everything is shown before saving; an exact repeat
 * offers the existing draft; a replacement needs a chosen target, a
 * matching revision and a confirmed list of changes. Nothing is fetched
 * from the internet and nothing is ever published from here.
 */
function ImportTool() {
  const env = useInsightsEnv();
  const client = useClient({ apiVersion: API_VERSION });
  const router = useRouter();
  const toast = useToast();
  const fail = useOperationErrors();
  const [mode, setMode] = useState<Mode>("new");
  const [text, setText] = useState("");
  const [filename, setFilename] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [targets, setTargets] = useState<{ id: string; title: string; live: boolean }[]>([]);
  const [target, setTarget] = useState("");
  const [plan, setPlan] = useState<ReplacementPlan | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    client
      .fetch<{ _id: string; title?: string }[]>('*[_type == "insight" && !(_id in path("versions.**"))]{_id, title} | order(title asc)', {}, { perspective: "raw" })
      .then((docs) => {
        const byId = new Map<string, { id: string; title: string; live: boolean }>();
        for (const doc of docs) {
          const id = publishedId(doc._id);
          const entry = byId.get(id) ?? { id, title: doc.title || "Untitled", live: false };
          if (!isDraft(doc._id)) entry.live = true;
          byId.set(id, entry);
        }
        setTargets([...byId.values()]);
      })
      .catch(() => setTargets([]));
  }, [client]);

  const reset = () => {
    setResult(null);
    setPlan(null);
    setConfirmed(false);
  };

  const readFile = async (file: File | undefined) => {
    reset();
    if (!file) return;
    if (file.size > insightsConfig.import.maxBytes) {
      toast.push({ status: "error", title: "File too large", description: `The limit is ${insightsConfig.import.maxBytes / 1024} KiB.` });
      return;
    }
    if (!/\.(md|markdown|txt)$/i.test(file.name)) {
      toast.push({ status: "error", title: "Choose a .md file", description: "Article packages are Markdown text files." });
      return;
    }
    setFilename(file.name);
    setText(await file.text());
  };

  const check = async () => {
    if (!env) return;
    setBusy(true);
    reset();
    try {
      if (mode === "new") setResult(await previewImport(env, text));
      else {
        setResult(await previewImport(env, text, target));
        setPlan(await planReplacement(env, { text, targetArticleId: target }));
      }
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!env) return;
    setBusy(true);
    try {
      if (mode === "new") {
        const outcome = await importDraft(env, { text, filename });
        if (outcome.status === "created") {
          toast.push({ status: "success", title: "Draft created", description: "It is private until a publisher publishes it." });
          router.navigateIntent("edit", { id: outcome.articleId, type: "insight" });
        } else if (outcome.status === "duplicate") {
          toast.push({ status: "info", title: "Already imported", description: "This exact file made a draft before. Opening it." });
          router.navigateIntent("edit", { id: outcome.articleId, type: "insight" });
        } else {
          setResult({ ok: false, issues: outcome.issues, preview: outcome.preview, fingerprint: "" });
        }
      } else if (plan?.expectedRev) {
        await replaceDraft(env, { text, targetArticleId: target, expectedRev: plan.expectedRev, confirmed });
        toast.push({ status: "success", title: "Draft replaced", description: "The live version (if any) is unchanged until published." });
        router.navigateIntent("edit", { id: target, type: "insight" });
      }
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const preview = result?.preview;
  const record = result?.record;
  const duplicate = preview?.duplicateOf;
  const canSave = mode === "new" ? Boolean(result?.ok && !duplicate) : Boolean(plan?.ok && confirmed && plan.expectedRev);

  return (
    <Container width={3} padding={4}>
      <Stack gap={4}>
        <Heading size={2}>Import an article</Heading>
        <Text size={1} muted>
          Article package v1: one .md file with the details block at the top. The only result is a private draft.
        </Text>
        <TabList gap={2}>
          <Tab id="new-tab" aria-controls="new-panel" label="New draft" selected={mode === "new"} onClick={() => { setMode("new"); reset(); }} />
          <Tab id="replace-tab" aria-controls="replace-panel" label="Replace a draft" selected={mode === "replace"} onClick={() => { setMode("replace"); reset(); }} />
        </TabList>
        <TabPanel id={`${mode}-panel`} aria-labelledby={`${mode}-tab`}>
          <Stack gap={3}>
            {mode === "replace" && (
              <Stack gap={2}>
                <Text size={1} weight="medium">Article to replace</Text>
                <Select value={target} onChange={(event) => { setTarget(event.currentTarget.value); reset(); }}>
                  <option value="">Choose the article</option>
                  {targets.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.title}
                      {entry.live ? " (live: its draft is replaced, the live page is not)" : ""}
                    </option>
                  ))}
                </Select>
              </Stack>
            )}
            <Flex gap={3} align="center" wrap="wrap">
              <input type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" onChange={(event) => readFile(event.currentTarget.files?.[0])} aria-label="Choose a file" />
              {filename && <Badge>{filename}</Badge>}
            </Flex>
            <TextArea rows={12} value={text} placeholder="…or paste the whole file here, starting with ---" onChange={(event) => { setText(event.currentTarget.value); setFilename(null); reset(); }} style={{ fontFamily: "monospace" }} />
            <Flex gap={2}>
              <Button icon={UploadIcon} text={busy && !result ? "Checking…" : "Check"} disabled={busy || !text.trim() || !env || (mode === "replace" && !target)} onClick={check} />
              <Button
                text={busy && result ? "Saving…" : mode === "new" ? "Create draft" : "Replace draft"}
                tone="positive"
                disabled={busy || !canSave || !canWrite(env)}
                onClick={save}
              />
            </Flex>
          </Stack>
        </TabPanel>

        {busy && !result && <Flex justify="center"><Spinner /></Flex>}

        {duplicate && (
          <Card padding={3} radius={2} tone="caution" border>
            <Flex align="center" gap={3}>
              <Text size={1} style={{ flex: 1 }}>This exact file was imported before.</Text>
              <Button text="Open existing draft" onClick={() => router.navigateIntent("edit", { id: duplicate.articleId, type: "insight" })} />
            </Flex>
          </Card>
        )}

        {result && (
          <Stack gap={4}>
            <Heading size={1}>{result.ok ? "Ready to save" : "Problems to fix"}</Heading>
            <IssueList issues={result.issues} empty="No problems found." />
            {preview && (
              <Grid gridTemplateColumns={[1, 2]} gap={3}>
                <Fact label="Title" value={preview.title} />
                <Fact label="URL" value={preview.slug ? `/insights/${preview.slug}/` : null} />
                {record && <Fact label="Category" value={record.category} />}
                {record && <Fact label="Segment" value={`${record.sector}: ${record.segment}`} />}
                {record && <Fact label="Products and services" value={[...record.products, ...record.services].join(", ")} />}
                {record && <Fact label="Destination" value={record.destination} />}
                {record && <Fact label="Enquiry button" value={`${record.cta.label} (${record.cta.action})${record.cta.after ? ` after “${record.cta.after}”` : ""}`} />}
                <Fact label="Sections (H2)" value={preview.h2.join(" · ")} />
                <Fact label="Tables" value={preview.tables.map((table) => `${table.columns}×${table.rows}`).join(", ") || "none"} />
                <Fact label="Images to add" value={preview.missingImages.join(", ") || "none"} />
                <Fact label="Unresolved people" value={preview.unresolvedProfiles.join(", ") || "none"} />
                <Fact label="Unresolved related" value={preview.unresolvedRelated.join(", ") || "none"} />
                <Fact label="Links" value={preview.links.map((link) => `${link.href} (${link.status})`).join(", ") || "none"} />
                <Fact label="Open checks" value={String(preview.openChecks)} />
              </Grid>
            )}
            {plan && (
              <Stack gap={3}>
                <Heading size={1}>Changes to the chosen article’s draft</Heading>
                {plan.diff.length === 0 ? (
                  <Text size={1}>No differences.</Text>
                ) : (
                  plan.diff.map((change) => (
                    <Card key={change.field} padding={3} radius={2} border>
                      <Stack gap={2}>
                        <Text size={1} weight="medium">{change.field}</Text>
                        <Text size={1} muted>Before: {change.before}</Text>
                        <Text size={1}>After: {change.after}</Text>
                      </Stack>
                    </Card>
                  ))
                )}
                {plan.ok && (
                  <Flex as="label" gap={2} align="center">
                    <Checkbox checked={confirmed} onChange={(event) => setConfirmed(event.currentTarget.checked)} />
                    <Text size={1}>I have reviewed these changes.</Text>
                  </Flex>
                )}
              </Stack>
            )}
            {record && (
              <Stack gap={2}>
                <Heading size={1}>Body preview</Heading>
                <BodyPreview body={record.body} />
              </Stack>
            )}
          </Stack>
        )}
      </Stack>
    </Container>
  );
}

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <Card padding={3} radius={2} tone="transparent" border>
      <Stack gap={2}>
        <Text size={1} muted>{label}</Text>
        <Text size={1}>{value || "—"}</Text>
      </Stack>
    </Card>
  );
}

export const importTool: Tool = { name: "import", title: "Import", icon: UploadIcon, component: ImportTool };
