"use client";

import { useState } from "react";
import {
  assignAdminRoleAction,
  revokeAdminRoleAction,
  setUserAccountStatusAction,
  revokeUserSessionsAction,
} from "@/lib/actions/admin";

type Role = { role_key: string; name: string; authority_level: number };

export function UserAccountStatusForm({
  userId,
  accountStatus,
}: {
  userId: string;
  accountStatus: string;
}) {
  const [status, setStatus] = useState(accountStatus);
  return (
    <form
      action={setUserAccountStatusAction}
      onSubmit={(event) => {
        if (!window.confirm(`Change this account status from ${accountStatus} to ${status}?`)) event.preventDefault();
      }}
      className="flex min-w-52 flex-col gap-2"
    >
      <input type="hidden" name="userId" value={userId} />
      <select name="status" value={status} onChange={(event) => setStatus(event.target.value)} className="h-9 border border-input bg-background px-2 text-xs">
        <option value="active">Active</option>
        <option value="suspended">Suspended</option>
        <option value="deactivated">Deactivated</option>
        <option value="restricted">Restricted</option>
      </select>
      <input
        name="reason"
        minLength={10}
        required
        placeholder="Reason (at least 10 characters)"
        aria-label="Reason for account status change"
        className="h-9 w-full border border-input bg-background px-2 text-xs"
      />
      <button type="submit" className="h-9 border border-border px-3 text-xs font-medium hover:bg-muted">
        Update account status
      </button>
    </form>
  );
}

export function UserSessionRevocationForm({ userId }: { userId: string }) {
  return (
    <form action={revokeUserSessionsAction} onSubmit={(event) => {
      if (!window.confirm("Revoke all refresh sessions for this account? The user will need to sign in again.")) event.preventDefault();
    }} className="grid gap-2">
      <input type="hidden" name="userId" value={userId} />
      <input name="reason" minLength={10} required placeholder="Reason (at least 10 characters)" className="h-9 border border-input bg-background px-2 text-xs" />
      <button type="submit" className="h-9 border border-border px-3 text-xs font-medium hover:bg-muted">Revoke all sessions</button>
      <p className="text-xs text-muted-foreground">Refresh sessions are revoked immediately. Existing access tokens remain valid until their short expiry.</p>
    </form>
  );
}

export function AdminRoleControls({
  userId,
  currentUserId,
  currentRoles,
  availableRoles,
  canManageRoles,
  actorLevel,
  isSuperAdmin,
}: {
  userId: string;
  currentUserId: string;
  currentRoles: Role[];
  availableRoles: Role[];
  canManageRoles: boolean;
  actorLevel: number;
  isSuperAdmin: boolean;
}) {
  const [reason, setReason] = useState("");

  if (!canManageRoles || userId === currentUserId) {
    return <p className="text-xs text-muted-foreground">Role changes unavailable for this account.</p>;
  }

  return (
    <div className="space-y-3">
      <label className="grid gap-1 text-xs">
        Reason for role change
        <input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          minLength={10}
          required
          className="h-9 border border-input bg-background px-2"
          placeholder="Explain why this access is needed"
        />
      </label>
      {currentRoles.filter((role) => isSuperAdmin || role.authority_level < actorLevel).map((role) => (
        <form
          key={role.role_key}
          action={revokeAdminRoleAction}
          onSubmit={(event) => {
            if (!window.confirm(`Revoke ${role.name} from this user?`)) event.preventDefault();
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <input type="hidden" name="userId" value={userId} />
          <input type="hidden" name="roleKey" value={role.role_key} />
          <input type="hidden" name="reason" value={reason} />
          <span className="text-xs">{role.name}</span>
          <button className="text-xs text-destructive underline disabled:opacity-50" type="submit" disabled={reason.trim().length < 10}>
            Revoke
          </button>
        </form>
      ))}
      {availableRoles.length > 0 ? (
        <form
          action={assignAdminRoleAction}
          onSubmit={(event) => {
            if (!window.confirm("Grant this administrative role?")) event.preventDefault();
          }}
          className="grid gap-2"
        >
          <input type="hidden" name="userId" value={userId} />
          <input type="hidden" name="reason" value={reason} />
          <label className="grid gap-1 text-xs">
            Grant role
            <select name="roleKey" defaultValue={availableRoles[0]?.role_key} className="h-9 border border-input bg-background px-2" required>
              {availableRoles.map((role) => (
                <option key={role.role_key} value={role.role_key}>{role.name}</option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={reason.trim().length < 10} className="h-9 border border-border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50">
            Grant role
          </button>
        </form>
      ) : (
        <p className="text-xs text-muted-foreground">No roles are available within your authority level.</p>
      )}
      <p className="text-xs text-muted-foreground">A reason and explicit confirmation are required. Changes are audited.</p>
    </div>
  );
}
