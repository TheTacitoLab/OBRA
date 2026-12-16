import { Card, Stack, Text } from "@sanity/ui";
import type { Issue } from "@/lib/insights/issues";

const FIELD_LABELS: Record<string, string> = {
  seo_title: "SEO title",
  "editorial.review_on": "Review on",
  cta: "Enquiry button",
  "cta.after": "Enquiry button: after the section",
  "cta.label": "Enquiry button: label",
  "cta.action": "Enquiry button: action",
};

const labelOf = (field: string) => FIELD_LABELS[field] ?? field.replace(/^signoff\./, "Sign-off: ").replace(/_/g, " ");

/** Problems beside the field they belong to; errors first, then guidance. */
export function IssueList({ issues, empty = "No problems found." }: { issues: Issue[]; empty?: string }) {
  if (!issues.length) {
    return (
      <Card padding={3} radius={2} tone="positive">
        <Text size={1}>{empty}</Text>
      </Card>
    );
  }
  const order = { error: 0, draft: 1, advisory: 2 } as const;
  return (
    <Stack gap={2}>
      {[...issues]
        .sort((a, b) => order[a.severity] - order[b.severity])
        .map((entry, index) => (
          <Card key={`${entry.code}-${index}`} padding={3} radius={2} tone={entry.severity === "advisory" ? "caution" : "critical"} border>
            <Stack gap={2}>
              <Text size={1} weight="medium">
                {entry.severity === "advisory" ? "Advice" : "To fix"} · {labelOf(entry.field)}
                {entry.line ? ` · line ${entry.line}` : ""}
              </Text>
              <Text size={1}>{entry.message}</Text>
            </Stack>
          </Card>
        ))}
    </Stack>
  );
}
