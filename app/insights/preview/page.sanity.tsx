import type { Metadata } from "next";
import { PreviewFrame } from "@/components/insights/PreviewFrame";
import { studioOrigins } from "@/lib/insights/config";
import { PREVIEW_PATH } from "@/lib/insights/paths";
import { pageMetadata } from "@/lib/metadata";

/** The private preview shell (see components/insights/PreviewFrame.tsx). */
export const metadata: Metadata = {
  ...pageMetadata({
    title: "Preview",
    description: "Private preview.",
    path: PREVIEW_PATH,
    noindex: true,
  }),
  robots: { index: false, follow: false, nocache: true },
};

export default function PreviewPage() {
  return <PreviewFrame origins={studioOrigins()} />;
}
