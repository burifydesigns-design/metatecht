"use client";
import { useActionState } from "react";
import { createProjectAction, type ActionState } from "@/lib/actions/projects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, Textarea } from "@/components/ui/form-primitives";
import { SectionHeading } from "@/components/shared/page";

export default function NewProjectPage() {
  const [state, action, pending] = useActionState<ActionState, FormData>(createProjectAction, {});
  return (
    <div>
      <SectionHeading eyebrow="Projects" title="Create a project" description="Set up a project workspace with stage, visibility, and core delivery details." />
      <form action={action} className="mt-8 grid gap-4 border border-border bg-card p-6 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2"><Label htmlFor="title">Project title</Label><Input id="title" name="title" required /></div>
        <div className="space-y-2 md:col-span-2"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" /></div>
        <div className="space-y-2"><Label htmlFor="project_type">Project type</Label><Input id="project_type" name="project_type" /></div>
        <div className="space-y-2"><Label htmlFor="country">Country</Label><Input id="country" name="country" /></div>
        <div className="space-y-2"><Label htmlFor="city">City</Label><Input id="city" name="city" /></div>
        <div className="space-y-2"><Label htmlFor="client_name">Client</Label><Input id="client_name" name="client_name" /></div>
        <div className="space-y-2"><Label htmlFor="stage">Stage</Label><select id="stage" name="stage" className="h-10 w-full border border-input bg-background px-3 text-sm">{["concept","feasibility","design","planning","tender","procurement","construction","commissioning","completed"].map(s=><option key={s} value={s}>{s}</option>)}</select></div>
        <div className="space-y-2"><Label htmlFor="status">Status</Label><select id="status" name="status" className="h-10 w-full border border-input bg-background px-3 text-sm">{["draft","active","on_hold","completed","archived"].map(s=><option key={s} value={s}>{s}</option>)}</select></div>
        <div className="space-y-2"><Label htmlFor="visibility">Visibility</Label><select id="visibility" name="visibility" className="h-10 w-full border border-input bg-background px-3 text-sm">{["private","organization","public"].map(s=><option key={s} value={s}>{s}</option>)}</select></div>
        {state.error ? <p className="text-sm text-destructive md:col-span-2">{state.error}</p> : null}
        <div className="md:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Creating..." : "Create project"}</Button></div>
      </form>
    </div>
  );
}
