import { createClient } from "@/lib/supabase/server";

type PublicSettingsPayload = {
  "platform.name"?: unknown;
  "registration.enabled"?: unknown;
  "maintenance.enabled"?: unknown;
  "localization.default_timezone"?: unknown;
};

export async function getPublicPlatformSettings() {
  const fallback = {
    platformName: "Metatecht",
    registrationEnabled: true,
    maintenanceEnabled: false,
    defaultTimezone: "UTC",
  };
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_public_platform_settings");
    if (error || !data || typeof data !== "object") return fallback;
    const values = data as PublicSettingsPayload;
    return {
      platformName: typeof values["platform.name"] === "string" ? values["platform.name"] : fallback.platformName,
      registrationEnabled: values["registration.enabled"] !== false,
      maintenanceEnabled: values["maintenance.enabled"] === true,
      defaultTimezone: typeof values["localization.default_timezone"] === "string"
        ? values["localization.default_timezone"]
        : fallback.defaultTimezone,
    };
  } catch {
    return fallback;
  }
}
