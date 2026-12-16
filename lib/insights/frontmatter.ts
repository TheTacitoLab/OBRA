import {
  isAlias,
  isMap,
  isPair,
  isScalar,
  isSeq,
  LineCounter,
  parseAllDocuments,
  type Node as YamlNode,
} from "yaml";
import { insightsConfig } from "./config";
import { issue, type Issue } from "./issues";

/**
 * The package envelope: line one exactly `---`, a YAML mapping, the next
 * standalone `---`, then the Markdown body. Returns the two halves with
 * the line each starts on, or the reason the file is not a package.
 */
export type Envelope = {
  yaml: string;
  yamlStartLine: number;
  body: string;
  bodyStartLine: number;
};

export function splitEnvelope(input: string): { envelope?: Envelope; issues: Issue[] } {
  const issues: Issue[] = [];
  const text = input.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const lines = text.split("\n");
  if (lines[0] !== "---") {
    issues.push(
      issue(
        "envelope.start",
        "file",
        "Line 1 must be exactly three hyphens (---). Paste the whole file, starting with its first line, with nothing before it.",
        "error",
        1,
      ),
    );
    return { issues };
  }
  const end = lines.findIndex((line, index) => index > 0 && line === "---");
  if (end === -1) {
    issues.push(
      issue(
        "envelope.end",
        "file",
        "The details block never ends: add a line of exactly three hyphens (---) after the last field.",
        "error",
        1,
      ),
    );
    return { issues };
  }
  const yaml = lines.slice(1, end).join("\n");
  const body = lines.slice(end + 1).join("\n");
  return {
    envelope: { yaml, yamlStartLine: 2, body, bodyStartLine: end + 2 },
    issues,
  };
}

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export type ParsedYaml = {
  value: unknown;
  /** Field path → 1-based line in the file. */
  lines: Map<string, number>;
};

/**
 * YAML 1.2 core schema, read defensively: one document only; no tags,
 * anchors, aliases, merge keys or directives; plain string keys only;
 * no unsafe property names; bounded depth and size. Duplicate keys are
 * rejected by the parser itself.
 */
export function parseYaml(source: string, startLine: number): { parsed?: ParsedYaml; issues: Issue[] } {
  const issues: Issue[] = [];
  const offset = startLine - 1;
  const { maxDepth, maxYamlNodes } = insightsConfig.import;

  source.split("\n").forEach((line, index) => {
    if (line.startsWith("%")) {
      issues.push(issue("yaml.directive", "file", "YAML directives (lines starting with %) are not allowed.", "error", index + startLine));
    }
  });
  if (issues.length) return { issues };

  const lineCounter = new LineCounter();
  const documents = parseAllDocuments(source, {
    version: "1.2",
    schema: "core",
    uniqueKeys: true,
    merge: false,
    strict: true,
    prettyErrors: false,
    lineCounter,
  });
  const docs = Array.isArray(documents) ? documents : [];
  if (docs.length !== 1) {
    issues.push(
      issue(
        "yaml.documents",
        "file",
        docs.length === 0
          ? "The details block is empty."
          : "The details block holds more than one YAML document. Remove any extra --- or ... lines.",
        "error",
        startLine,
      ),
    );
    return { issues };
  }
  const doc = docs[0];
  for (const error of doc.errors) {
    const line = error.linePos?.[0]?.line ?? (error.pos ? lineCounter.linePos(error.pos[0]).line : undefined);
    const duplicate = error.code === "DUPLICATE_KEY";
    issues.push(
      issue(
        duplicate ? "yaml.duplicate-key" : "yaml.syntax",
        "file",
        duplicate
          ? "This field appears twice. Keep one."
          : `The details block is not valid YAML: ${error.message.split("\n")[0].replace(/ at line \d+, column \d+:?$/, "")}`,
        "error",
        line ? line + offset : startLine,
      ),
    );
  }
  if (issues.length) return { issues };

  const lineOf = (node: { range?: [number, number, number] | null } | null | undefined) =>
    node?.range ? lineCounter.linePos(node.range[0]).line + offset : undefined;

  const lines = new Map<string, number>();
  let count = 0;
  const walk = (node: unknown, path: string, depth: number) => {
    count += 1;
    if (count > maxYamlNodes) {
      if (count === maxYamlNodes + 1) issues.push(issue("yaml.size", "file", "The details block is too large.", "error"));
      return;
    }
    if (depth > maxDepth) {
      issues.push(issue("yaml.depth", path || "file", `Nesting is deeper than ${maxDepth} levels.`, "error", lineOf(node as YamlNode)));
      return;
    }
    if (isAlias(node)) {
      issues.push(issue("yaml.alias", path || "file", "Aliases (*name) are not allowed. Write the value out in full.", "error", lineOf(node)));
      return;
    }
    const yamlNode = node as YamlNode & { tag?: string; anchor?: string };
    if (yamlNode && typeof yamlNode === "object") {
      if (yamlNode.anchor) {
        issues.push(issue("yaml.anchor", path || "file", "Anchors (&name) are not allowed.", "error", lineOf(yamlNode)));
      }
      if (yamlNode.tag) {
        issues.push(issue("yaml.tag", path || "file", "Type tags (such as !!str) are not allowed. Use quotes for text.", "error", lineOf(yamlNode)));
      }
    }
    if (isMap(node)) {
      for (const item of node.items) {
        if (!isPair(item)) continue;
        const key = item.key;
        if (!isScalar(key) || typeof key.value !== "string" || key.tag || key.anchor) {
          issues.push(issue("yaml.key", path || "file", "Field names must be plain words.", "error", lineOf(key as YamlNode)));
          continue;
        }
        const name = key.value;
        const childPath = path ? `${path}.${name}` : name;
        if (name === "<<") {
          issues.push(issue("yaml.merge", path || "file", "Merge keys (<<) are not allowed.", "error", lineOf(key)));
          continue;
        }
        if (UNSAFE_KEYS.has(name)) {
          issues.push(issue("yaml.unsafe-key", childPath, `"${name}" is not an allowed field name.`, "error", lineOf(key)));
          continue;
        }
        lines.set(childPath, lineOf(key) ?? startLine);
        walk(item.value, childPath, depth + 1);
      }
    } else if (isSeq(node)) {
      node.items.forEach((item, index) => {
        const childPath = `${path}[${index}]`;
        const line = lineOf(item as YamlNode);
        if (line) lines.set(childPath, line);
        walk(item, childPath, depth + 1);
      });
    }
  };
  walk(doc.contents, "", 0);
  if (issues.length) return { issues };

  const value = doc.toJS({ maxAliasCount: 0 });
  return { parsed: { value, lines }, issues };
}
