import { CopyIcon } from "@sanity/icons/Copy";
import { useToast } from "@sanity/ui/toast";
import { useState } from "react";
import type { DocumentActionComponent } from "sanity";
import { useRouter } from "sanity/router";
import { publishedId } from "@/lib/insights/sanity/ids";
import { duplicateAsDraft } from "@/lib/insights/sanity/operations";
import { canWrite, useInsightsEnv } from "../lib/useInsights";
import { useOperationErrors } from "./shared";

/** Duplicate as draft: a new private draft with no URL, approvals, dates or closed checks. */
export const DuplicateAction: DocumentActionComponent = (props) => {
  const env = useInsightsEnv();
  const router = useRouter();
  const toast = useToast();
  const fail = useOperationErrors();
  const [busy, setBusy] = useState(false);
  return {
    label: busy ? "Duplicating…" : "Duplicate as draft",
    icon: CopyIcon,
    disabled: busy || !canWrite(env) || (!props.draft && !props.published),
    onHandle: async () => {
      if (!env) return;
      setBusy(true);
      try {
        const { articleId } = await duplicateAsDraft(env, { articleId: publishedId(props.id) });
        toast.push({ status: "success", title: "Draft created", description: "Choose a new URL slug before publishing." });
        router.navigateIntent("edit", { id: articleId, type: "insight" });
      } catch (error) {
        fail(error);
      } finally {
        setBusy(false);
      }
    },
  };
};
DuplicateAction.action = "duplicate";
