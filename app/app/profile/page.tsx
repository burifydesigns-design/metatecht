import { createClient } from "@/lib/supabase/server";
import { updateProfileAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, Textarea } from "@/components/ui/form-primitives";
import { SectionHeading } from "@/components/shared/page";

export default async function ProfilePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("id,account_type,full_name,display_name,professional_title,discipline,country,city,bio,avatar_url,cover_url,availability,website,onboarding_completed,onboarding_step,timezone,created_at,updated_at").eq("id", user?.id ?? "").maybeSingle();
  async function action(formData: FormData) {
    "use server";
    await updateProfileAction({}, formData);
  }
  return (
    <div>
      <SectionHeading eyebrow="Profile" title="Professional profile" description="Manage your public professional identity and contact details." />
      <form action={action} className="mt-8 grid gap-4 border border-border bg-card p-6 md:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="full_name">Full name</Label><Input id="full_name" name="full_name" defaultValue={profile?.full_name || ""} /></div>
        <div className="space-y-2"><Label htmlFor="display_name">Display name</Label><Input id="display_name" name="display_name" defaultValue={profile?.display_name || ""} /></div>
        <div className="space-y-2"><Label htmlFor="professional_title">Professional title</Label><Input id="professional_title" name="professional_title" defaultValue={profile?.professional_title || ""} /></div>
        <div className="space-y-2"><Label htmlFor="discipline">Discipline</Label><Input id="discipline" name="discipline" defaultValue={profile?.discipline || ""} /></div>
        <div className="space-y-2"><Label htmlFor="country">Country</Label><Input id="country" name="country" defaultValue={profile?.country || ""} /></div>
        <div className="space-y-2"><Label htmlFor="city">City</Label><Input id="city" name="city" defaultValue={profile?.city || ""} /></div>
        <div className="space-y-2"><Label htmlFor="availability">Availability</Label><Input id="availability" name="availability" defaultValue={profile?.availability || ""} /></div>
        <div className="space-y-2"><Label htmlFor="website">Website</Label><Input id="website" name="website" defaultValue={profile?.website || ""} /></div>
        <div className="space-y-2 md:col-span-2"><Label htmlFor="bio">Biography</Label><Textarea id="bio" name="bio" defaultValue={profile?.bio || ""} /></div>
        <div className="md:col-span-2"><Button type="submit">Save profile</Button></div>
      </form>
    </div>
  );
}
