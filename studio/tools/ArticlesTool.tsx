import { AddIcon } from "@sanity/icons/Add";
import { DocumentTextIcon } from "@sanity/icons/DocumentText";
import { UploadIcon } from "@sanity/icons/Upload";
import { Badge, Box, Button, Card, Container, Flex, Grid, Heading, Select, Spinner, Stack, Text, TextInput } from "@sanity/ui";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ToolLink, useClient, type Tool } from "sanity";
import { useRouter } from "sanity/router";
import { insightPath } from "@/lib/insights/paths";
import { isDraft, publishedId } from "@/lib/insights/sanity/ids";
import { CATEGORIES } from "@/lib/insights/taxonomy";
import { usePeople } from "../lib/articles";
import { API_VERSION } from "../lib/env";
import { londonTime } from "../lib/useInsights";

type Row = {
  id: string;
  title: string;
  slug: string | null;
  category: string;
  owner: string | null;
  updatedAt: string;
  state: "Draft" | "Published" | "Changes not published" | "Withdrawn";
};

type Raw = { _id: string; _updatedAt: string; title?: string; slug?: string; category?: string; owner?: string; withdrawnAt?: string };

const STATES: Row["state"][] = ["Draft", "Changes not published", "Published", "Withdrawn"];
const AGES = [
  { label: "Any time", days: 0 },
  { label: "Last 7 days", days: 7 },
  { label: "Last 30 days", days: 30 },
  { label: "Last 90 days", days: 90 },
];

function rows(docs: Raw[], withdrawn: Set<string>): Row[] {
  const byId = new Map<string, { draft?: Raw; published?: Raw }>();
  for (const doc of docs) {
    const id = publishedId(doc._id);
    const entry = byId.get(id) ?? {};
    if (isDraft(doc._id)) entry.draft = doc;
    else entry.published = doc;
    byId.set(id, entry);
  }
  return [...byId.entries()].map(([id, { draft, published }]) => {
    const shown = (draft ?? published)!;
    const state: Row["state"] = published ? (draft ? "Changes not published" : "Published") : withdrawn.has(id) || shown.withdrawnAt ? "Withdrawn" : "Draft";
    return {
      id,
      title: shown.title || "Untitled",
      slug: shown.slug ?? null,
      category: shown.category ?? "",
      owner: shown.owner ?? null,
      updatedAt: [draft?._updatedAt, published?._updatedAt].filter(Boolean).sort().pop()!,
      state,
    };
  });
}

