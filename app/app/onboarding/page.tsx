import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { completeOnboardingAction } from "@/lib/actions/onboarding";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, Textarea } from "@/components/ui/form-primitives";
import { SectionHeading } from "@/components/shared/page";

export default async function OnboardingPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();

  return (
    <div>
      <SectionHeading eyebrow="Onboarding" title="Set up your Metatecht profile." description="Tell us how you participate in the built environment. You can complete optional details later." />
      <form action={completeOnboardingAction} className="mt-8 grid gap-6 border border-border bg-card p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="account_type">Account type</Label>
            <select id="account_type" name="account_type" defaultValue={profile?.account_type || "individual"} className="h-10 w-full border border-input bg-background px-3 text-sm">
              <option value="individual">Individual professional</option>
              <option value="organization">Company / organization</option>
              <option value="client">Client / developer</option>
              <option value="student">Student</option>
              <option value="supplier">Supplier</option>
              <option value="contractor">Contractor</option>
              <option value="other">Other participant</option>
            </select>
          </div>
          <div className="space-y-2"><Label htmlFor="full_name">Full name</Label><Input id="full_name" name="full_name" defaultValue={profile?.full_name || ""} /></div>
          <div className="space-y-2"><Label htmlFor="professional_title">Professional title</Label><Input id="professional_title" name="professional_title" defaultValue={profile?.professional_title || ""} /></div>
          <div className="space-y-2"><Label htmlFor="discipline">Discipline</Label><Input id="discipline" name="discipline" defaultValue={profile?.discipline || ""} /></div>
          <div className="space-y-2"><Label htmlFor="country">Country</Label><Input id="country" name="country" defaultValue={profile?.country || ""} /></div>
          <div className="space-y-2"><Label htmlFor="city">City</Label><Input id="city" name="city" defaultValue={profile?.city || ""} /></div>
          <div className="space-y-2"><Label htmlFor="availability">Availability</Label><Input id="availability" name="availability" defaultValue={profile?.availability || ""} /></div>
          <div className="space-y-2"><Label htmlFor="website">Website / portfolio</Label><Input id="website" name="website" defaultValue={profile?.website || ""} /></div>
        </div>
        <div className="space-y-2"><Label htmlFor="bio">Biography</Label><Textarea id="bio" name="bio" defaultValue={profile?.bio || ""} /></div>
        <div className="border-t border-border pt-6">
          <p className="text-sm font-medium">Organization details (optional)</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="company_name">Company name</Label><Input id="company_name" name="company_name" /></div>
            <div className="space-y-2"><Label htmlFor="organization_category">Organization category</Label><Input id="organization_category" name="organization_category" /></div>
            <div className="space-y-2 md:col-span-2"><Label htmlFor="company_website">Company website</Label><Input id="company_website" name="company_website" /></div>
            <div className="space-y-2 md:col-span-2"><Label htmlFor="company_description">Company description</Label><Textarea id="company_description" name="company_description" /></div>
          </div>
        </div>
        <div><Button type="submit">Complete onboarding</Button></div>
      </form>
    </div>
  );
}
