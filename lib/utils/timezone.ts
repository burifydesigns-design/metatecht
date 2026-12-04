export function isValidTimeZone(value: string) {
  if (!value || value.length > 100) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

/** Convert a datetime-local value in an IANA zone into an absolute UTC instant. */
export function localDateTimeToUtc(value: string, timeZone: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) || !isValidTimeZone(timeZone)) {
    throw new Error("Invalid local date, time, or time zone");
  }

  const [date, time] = value.split("T");
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const desiredUtc = Date.UTC(year, month - 1, day, hour, minute);
  let candidate = desiredUtc;
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = Object.fromEntries(
      formatter.formatToParts(new Date(candidate))
        .filter((part) => part.type !== "literal")
        .map((part) => [part.type, Number(part.value)]),
    ) as Record<string, number>;
    const representedUtc = Date.UTC(
      parts.year, parts.month - 1, parts.day, parts.hour, parts.minute,
    );
    const correction = desiredUtc - representedUtc;
    candidate += correction;
    if (correction === 0) break;
  }

  const finalParts = Object.fromEntries(
    formatter.formatToParts(new Date(candidate))
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)]),
  ) as Record<string, number>;
  if (
    finalParts.year !== year || finalParts.month !== month || finalParts.day !== day ||
    finalParts.hour !== hour || finalParts.minute !== minute
  ) {
    throw new Error("This local time does not exist in the selected time zone because of a daylight-saving transition");
  }
  return new Date(candidate).toISOString();
}
