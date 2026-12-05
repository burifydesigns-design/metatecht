import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVercelDeploymentHealth } from "@/lib/admin/integrations/vercel";

function Status({ state, detail }: { state: "healthy" | "not_configured" | "unavailable" | "info"; detail: string }) {
  const labels = { healthy: "Operational", not_configured: "Not configured", unavailable: "Unavailable", info: "Information" };
  return <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-3 last:border-0"><span className="text-sm font-medium">{labels[state]}</span><span className="max-w-xl text-right text-xs text-muted-foreground">{detail}</span></div>;
}

export default async function AdminSecurityPage() {
  await requireAdminPermission("admin.security.read");
  const admin = createAdminClient();
  const [database, auth, storage, securityEvents, integrationEvents, vercelHealth] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin.auth.admin.listUsers({ page: 1, perPage: 1 }),
    admin.storage.listBuckets(),
    admin.from("security_events").select("id,event_type,severity,summary,created_at").order("created_at", { ascending: false }).limit(30),
    admin.from("integration_events").select("id,provider,event_type,status,error_summary,created_at").order("created_at", { ascending: false }).limit(30),
    getVercelDeploymentHealth(),
  ]);
  const emailConfigured = Boolean(process.env.RESEND_API_KEY || process.env.SENDGRID_API_KEY || process.env.SMTP_URL);
  const paymentsConfigured = Boolean(process.env.STRIPE_SECRET_KEY || process.env.PAYSTACK_SECRET_KEY || process.env.FLUTTERWAVE_SECRET_KEY);
  const vercelContext = Boolean(process.env.VERCEL && process.env.VERCEL_URL);
  const jobsConfigured = Boolean(process.env.CRON_SECRET || process.env.QSTASH_TOKEN || process.env.UPSTASH_QSTASH_TOKEN);
  const webhooksConfigured = Boolean(process.env.STRIPE_WEBHOOK_SECRET || process.env.PAYSTACK_WEBHOOK_SECRET || process.env.FLUTTERWAVE_WEBHOOK_SECRET);
  const checks = [
    { label: "Database", ok: !database.error, detail: database.error?.message ?? "Authenticated server query succeeded." },
    { label: "Authentication", ok: !auth.error, detail: auth.error?.message ?? "Supabase Auth administrative API responded." },
    { label: "Storage", ok: !storage.error, detail: storage.error?.message ?? `${storage.data?.length ?? 0} bucket(s) returned by Supabase Storage.` },
  ];

  return (
    <div className="space-y-8">
      <SectionHeading eyebrow="Security and reliability" title="System health" description="Live checks against connected infrastructure. A configured environment variable is not treated as proof that an external integration is healthy." />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {checks.map((check) => <Card key={check.label}><CardContent className="p-5"><h2 className="font-serif text-xl">{check.label}</h2><Status state={check.ok ? "healthy" : "unavailable"} detail={check.detail} /></CardContent></Card>)}
        <Card><CardContent className="p-5"><h2 className="font-serif text-xl">Email delivery</h2><Status state={emailConfigured ? "info" : "not_configured"} detail={emailConfigured ? "Provider credentials detected; delivery has not been health-checked." : "No supported email provider credentials are configured."} /></CardContent></Card>
        <Card><CardContent className="p-5"><h2 className="font-serif text-xl">Payments</h2><Status state={paymentsConfigured ? "info" : "not_configured"} detail={paymentsConfigured ? "Provider credentials detected; payment operations are not verified by this console." : "No payment provider integration is configured in this repository."} /></CardContent></Card>
        <Card><CardContent className="p-5"><h2 className="font-serif text-xl">Background jobs</h2><Status state={jobsConfigured ? "info" : "not_configured"} detail={jobsConfigured ? "A job/cron credential is present; scheduled execution has not been health-checked." : "No background-job or scheduled-task integration is configured."} /></CardContent></Card>
        <Card><CardContent className="p-5"><h2 className="font-serif text-xl">Webhook delivery</h2><Status state={webhooksConfigured ? "info" : "not_configured"} detail={webhooksConfigured ? "A provider webhook signing secret is present; endpoint delivery is not verified." : "No payment-provider webhook signing secret is configured."} /></CardContent></Card>
        <Card><CardContent className="p-5"><h2 className="font-serif text-xl">Vercel deployment</h2><Status state={vercelHealth.state} detail={vercelHealth.detail} />{vercelHealth.deploymentUrl?<a href={vercelHealth.deploymentUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs underline">Open latest deployment</a>:vercelContext?<p className="mt-2 text-xs text-muted-foreground">Runtime: {process.env.VERCEL_ENV || "unknown"} · {process.env.VERCEL_URL}</p>:null}</CardContent></Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card><CardContent className="p-5"><h2 className="font-serif text-2xl">Security events</h2><div className="mt-3 divide-y divide-border">{(securityEvents.data ?? []).map((event) => <div key={event.id} className="py-3"><p className="text-sm font-medium">{event.summary}</p><p className="text-xs text-muted-foreground">{event.event_type} · {event.severity} · {new Date(event.created_at).toLocaleString()}</p></div>)}{!securityEvents.error && (securityEvents.data ?? []).length===0 ? <p className="py-4 text-sm text-muted-foreground">No security events have been ingested yet. Failed login telemetry is not configured.</p> : null}</div></CardContent></Card>
        <Card><CardContent className="p-5"><h2 className="font-serif text-2xl">Integration events</h2><div className="mt-3 divide-y divide-border">{(integrationEvents.data ?? []).map((event) => <div key={event.id} className="py-3"><p className="text-sm font-medium">{event.provider} · {event.event_type}</p><p className="text-xs text-muted-foreground">{event.status} · {event.error_summary || new Date(event.created_at).toLocaleString()}</p></div>)}{!integrationEvents.error && (integrationEvents.data ?? []).length===0 ? <p className="py-4 text-sm text-muted-foreground">No external integration events have been recorded.</p> : null}</div></CardContent></Card>
      </div>
    </div>
  );
}
