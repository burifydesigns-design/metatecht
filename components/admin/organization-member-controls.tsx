"use client";

import { useState } from "react";
import {
  setOrganizationMemberRoleAction,
  removeOrganizationMemberAction,
  transferOrganizationOwnershipAction,
} from "@/lib/actions/admin";

type Person = { id: string; full_name: string | null; contact_email: string | null };

export function OrganizationMemberRoleForm({ organizationId, userId, currentRole }: { organizationId: string; userId: string; currentRole: string }) {
  return (
    <form action={setOrganizationMemberRoleAction} className="grid gap-2">
      <input type="hidden" name="organizationId" value={organizationId} />
      <input type="hidden" name="userId" value={userId} />
      <label className="grid gap-1 text-xs">Organisation role
        <select name="role" defaultValue={currentRole} className="h-9 border border-input bg-background px-2">
          {["administrator","project_manager","member","viewer"].map((role) => <option key={role} value={role}>{role.replaceAll("_"," ")}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs">Reason
        <input name="reason" minLength={10} required className="h-9 border border-input bg-background px-2" placeholder="Reason (10+ characters)" />
      </label>
      <button type="submit" className="h-9 border border-border px-3 text-xs">Save role</button>
    </form>
  );
}

export function RemoveOrganizationMemberForm({ organizationId, userId }: { organizationId: string; userId: string }) {
  return (
    <form action={removeOrganizationMemberAction} onSubmit={(event) => {
      if (!window.confirm("Remove this member from the organisation?")) event.preventDefault();
    }} className="grid gap-2">
      <input type="hidden" name="organizationId" value={organizationId} />
      <input type="hidden" name="userId" value={userId} />
      <input name="reason" minLength={10} required className="h-9 border border-input bg-background px-2 text-xs" placeholder="Reason (10+ characters)" />
      <button type="submit" className="text-left text-xs text-destructive underline">Remove member</button>
    </form>
  );
}

export function OrganizationOwnershipTransferForm({
  organizationId, currentOwnerId, people,
}: { organizationId: string; currentOwnerId: string; people: Person[] }) {
  const available = people.filter((person) => person.id !== currentOwnerId);
  const [newOwnerId, setNewOwnerId] = useState(available[0]?.id ?? "");
  return (
    <form action={transferOrganizationOwnershipAction} onSubmit={(event) => {
      if (!window.confirm("Transfer organisation ownership? This is a permanent, audited governance change.")) event.preventDefault();
    }} className="grid gap-2">
      <input type="hidden" name="organizationId" value={organizationId} />
      <label className="grid gap-1 text-xs">New owner
        <select name="newOwnerId" value={newOwnerId} onChange={(event) => setNewOwnerId(event.target.value)} className="h-9 border border-input bg-background px-2" required>
          {available.map((person) => <option key={person.id} value={person.id}>{person.full_name || person.contact_email || person.id}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs">Transfer reason
        <input name="reason" minLength={10} required className="h-9 border border-input bg-background px-2" />
      </label>
      <button type="submit" disabled={!newOwnerId} className="h-9 border border-border px-3 text-xs disabled:opacity-50">Transfer ownership</button>
    </form>
  );
}

export function AddOrganizationMemberForm({
  organizationId, people, existingIds,
}: { organizationId: string; people: Person[]; existingIds: string[] }) {
  const available = people.filter((person) => !existingIds.includes(person.id));
  const [userId, setUserId] = useState(available[0]?.id ?? "");
  return (
    <form action={setOrganizationMemberRoleAction} className="grid gap-2">
      <input type="hidden" name="organizationId" value={organizationId} />
      <label className="grid gap-1 text-xs">Add existing platform user
        <select name="userId" value={userId} onChange={(event) => setUserId(event.target.value)} className="h-9 border border-input bg-background px-2" required>
          {available.map((person) => <option key={person.id} value={person.id}>{person.full_name || person.contact_email || person.id}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs">Role
        <select name="role" defaultValue="member" className="h-9 border border-input bg-background px-2">
          {["administrator","project_manager","member","viewer"].map((role) => <option key={role} value={role}>{role.replaceAll("_"," ")}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs">Reason
        <input name="reason" minLength={10} required className="h-9 border border-input bg-background px-2" />
      </label>
      <button type="submit" disabled={!userId} className="h-9 border border-border px-3 text-xs disabled:opacity-50">Add member</button>
      {available.length===0 ? <p className="text-xs text-muted-foreground">All loaded platform users are already members.</p> : null}
    </form>
  );
}
