import { DownloadIcon } from "@sanity/icons/Download";
import type { DocumentActionComponent } from "sanity";
import { exportArticle } from "@/lib/insights/exporter";
import { publishedId } from "@/lib/insights/sanity/ids";
import { docToRecord, type InsightDoc } from "@/lib/insights/sanity/mapping";
import { loadWorkingSet, publishedPath } from "@/lib/insights/sanity/operations";
import { useStudioEnv } from "../lib/env";
import { useInsightsEnv } from "../lib/useInsights";
import { useOperationErrors } from "./shared";

/**
 * Export: the revision on screen as an article package (v1 Markdown),
 * downloaded to this computer. It contains private editorial fields, so
 * keep it out of shared folders and public places.
 */
export const ExportAction: DocumentActionComponent = (props) => {
  const env = useInsightsEnv();
  const studioEnv = useStudioEnv();
  const fail = useOperationErrors();
  const doc = (props.draft ?? props.published) as InsightDoc | null;
  return {
    label: "Export Markdown",
    icon: DownloadIcon,
    disabled: !doc || !env,
    onHandle: async () => {
      if (!doc || !env) return;
      try {
        const ws = await loadWorkingSet(env);
        const { record } = docToRecord(doc, studioEnv);
        const text = exportArticle(record, (id) => publishedPath(ws, id));
        const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${record.slug || publishedId(props.id)}.md`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch (error) {
        fail(error);
      }
    },
  };
};
