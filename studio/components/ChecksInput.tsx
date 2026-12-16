import { Badge, Button, Card, Flex, Stack, Text, TextInput } from "@sanity/ui";
import { useMemo, useState } from "react";
import { insert, set, setIfMissing, unset, useCurrentUser, useFormValue, type ArrayOfObjectsInputProps } from "sanity";
import { articleHashes } from "@/lib/insights/hash";
import { newKey } from "@/lib/insights/sanity/ids";
import { docToRecord, type InsightDoc } from "@/lib/insights/sanity/mapping";
import { HASH_GROUPS, type HashGroup } from "@/lib/insights/taxonomy";
import { useStudioEnv } from "../lib/env";
import { londonTime } from "../lib/useInsights";

type Check = { _key: string; text?: string; closedBy?: string | null; closedAt?: string | null; scope?: HashGroup[] | "all"; hashes?: Partial<Record<HashGroup, string>> };

/**
 * Editorial checks, closed by a named person against the article as it
 * stands. Any later change to what a check covered shows it as needing a
 * re-check, and publication stays blocked until it is closed again.
 */
export function ChecksInput(props: ArrayOfObjectsInputProps) {
  const studioEnv = useStudioEnv();
  const user = useCurrentUser();
  const doc = useFormValue([]) as InsightDoc | undefined;
  const [draft, setDraft] = useState("");
  const hashes = useMemo(() => (doc ? articleHashes(docToRecord(doc, studioEnv).record) : null), [doc, studioEnv]);
  const checks = (props.value ?? []) as Check[];

  const stale = (check: Check) => {
    if (!check.closedBy || !hashes) return false;
    const groups = check.scope && check.scope !== "all" ? check.scope : HASH_GROUPS;
    return groups.some((group) => check.hashes?.[group] !== hashes[group]);
  };
  const close = (check: Check) =>
    hashes &&
    props.onChange(
      set({ ...check, _type: "check", closedBy: user?.name || user?.email || user?.id || "unknown", closedAt: new Date().toISOString(), scope: "all", hashes }, [{ _key: check._key }]),
    );
  const reopen = (check: Check) =>
    props.onChange([set(null, [{ _key: check._key }, "closedBy"]), set(null, [{ _key: check._key }, "closedAt"]), unset([{ _key: check._key }, "hashes"])]);
  const add = () => {
    const text = draft.trim();
    if (!text) return;
    props.onChange([setIfMissing([]), insert([{ _key: newKey(), _type: "check", text, closedBy: null, closedAt: null, scope: "all" }], "after", [-1])]);
    setDraft("");
  };

  return (
    <Stack gap={2}>
      {checks.length === 0 && (
        <Text size={1} muted>
          No checks listed.
        </Text>
      )}
      {checks.map((check) => {
        const needsRecheck = stale(check);
        const state = !check.closedBy ? "Open" : needsRecheck ? "Changed since checked" : "Done";
        return (
          <Card key={check._key} padding={3} radius={2} border tone={!check.closedBy ? "caution" : needsRecheck ? "critical" : "positive"}>
            <Flex align="center" gap={3}>
              <Stack gap={2} flex={1}>
                <Text size={1}>{check.text}</Text>
                {check.closedBy && (
                  <Text size={1} muted>
                    {needsRecheck ? "Checked" : "Done"} by {check.closedBy}, {londonTime(check.closedAt)}
                  </Text>
                )}
              </Stack>
              <Badge tone={!check.closedBy ? "caution" : needsRecheck ? "critical" : "positive"}>{state}</Badge>
              {(!check.closedBy || needsRecheck) && <Button text={needsRecheck ? "Checked again" : "Mark done"} tone="positive" disabled={props.readOnly || !hashes} onClick={() => close(check)} />}
              {check.closedBy && !needsRecheck && <Button text="Reopen" mode="ghost" disabled={props.readOnly} onClick={() => reopen(check)} />}
              {!check.closedBy && <Button text="Remove" mode="bleed" tone="critical" disabled={props.readOnly} onClick={() => props.onChange(unset([{ _key: check._key }]))} />}
            </Flex>
          </Card>
        );
      })}
      {!props.readOnly && (
        <Flex gap={2}>
          <TextInput value={draft} placeholder="Add a check" onChange={(event) => setDraft(event.currentTarget.value)} onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), add())} />
          <Button text="Add check" mode="ghost" disabled={!draft.trim()} onClick={add} />
        </Flex>
      )}
    </Stack>
  );
}
