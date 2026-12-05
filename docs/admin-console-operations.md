# Metatecht administration console — operations guide

## Deployment safety

The administration console is delivered on the `feat/admin-console-foundation` feature branch. The new migrations must be tested against a separate Supabase development branch before any production migration is applied.

Do not apply the administrative migrations directly to production until:
1. The Supabase QA branch has the migrations applied in timestamp order.
2. RLS and role-governance tests pass.
3. MFA enrollment and privileged actions have been verified with test accounts.
4. The Vercel preview is connected to the QA Supabase branch, not the production database.
5. A reviewer approves the production migration plan.

## Initial Super Administrator bootstrap

The migration creates a one-time bootstrap function and state record. It does not guess which account should receive Super Administrator authority.

1. Confirm the intended account's email address with the platform owner.
2. Ensure the account exists, is active and has a confirmed email.
3. Set `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `INITIAL_SUPER_ADMIN_EMAIL` in a secure local environment.
4. Run `npm run bootstrap:super-admin` exactly once.
5. Remove `INITIAL_SUPER_ADMIN_EMAIL` from the local environment after use.
6. The bootstrap function rejects repeat execution and writes a critical audit event.
7. The account must enroll and verify TOTP before accessing administrative routes.

Never expose the Supabase service-role key in client code, browser storage, logs or a committed file.

## Administrator security

- Administrative routes require an active admin role and Supabase Auth AAL2. Individual pages enforce their own permission, so specialist roles can access only the modules granted to them.
- TOTP enrollment and verification are provided at `/admin-mfa`.
- Database permission checks also require the AAL2 claim; hiding a navigation link is not the security boundary.
- System roles are immutable. Custom roles can be created, edited, deactivated and deleted when unassigned.
- A custom role must have lower authority than the actor. Protected role-governance, security, settings, audit-export and user-export permissions require Super Administrator approval.
- The last active Super Administrator cannot be removed, demoted, suspended or deactivated.
- Sensitive actions require a reason and are written to the append-only audit log.

If the only Super Administrator loses their authenticator, use the documented account-recovery process. Do not bypass the AAL2 checks or manually grant a session.

## Role summary

| Role | Main scope |
|---|---|
| Platform Super Administrator | Full authority, role governance, security and settings |
| Platform Administrator | Broad platform administration and role assignment below their authority |
| Operations Administrator | Users, organisations, projects, opportunities and moderation |
| Verification Officer | Professional and organisation verification |
| Support Agent | Support tickets, assignments, internal notes and attachments |
| Finance Administrator | Finance module access; provider operations remain disabled until a payment integration is configured |
| Content Moderator | Report triage and in-app communications |
| Platform Analyst | Read-only analytics and audit review |

## Integrations and scheduled jobs

### Verification expiry notifications

The daily Vercel Cron job runs at 07:00 UTC through `/api/cron/verification-expiry`.

### Scheduled announcements

The Vercel Cron job calls `/api/cron/announcements` daily at approximately 07:05 UTC. On the Hobby plan, Vercel may invoke it at any point within that UTC hour. It publishes due, approved in-app announcements in batches of up to 20 and writes a system audit event for each published announcement. A scheduled time is the earliest eligible publication time; an item may wait until the next daily run. Scheduling and publishing never sends email.

Required environment variable for both jobs:
- `CRON_SECRET`: a randomly generated secret of at least 32 characters, configured in the Vercel environment. Vercel Cron requests must include the matching Bearer authorization header.

The verification job creates in-app notifications 30 days before an approved professional verification document expires and changes an approved record to `expired` after its expiry date. It does not send email.

### Vercel deployment status

Configure `VERCEL_TOKEN` and `VERCEL_PROJECT_ID`; optionally configure `VERCEL_TEAM_ID`. The security page queries the latest deployment through the Vercel API. Without these values, it reports that live deployment status is not configured.

### Email and payments

The platform currently has no verified email or payment provider integration in this repository. Announcements are delivered in-app only. The finance module does not fabricate transactions, balances, refunds, invoices or subscription states. Connect and test a provider before enabling those operations.

## Support attachments

- Private bucket: `support-ticket-attachments`
- Maximum five files per message
- Maximum 10 MB per file and 20 MB total
- Allowed: PDF, common image formats, plain text and Office documents
- Signed download links expire after 60 seconds
- Requesters can only read attachments on their own non-internal messages; support administrators can read internal attachments.
- No malware-scanning service is configured. Do not treat MIME and size checks as malware detection.

## Platform settings

- `platform.name` updates the workspace and registration page branding.
- `registration.enabled` hides signup and is also enforced by the Auth user-creation trigger.
- `maintenance.enabled` blocks the regular authenticated workspace while preserving admin access.
- `localization.default_timezone` is used as the fallback timezone.
- Verification requirements are stored per country and professional category.

## Validation commands

Run before requesting review:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm audit --audit-level=low
```

The local build uses placeholder Supabase values only to validate compilation. It does not prove that the QA database schema, RLS policies, MFA enrollment or external integrations are working. Those require the isolated QA branch and preview deployment.
