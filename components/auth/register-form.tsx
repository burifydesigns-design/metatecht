"use client";
import { useActionState } from "react";
import Link from "next/link";
import { registerAction, type ActionState } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/form-primitives";

const accountTypes = [
  ["individual", "Individual professional"],
  ["organization", "Company / organization"],
  ["client", "Client / developer"],
  ["student", "Student"],
  ["supplier", "Supplier"],
  ["contractor", "Contractor"],
  ["other", "Other participant"],
] as const;

export function RegisterForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(registerAction, {});
  return (
    <form action={action} className="space-y-4 border border-border bg-card p-6">
      <div className="space-y-2"><Label htmlFor="fullName">Full name</Label><Input id="fullName" name="fullName" required /></div>
      <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" required /></div>
      <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" name="password" type="password" minLength={8} required /></div>
      <div className="space-y-2">
        <Label htmlFor="accountType">Account type</Label>
        <select id="accountType" name="accountType" className="h-10 w-full border border-input bg-background px-3 text-sm" required defaultValue="individual">
          {accountTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {state.success ? <p className="text-sm text-primary">{state.success}</p> : null}
      <Button type="submit" disabled={pending} className="w-full">{pending ? "Creating account..." : "Create account"}</Button>
      <p className="text-sm text-muted-foreground">Already have an account? <Link href="/login" className="underline">Sign in</Link></p>
    </form>
  );
}
