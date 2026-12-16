import { Badge, Button, Card, Flex, Stack, Text } from "@sanity/ui";
import { Autocomplete } from "@sanity/ui/autocomplete";
import { set, setIfMissing, unset, useFormValue, type ArrayOfPrimitivesInputProps } from "sanity";
import { publishedId } from "@/lib/insights/sanity/ids";
import { usePublishedArticles, type LinkableArticle } from "../lib/articles";

const MAX = 3;

/**
 * Up to three hand-picked related articles, by immutable ID. Suggestions
 * share a product or the topic; self and unpublished pieces are never
 * offered. The editor chooses; nothing is added automatically.
 */
export function RelatedInput(props: ArrayOfPrimitivesInputProps) {
  const articles = usePublishedArticles();
  const selfId = publishedId(String(useFormValue(["_id"]) ?? ""));
  const category = useFormValue(["category"]) as string | undefined;
  const products = (useFormValue(["products"]) as string[] | undefined) ?? [];
  const value = ((props.value ?? []) as string[]).filter((id) => typeof id === "string");
  const byId = new Map((articles ?? []).map((article) => [article.id, article]));
  const candidates = (articles ?? []).filter((article) => article.id !== selfId && !value.includes(article.id));
  const score = (article: LinkableArticle) =>
    article.products.filter((product) => products.includes(product)).length * 2 + (category && article.category === category ? 1 : 0);
  const suggestions = candidates.filter((article) => score(article) > 0).sort((a, b) => score(b) - score(a)).slice(0, 4);
  const add = (id: string) => {
    if (value.length >= MAX || value.includes(id)) return;
    props.onChange([setIfMissing([]), set([...value, id])]);
  };
  const remove = (id: string) => {
    const next = value.filter((entry) => entry !== id);
    props.onChange(next.length ? set(next) : unset());
  };
  const move = (index: number, delta: number) => {
    const next = [...value];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    props.onChange(set(next));
  };

  return (
    <Stack gap={3}>
      {value.length === 0 && (
        <Text size={1} muted>
          None chosen. The block is hidden when empty.
        </Text>
      )}
      {value.map((id, index) => {
        const article = byId.get(id);
        return (
          <Card key={id} padding={3} radius={2} border tone={article || articles === null ? "default" : "critical"}>
            <Flex align="center" gap={2}>
              <Stack gap={2} flex={1}>
                <Text size={1}>{article?.title ?? "Not published (remove or choose another)"}</Text>
                <Text size={1} muted>
                  {article?.path ?? id}
                </Text>
              </Stack>
              {article?.source === "legacy" && <Badge>Note</Badge>}
              <Button mode="bleed" text="Up" disabled={props.readOnly || index === 0} onClick={() => move(index, -1)} />
              <Button mode="bleed" text="Down" disabled={props.readOnly || index === value.length - 1} onClick={() => move(index, 1)} />
              <Button mode="ghost" tone="critical" text="Remove" disabled={props.readOnly} onClick={() => remove(id)} />
            </Flex>
          </Card>
        );
      })}
      {value.length < MAX && !props.readOnly && (
        <Stack gap={2}>
          <Autocomplete
            id={`${props.id}-add`}
            openButton
            placeholder={articles === null ? "Loading articles…" : "Add a related article"}
            disabled={articles === null}
            options={candidates.map((article) => ({ value: article.id, title: article.title, path: article.path }))}
            filterOption={(query, option) => `${option.title} ${option.path}`.toLowerCase().includes(query.toLowerCase())}
            renderOption={(option) => (
              <Card as="button" padding={3}>
                <Stack gap={2}>
                  <Text size={1}>{option.title}</Text>
                  <Text size={1} muted>
                    {option.path}
                  </Text>
                </Stack>
              </Card>
            )}
            onChange={(id) => id && add(id)}
          />
          {suggestions.length > 0 && (
            <Stack gap={2}>
              <Text size={1} muted>
                Suggestions (same product or topic):
              </Text>
              <Flex gap={2} wrap="wrap">
                {suggestions.map((article) => (
                  <Button key={article.id} mode="ghost" fontSize={1} text={`Add “${article.title}”`} onClick={() => add(article.id)} />
                ))}
              </Flex>
            </Stack>
          )}
        </Stack>
      )}
    </Stack>
  );
}