/** Articles: every article with search and filters; New article and Import are the main actions. */
function ArticlesTool() {
  const client = useClient({ apiVersion: API_VERSION });
  const router = useRouter();
  const people = usePeople();
  const [data, setData] = useState<Row[] | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [owner, setOwner] = useState("");
  const [state, setState] = useState("");
  const [age, setAge] = useState(0);

  const load = useCallback(() => {
    client
      .fetch<{ docs: Raw[]; withdrawn: string[] }>(
        '{"docs": *[_type == "insight" && !(_id in path("versions.**"))]{_id, _updatedAt, title, "slug": slug.current, category, "owner": editorial.owner, withdrawnAt}, "withdrawn": *[_type == "insightRoute" && kind == "withdrawn" && !(_id in path("drafts.**"))].articleId}',
        {},
        { perspective: "raw" },
      )
      .then((result) => setData(rows(result.docs, new Set(result.withdrawn))))
      .catch(() => setData([]));
  }, [client]);
  useEffect(() => {
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  const nameOf = (profileId: string | null) => (profileId ? people?.find((person) => person.profileId === profileId)?.name ?? profileId : "—");
  const shown = useMemo(() => {
    const since = age ? Date.now() - age * 86400000 : 0;
    const query = search.trim().toLowerCase();
    return (data ?? [])
      .filter((row) => !query || `${row.title} ${row.slug ?? ""}`.toLowerCase().includes(query))
      .filter((row) => !category || row.category === category)
      .filter((row) => !owner || (owner === "none" ? !row.owner : row.owner === owner))
      .filter((row) => !state || row.state === state)
      .filter((row) => !since || Date.parse(row.updatedAt) >= since)
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }, [data, search, category, owner, state, age]);

  return (
    <Container width={4} padding={4}>
      <Stack gap={4}>
        <Flex align="center" gap={3} wrap="wrap">
          <Heading size={2} style={{ flex: 1 }}>
            Articles
          </Heading>
          <Button icon={AddIcon} text="New article" tone="primary" onClick={() => router.navigateIntent("create", { type: "insight" })} />
          <ToolLink name="import">
            <Button as="span" icon={UploadIcon} text="Import" mode="ghost" />
          </ToolLink>
        </Flex>
        <Grid gridTemplateColumns={[1, 2, 5]} gap={2}>
          <TextInput placeholder="Search titles and URLs" value={search} onChange={(event) => setSearch(event.currentTarget.value)} aria-label="Search" />
          <Select value={category} onChange={(event) => setCategory(event.currentTarget.value)} aria-label="Category">
            <option value="">All categories</option>
            {CATEGORIES.map((entry) => (
              <option key={entry.key} value={entry.label}>
                {entry.label}
              </option>
            ))}
          </Select>
          <Select value={owner} onChange={(event) => setOwner(event.currentTarget.value)} aria-label="Owner">
            <option value="">Any owner</option>
            <option value="none">No owner</option>
            {(people ?? []).map((person) => (
              <option key={person.profileId} value={person.profileId}>
                {person.name}
              </option>
            ))}
          </Select>
          <Select value={state} onChange={(event) => setState(event.currentTarget.value)} aria-label="State">
            <option value="">Any state</option>
            {STATES.map((entry) => (
              <option key={entry}>{entry}</option>
            ))}
          </Select>
          <Select value={String(age)} onChange={(event) => setAge(Number(event.currentTarget.value))} aria-label="Last edit">
            {AGES.map((entry) => (
              <option key={entry.days} value={entry.days}>
                {entry.label}
              </option>
            ))}
          </Select>
        </Grid>
        {data === null ? (
          <Flex justify="center" padding={5}>
            <Spinner />
          </Flex>
        ) : shown.length === 0 ? (
          <Card padding={4} radius={2} tone="transparent" border>
            <Text size={1}>{data.length ? "No articles match these filters." : "No articles yet. Start with New article or Import."}</Text>
          </Card>
        ) : (
          <Stack gap={2}>
            <Text size={1} muted>
              {shown.length} of {data.length} · times shown in Europe/London
            </Text>
            {shown.map((row) => (
              <Card key={row.id} as="button" padding={3} radius={2} border onClick={() => router.navigateIntent("edit", { id: row.id, type: "insight" })} style={{ textAlign: "left" }}>
                <Flex align="center" gap={3}>
                  <Box>
                    <DocumentTextIcon />
                  </Box>
                  <Stack gap={2} flex={1}>
                    <Text size={1} weight="medium">
                      {row.title}
                    </Text>
                    <Text size={1} muted>
                      {[row.category || "No category", row.slug ? insightPath(row.slug) : "no URL yet", `Owner: ${nameOf(row.owner)}`].join(" · ")}
                    </Text>
                  </Stack>
                  <Badge tone={row.state === "Published" ? "positive" : row.state === "Withdrawn" ? "critical" : row.state === "Draft" ? "default" : "caution"}>{row.state}</Badge>
                  <Text size={1} muted>
                    {londonTime(row.updatedAt)}
                  </Text>
                </Flex>
              </Card>
            ))}
          </Stack>
        )}
      </Stack>
    </Container>
  );
}

export const articlesTool: Tool = { name: "articles", title: "Articles", icon: DocumentTextIcon, component: ArticlesTool };
