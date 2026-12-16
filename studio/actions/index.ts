import type { DocumentActionComponent, DocumentActionsResolver } from "sanity";
import { SYSTEM_TYPES } from "../schemaTypes/system";
import { ApproveAction } from "./ApproveAction";
import { ChangeUrlAction } from "./ChangeUrlAction";
import { DuplicateAction } from "./DuplicateAction";
import { ExportAction } from "./ExportAction";
import { PublishAction } from "./PublishAction";
import { UnpublishAction } from "./UnpublishAction";

/**
 * Articles get the Insights actions in place of the built-in ones, so a
 * live article can only change through the checked paths. Delete stays
 * for articles that are not live; Discard changes and history Restore
 * (which restores into a draft) stay as they are.
 */
export const resolveActions: DocumentActionsResolver = (prev, context) => {
  if (SYSTEM_TYPES.has(context.schemaType)) return [];
  if (context.schemaType !== "insight") return prev;
  const keep = (name: string) => prev.find((action) => action.action === name);
  const discard = keep("discardChanges");
  const restore = keep("restore");
  const remove = keep("delete");
  const guardedDelete: DocumentActionComponent | undefined = remove
    ? Object.assign(
        (props: Parameters<DocumentActionComponent>[0]) => {
          const original = remove(props);
          if (!original || !props.published) return original;
          return { ...original, disabled: true, title: "A live article cannot be deleted. Unpublish it first; its address will answer 410 Gone." };
        },
        { action: "delete" as const },
      )
    : undefined;
  return [PublishAction, ApproveAction, ChangeUrlAction, DuplicateAction, UnpublishAction, ExportAction, discard, restore, guardedDelete].filter(
    (action): action is DocumentActionComponent => Boolean(action),
  );
};
