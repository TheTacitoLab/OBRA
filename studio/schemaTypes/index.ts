import { dataTable, mediaToken } from "./body";
import { insightCategory } from "./category";
import { insightDownload } from "./download";
import { insight } from "./insight";
import { person } from "./person";
import { approval, auditEvent, importReceipt, insightRoute, publishJob, publishRequest } from "./system";

export const schemaTypes = [
  insight,
  mediaToken,
  dataTable,
  person,
  insightCategory,
  insightDownload,
  approval,
  insightRoute,
  importReceipt,
  publishJob,
  publishRequest,
  auditEvent,
];
