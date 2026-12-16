import { Button, Card, Flex, Stack, Text } from "@sanity/ui";
import { set, unset, useCurrentUser, type ObjectInputProps } from "sanity";
import { londonTime } from "../lib/useInsights";

/**
 * Rights: holder and basis typed by the editor, then confirmed by a named
 * person with one button. The image field stays locked until holder and
 * basis are filled in.
 */
export function RightsConfirmInput(props: ObjectInputProps) {
  const user = useCurrentUser();
  const value = (props.value ?? {}) as { holder?: string; basis?: string; confirmedBy?: string | null; confirmedAt?: string | null };
  const ready = Boolean(value.holder?.trim() && value.basis?.trim());
  return (
    <Stack gap={3}>
      {props.renderDefault(props)}
      <Card padding={3} radius={2} tone={value.confirmedBy ? "positive" : "caution"} border>
        <Flex align="center" gap={3}>
          <Text size={1} style={{ flex: 1 }}>
            {value.confirmedBy
              ? `Confirmed by ${value.confirmedBy}, ${londonTime(value.confirmedAt)}`
              : ready
                ? "Not confirmed yet. Confirm once you have checked the rights."
                : "Fill in the rights holder and basis first."}
          </Text>
          {!value.confirmedBy ? (
            <Button
              text="Confirm rights"
              tone="positive"
              disabled={props.readOnly || !ready || !user}
              onClick={() => props.onChange([set(user?.name || user?.email || user?.id, ["confirmedBy"]), set(new Date().toISOString(), ["confirmedAt"])])}
            />
          ) : (
            <Button text="Withdraw confirmation" mode="ghost" disabled={props.readOnly} onClick={() => props.onChange([unset(["confirmedBy"]), unset(["confirmedAt"])])} />
          )}
        </Flex>
      </Card>
    </Stack>
  );
}
