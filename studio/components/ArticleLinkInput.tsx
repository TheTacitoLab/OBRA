import { Card, Flex, Stack, Text } from "@sanity/ui";
import { Autocomplete } from "@sanity/ui/autocomplete";
import { set, unset, type ObjectInputProps } from "sanity";
import { usePublishedArticles } from "../lib/articles";

/**
 * The link editor: pick an Insights article (its address then follows
 * any later change of URL), or type a site path or https:// address.
 */
export function ArticleLinkInput(props: ObjectInputProps) {
  const articles = usePublishedArticles();
  const value = (props.value ?? {}) as { articleId?: string; href?: string };
  const chosen = articles?.find((article) => article.id === value.articleId);
  return (
    <Stack gap={3}>
      <Stack gap={2}>
        <Text size={1} weight="medium">
          Link to an article
        </Text>
        <Autocomplete
          id={`${props.id}-article`}
          openButton
          placeholder={articles === null ? "Loading articles…" : "Search published articles"}
          disabled={props.readOnly || articles === null}
          options={(articles ?? []).map((article) => ({ value: article.id, title: article.title, path: article.path }))}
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
          renderValue={(id) => articles?.find((article) => article.id === id)?.title ?? ""}
          value={value.articleId ?? ""}
          onChange={(id) => {
            const article = articles?.find((entry) => entry.id === id);
            if (!article) return;
            props.onChange([set(article.id, ["articleId"]), set(article.path, ["href"])]);
          }}
        />
        {value.articleId && (
          <Flex gap={2} align="center">
            <Text size={1} muted>
              {chosen ? `Links to ${chosen.path}` : "The linked article is not published; choose another or remove the link."}
            </Text>
            <Text size={1}>
              <a href="#" onClick={(event) => { event.preventDefault(); props.onChange(unset(["articleId"])); }}>
                Use an address instead
              </a>
            </Text>
          </Flex>
        )}
      </Stack>
      {!value.articleId && props.renderDefault(props)}
    </Stack>
  );
}
