"use client";

import { updateSystemSettingAction, upsertVerificationRequirementAction } from "@/lib/actions/admin-settings";

export function UpdateSystemSettingForm({ settingKey, value }: { settingKey: string; value: unknown }) {
  return (
    <form action={updateSystemSettingAction} className="grid gap-2 border-t border-border pt-3">
      <input type="hidden" name="settingKey" value={settingKey} />
      <label className="grid gap-1 text-xs">JSON value
        <textarea name="value" defaultValue={JSON.stringify(value)} required className="min-h-16 border border-input bg-background p-2 font-mono text-xs" />
      </label>
      <label className="grid gap-1 text-xs">Reason
        <input name="reason" minLength={10} required className="h-9 border border-input bg-background px-2" />
      </label>
      <button type="submit" className="h-9 justify-self-start border border-border px-3 text-xs font-medium hover:bg-muted">Save setting</button>
    </form>
  );
}

export function VerificationRequirementForm() {
  return (
    <form action={upsertVerificationRequirementAction} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs">Country code (ISO 3166-1 alpha-2)
          <input name="countryCode" maxLength={2} minLength={2} required placeholder="US" className="h-9 border border-input bg-background px-2" />
        </label>
        <label className="grid gap-1 text-xs">Professional category
          <input name="category" minLength={2} required placeholder="Architect" className="h-9 border border-input bg-background px-2" />
        </label>
      </div>
      <label className="grid gap-1 text-xs">Required fields (comma separated)
        <input name="requiredFields" placeholder="full_name, registration_number, licensing_body" className="h-9 border border-input bg-background px-2" />
      </label>
      <label className="grid gap-1 text-xs">Required documents (comma separated)
        <input name="requiredDocuments" placeholder="professional_license, qualification_certificate" className="h-9 border border-input bg-background px-2" />
      </label>
      <div className="flex flex-wrap gap-4 text-xs">
        <label className="flex items-center gap-2"><input type="checkbox" name="expiryRequired" value="true" /> Expiry date required</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="isActive" value="true" defaultChecked /> Active requirement</label>
      </div>
      <label className="grid gap-1 text-xs">Reason for configuration change
        <input name="reason" minLength={10} required className="h-9 border border-input bg-background px-2" />
      </label>
      <button type="submit" className="h-9 justify-self-start border border-border px-3 text-xs font-medium hover:bg-muted">Save country requirement</button>
    </form>
  );
}
