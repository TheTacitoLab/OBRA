import { ArchiveIcon } from "@sanity/icons/Archive";
import { CheckmarkCircleIcon } from "@sanity/icons/CheckmarkCircle";
import { ClockIcon } from "@sanity/icons/Clock";
import { DocumentTextIcon } from "@sanity/icons/DocumentText";
import { DownloadIcon } from "@sanity/icons/Download";
import { LinkIcon } from "@sanity/icons/Link";
import { LockIcon } from "@sanity/icons/Lock";
import { PublishIcon } from "@sanity/icons/Publish";
import { TagIcon } from "@sanity/icons/Tag";
import { UserIcon } from "@sanity/icons/User";
import type { DefaultDocumentNodeResolver, StructureResolver } from "sanity/structure";
import { ChecksView } from "./components/ChecksView";
import { PreviewView } from "./components/PreviewView";

/** The Content menu: articles first, then the supporting records. */
export const structure: StructureResolver = (S) =>
  S.list()
    .title("Content")
    .items([
      S.documentTypeListItem("insight").title("Articles").icon(DocumentTextIcon),
      S.divider(),
      S.documentTypeListItem("person").title("People").icon(UserIcon),
      S.documentTypeListItem("insightCategory").title("Topic introductions").icon(TagIcon),
      S.documentTypeListItem("insightDownload").title("Downloads").icon(DownloadIcon),
      S.divider(),
      S.listItem()
        .title("Records (read-only)")
        .icon(LockIcon)
        .child(
          S.list()
            .title("Records")
            .items([
              S.documentTypeListItem("approval").title("Approvals").icon(CheckmarkCircleIcon),
              S.documentTypeListItem("insightRoute").title("Addresses").icon(LinkIcon),
              S.documentTypeListItem("publishJob").title("Site builds").icon(PublishIcon),
              S.documentTypeListItem("auditEvent").title("Audit log").icon(LockIcon),
              S.documentTypeListItem("importReceipt").title("Import receipts").icon(ArchiveIcon),
              S.documentTypeListItem("publishRequest").title("Publication requests").icon(ClockIcon),
            ]),
        ),
    ]);

/** Every article opens with its form, the Checks tab and the private Preview. */
export const defaultDocumentNode: DefaultDocumentNodeResolver = (S, { schemaType }) => {
  if (schemaType !== "insight") return S.document().views([S.view.form()]);
  return S.document().views([S.view.form().title("Edit"), S.view.component(ChecksView).title("Checks").id("checks"), S.view.component(PreviewView).title("Preview").id("preview")]);
};
