import { describe, expect, it } from "vitest";
import { isValidTimeZone, localDateTimeToUtc } from "@/lib/utils/timezone";
import timezones from "@/lib/data/timezones.json";

describe("global IANA time zones", () => {
  it("accepts valid worldwide IANA identifiers and rejects invalid ones", () => {
    expect(isValidTimeZone("Africa/Nairobi")).toBe(true);
    expect(isValidTimeZone("Europe/London")).toBe(true);
    expect(isValidTimeZone("America/New_York")).toBe(true);
    expect(isValidTimeZone("Asia/Tokyo")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus_Mons")).toBe(false);
    expect(timezones.length).toBeGreaterThan(400);
    expect(timezones).toContain("Pacific/Apia");
    expect(timezones).toContain("America/St_Johns");
  });

  it("converts local wall-clock times to UTC using the selected zone", () => {
    expect(localDateTimeToUtc("2026-12-04T10:00", "Africa/Nairobi")).toBe("2026-12-04T07:00:00.000Z");
    expect(localDateTimeToUtc("2026-12-04T10:00", "Europe/London")).toBe("2026-12-04T10:00:00.000Z");
    expect(localDateTimeToUtc("2026-12-04T10:00", "Asia/Tokyo")).toBe("2026-12-04T01:00:00.000Z");
  });

  it("rejects local times skipped by daylight-saving transitions", () => {
    expect(() => localDateTimeToUtc("2026-03-29T01:30", "Europe/London")).toThrow(/daylight-saving/);
  });
});
