const timeZone = "Asia/Manila";
const day = new Intl.DateTimeFormat("en-GB", { timeZone, day: "2-digit", month: "short", year: "numeric" });
const clock = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit", hour12: true });

export function formatStoryDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${day.format(date)} AT ${clock.format(date)}`.toUpperCase().replace(/\s+/g, " ");
}
