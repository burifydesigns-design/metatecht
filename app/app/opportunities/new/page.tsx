"use client";
import { useActionState } from "react";
import { createOpportunityAction, type ActionState } from "@/lib/actions/opportunities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, Textarea } from "@/components/ui/form-primitives";
import { SectionHeading } from "@/components/shared/page";

const types = ["employment","consultancy","tender","construction_contract","subcontracting","supplier_opportunity","partnership","procurement_request"];
export default function NewOpportunityPage() {
  const [state, action, pending] = useActionState<ActionState, FormData>(createOpportunityAction, {});
  return (
    <div>
      <SectionHeading eyebrow="Opportunities" title="Create opportunity" description="Publish a job, tender, contract, or partnership opportunity." />
      <form action={action} className="mt-8 grid gap-4 border border-border bg-card p-6 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2"><Label htmlFor="title">Title</Label><Input id="title" name="title" required /></div>
        <div className="space-y-2"><Label htmlFor="type">Type</Label><select id="type" name="type" className="h-10 w-full border border-input bg-background px-3 text-sm">{types.map(t=><option key={t} value={t}>{t}</option>)}</select></div>
        <div className="space-y-2"><Label htmlFor="status">Status</Label><select id="status" name="status" className="h-10 w-full border border-input bg-background px-3 text-sm"><option value="draft">draft</option><option value="published">published</option><option value="closed">closed</option></select></div>
        <div className="space-y-2"><Label htmlFor="country">Country</Label><Input id="country" name="country" /></div>
        <div className="space-y-2"><Label htmlFor="city">City</Label><Input id="city" name="city" /></div>
        <div className="space-y-2 md:col-span-2"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" /></div>
        <div className="space-y-2 md:col-span-2"><Label htmlFor="requirements">Requirements</Label><Textarea id="requirements" name="requirements" /></div>
        {state.error ? <p className="text-sm text-destructive md:col-span-2">{state.error}</p> : null}
        <div className="md:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save opportunity"}</Button></div>
      </form>
    </div>
  );
}
