import { Fragment } from "react";

/**
 * A heading in set lines, all in its own colour. A "\n" in `title` forces
 * a line break there. `mark` names the closing word or words: in a title
 * with no "\n" they take a line of their own ("Start a / project.").
 *
 * (They were once set on a lime block, hence the name. The block is gone;
 * the lines break exactly where they did.)
 */
export function MarkedTitle({ title, mark }: { title: string; mark?: string }) {
  const lines = title.split("\n");
  const last = lines[lines.length - 1];
  const lead = lines.slice(0, -1).map((line, index) => (
    <Fragment key={index}>
      {line}
      <br />
    </Fragment>
  ));
  const before =
    mark && last.endsWith(mark) ? last.slice(0, -mark.length).trimEnd() : "";
  if (!before || lines.length > 1) {
    return (
      <Fragment>
        {lead}
        {last}
      </Fragment>
    );
  }
  return (
    <Fragment>
      {before}
      <br />
      {mark}
    </Fragment>
  );
}
