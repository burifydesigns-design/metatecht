"use client";

import { useMemo, useState } from "react";
import { saveTimezoneAction } from "@/lib/actions/preferences";
import { Button } from "@/components/ui/button";

type Props = { initialTimezone: string };

function getSupportedTimeZones(): string[] {
  const intl = Intl as typeof Intl & {
    supportedValuesOf?: (key: "timeZone") => string[];
  };
  const zones = intl.supportedValuesOf?.("timeZone") ?? [
    "Africa/Abidjan", "Africa/Cairo", "Africa/Johannesburg", "Africa/Lagos",
    "Africa/Nairobi", "America/Anchorage", "America/Chicago", "America/Denver",
    "America/Los_Angeles", "America/New_York", "America/Sao_Paulo",
    "Asia/Dubai", "Asia/Hong_Kong", "Asia/Kolkata", "Asia/Singapore",
    "Asia/Tokyo", "Australia/Perth", "Australia/Sydney", "Europe/Berlin",
    "Europe/London", "Europe/Paris", "Pacific/Auckland", "Pacific/Honolulu",
  ];
  return Array.from(new Set(["UTC", ...zones])).sort((a, b) => a.localeCompare(b));
}

function formatZoneLabel(zone: string) {
  const city = zone === "UTC" ? "Coordinated Universal Time" : zone.split("/").at(-1)!.replaceAll("_", " ");
  const offset = new Intl.DateTimeFormat("en", {
    timeZone: zone,
    timeZoneName: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
  return `${city} — ${offset}`;
}

export function TimezoneSettings({ initialTimezone }: Props) {
  const zones = useMemo(getSupportedTimeZones, []);
  const [timezone, setTimezone] = useState(initialTimezone || "UTC");
  const [detected, setDetected] = useState("");
  const [error, setError] = useState("");

  function detectTimezone() {
    try {
      const value = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (value && zones.includes(value)) {
        setTimezone(value);
        setDetected(value);
        setError("");
      } else {
        setError("Your browser did not return a supported IANA time zone. Please search and choose one.");
      }
    } catch {
      setError("Automatic detection is unavailable in this browser. Please choose a time zone manually.");
    }
  }

  return (
    <form action={saveTimezoneAction} className="mt-6 space-y-4">
      <div className="space-y-2">
        <label htmlFor="timezone" className="text-sm font-medium">Your time zone</label>
        <input
          id="timezone"
          name="timezone"
          list="metatecht-timezones"
          value={timezone}
          onChange={(event) => {
            setTimezone(event.target.value);
            setDetected("");
            setError("");
          }}
          autoComplete="off"
          required
          className="flex h-11 w-full border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="Search city or IANA time zone, e.g. Europe/London"
        />
        <datalist id="metatecht-timezones">
          {zones.map((zone) => <option key={zone} value={zone} label={formatZoneLabel(zone)} />)}
        </datalist>
        <p className="text-xs text-muted-foreground">
          Search worldwide by city or choose an IANA identifier. Daylight-saving changes are applied automatically.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" onClick={detectTimezone}>Use detected time zone</Button>
        <Button type="submit">Save time zone</Button>
      </div>
      {detected ? <p className="text-sm text-muted-foreground">Detected: {detected}. Save to apply this preference.</p> : null}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </form>
  );
}
