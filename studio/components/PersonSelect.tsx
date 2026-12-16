import { Select, Stack, Text } from "@sanity/ui";
import { set, unset, type StringInputProps } from "sanity";
import { usePeople } from "../lib/articles";

/** Choose a person profile by its profile ID (author, reviewer, owner). */
export function PersonSelect(props: StringInputProps) {
  const { value, onChange, readOnly, elementProps } = props;
  const people = usePeople();
  const known = people?.some((person) => person.profileId === value);
  return (
    <Stack gap={2}>
      <Select
        {...elementProps}
        value={value ?? ""}
        disabled={readOnly || people === null}
        onChange={(event) => onChange(event.currentTarget.value ? set(event.currentTarget.value) : unset())}
      >
        <option value="">{people === null ? "Loading people…" : "Not chosen yet"}</option>
        {value && people && !known && <option value={value}>{value} (no profile with this ID)</option>}
        {(people ?? []).map((person) => (
          <option key={person.profileId} value={person.profileId}>
            {person.name}
            {person.role ? `, ${person.role}` : ""}
            {person.bylineApproved ? "" : " (no byline approval)"}
          </option>
        ))}
      </Select>
      {people !== null && people.length === 0 && (
        <Text size={1} muted>
          No people yet. A publisher adds them under People.
        </Text>
      )}
    </Stack>
  );
}
