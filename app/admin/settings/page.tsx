import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { UpdateSystemSettingForm, VerificationRequirementForm } from "@/components/admin/settings-forms";
import { hasAdminPermission, requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminSettingsPage() {
  await requireAdminPermission("admin.settings.read");
  const canManage = await hasAdminPermission("admin.settings.manage");
  const admin = createAdminClient();
  const [{ data: settings, error: settingsError }, { data: requirements, error: requirementsError }] = await Promise.all([
    admin.from("system_settings").select("setting_key,setting_value,description,is_sensitive,updated_at,updated_by").order("setting_key"),
    admin.from("verification_requirements").select("id,country_code,professional_category,required_fields,required_documents,expiry_required,is_active,updated_at").order("country_code"),
  ]);

  return (
    <div className="space-y-8">
      <SectionHeading eyebrow="Platform configuration" title="System settings" description="Non-secret platform configuration and country-specific verification requirements. Secrets remain in deployment environment variables and are never editable here." />
      {settingsError ? <p role="alert" className="text-sm text-destructive">{settingsError.message}</p> : null}
      <div className="grid gap-3 lg:grid-cols-2">
        {(settings ?? []).map((setting) => (
          <Card key={setting.setting_key}><CardContent className="p-5">
            <h2 className="font-medium">{setting.setting_key}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{setting.description}</p>
            {setting.is_sensitive ? <p className="mt-3 text-xs text-destructive">Sensitive setting — value is not displayed.</p> : <pre className="mt-3 overflow-x-auto bg-muted p-3 text-xs">{JSON.stringify(setting.setting_value,null,2)}</pre>}
            <p className="mt-2 text-xs text-muted-foreground">Updated {new Date(setting.updated_at).toLocaleString()}</p>
            {canManage && !setting.is_sensitive ? <UpdateSystemSettingForm settingKey={setting.setting_key} value={setting.setting_value} /> : null}
          </CardContent></Card>
        ))}
      </div>
      <div className="space-y-4">
        <SectionHeading eyebrow="Verification policy" title="Country-specific requirements" description="Configure required fields and evidence by professional category and jurisdiction. Do not add requirements without confirming the relevant licensing authority." />
        {requirementsError ? <p role="alert" className="text-sm text-destructive">{requirementsError.message}</p> : null}
        <div className="grid gap-3 md:grid-cols-2">
          {(requirements ?? []).map((item) => (
            <Card key={item.id}><CardContent className="p-4">
              <div className="flex justify-between gap-2"><h3 className="font-medium">{item.professional_category} · {item.country_code}</h3><span className="text-xs text-muted-foreground">{item.is_active ? "Active" : "Inactive"}</span></div>
              <p className="mt-2 text-xs text-muted-foreground">Required fields: {(item.required_fields ?? []).join(", ") || "None configured"}</p>
              <p className="mt-1 text-xs text-muted-foreground">Required documents: {(item.required_documents ?? []).join(", ") || "None configured"}</p>
              <p className="mt-1 text-xs text-muted-foreground">Expiry required: {item.expiry_required ? "Yes" : "No"}</p>
            </CardContent></Card>
          ))}
          {(requirements ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No country-specific verification rules have been configured yet.</p> : null}
        </div>
        {canManage ? <Card><CardContent className="p-5"><h2 className="mb-4 font-serif text-2xl">Add or update a requirement</h2><VerificationRequirementForm /></CardContent></Card> : <p className="text-xs text-muted-foreground">Only the Platform Super Administrator can change system-wide settings and verification policy.</p>}
      </div>
    </div>
  );
}
