import { Box, Card, Heading, Stack, Text } from "@sanity/ui";
import type { BodyBlock, Inline } from "@/lib/insights/types";

const text = (spans: Inline[]) => spans.map((span) => (span.type === "text" ? span.text : span.children.map((child) => child.text).join(""))).join("");

/** A plain reading of an imported body, before anything is saved. */
export function BodyPreview({ body }: { body: BodyBlock[] }) {
  return (
    <Card padding={4} radius={2} border>
      <Stack gap={4}>
        {body.map((block, index) => {
          switch (block.type) {
            case "heading":
              return <Heading key={index} size={block.level === 2 ? 1 : 0}>{block.text}</Heading>;
            case "paragraph":
              return <Text key={index} size={1}>{text(block.children)}</Text>;
            case "quote":
              return (
                <Box key={index} paddingLeft={3} style={{ borderLeft: "3px solid currentColor" }}>
                  <Stack gap={2}>{block.paragraphs.map((paragraph, at) => <Text key={at} size={1}>{text(paragraph)}</Text>)}</Stack>
                </Box>
              );
            case "list":
              return (
                <Stack key={index} gap={2}>
                  {block.items.map((item, at) => (
                    <Text key={at} size={1}>
                      {block.ordered ? `${at + 1}.` : "•"} {text(item)}
                    </Text>
                  ))}
                </Stack>
              );
            case "table":
              return (
                <Box key={index} style={{ overflowX: "auto" }}>
                  <table style={{ borderCollapse: "collapse", fontSize: 13 }}>
                    <thead>
                      <tr>{block.header.map((cell, at) => <th key={at} scope="col" style={{ textAlign: "left", borderBottom: "1px solid #ccc", padding: 4 }}>{cell}</th>)}</tr>
                    </thead>
                    <tbody>
                      {block.rows.map((row, at) => (
                        <tr key={at}>{row.map((cell, col) => <td key={col} style={{ borderBottom: "1px solid #eee", padding: 4 }}>{cell}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </Box>
              );
            case "media":
              return (
                <Card key={index} padding={3} tone="transparent" border>
                  <Text size={1} muted>Image: {block.key}</Text>
                </Card>
              );
            default:
              return null;
          }
        })}
      </Stack>
    </Card>
  );
}
