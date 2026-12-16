import { insightsConfig } from "./config";

/**
 * Dates are stored in UTC and shown in Europe/London. A date-only legacy
 * value ("2026-09-10") is read as that calendar day.
 */
export function toInstant(value: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
}

export function formatDisplayDate(value: string): string {
  return toInstant(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: insightsConfig.timeZone,
  });
}

/** YYYY-MM-DD in Europe/London, for <time datetime> and sitemaps. */
export function londonDate(value: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: insightsConfig.timeZone,
  }).formatToParts(toInstant(value));
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Date and time in Europe/London with the zone named, for editors. */
export function formatEditorDateTime(value: string): string {
  return toInstant(value).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: insightsConfig.timeZone,
    timeZoneName: "short",
  });
}
