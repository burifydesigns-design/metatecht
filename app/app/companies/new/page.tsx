"use client";
import { useActionState } from "react";
import { createOrganizationAction, type ActionState } from "@/lib/actions/organizations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, Textarea } from "@/components/ui/form-primitives";
import { SectionHeading } from "@/components/shared/page";

export default function NewOrgPage() {
  const [state, action, pending] = useActionState<ActionState, FormData>(createOrganizationAction, {});
  return (
    <div>
      <SectionHeading eyebrow="Organizations" title="Create organization" description="Create a company workspace for team collaboration and opportunities." />
      <form action={action} className="mt-8 grid gap-4 border border-border bg-card p-6 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2"><Label htmlFor="name">Company name</Label><Input id="name" name="name" required /></div>
        <div className="space-y-2"><Label htmlFor="category">Category</Label><Input id="category" name="category" /></div>
        <div className="space-y-2"><Label htmlFor="website">Website</Label><Input id="website" name="website" /></div>
        <div className="space-y-2"><Label htmlFor="country">Country</Label><Input id="country" name="country" /></div>
        <div className="space-y-2"><Label htmlFor="city">City</Label><Input id="city" name="city" /></div>
        <div className="space-y-2 md:col-span-2"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" /></div>
        {state.error ? <p className="text-sm text-destructive md:col-span-2">{state.error}</p> : null}
        <div className="md:col-span-2"><Button disabled={pending} type="submit">{pending ? "Creating..." : "Create organization"}</Button></div>
      </form>
    </div>
  );
}
