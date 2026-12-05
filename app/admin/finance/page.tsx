import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { requireAdminPermission } from "@/lib/admin/auth";

export default async function AdminFinancePage() {
  await requireAdminPermission("admin.finance.read");
  const paymentProviders: { name: string; configured: boolean }[] = [
    { name: "Stripe", configured: Boolean(process.env.STRIPE_SECRET_KEY) },
    { name: "Paystack", configured: Boolean(process.env.PAYSTACK_SECRET_KEY) },
    { name: "Flutterwave", configured: Boolean(process.env.FLUTTERWAVE_SECRET_KEY) },
  ];
  const configured = paymentProviders.filter((provider) => provider.configured).map((provider) => provider.name);

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="Finance and subscriptions" title="Finance operations" description="Payment and subscription administration is intentionally gated on a verified payment-provider integration. No revenue or transaction figures are fabricated." />
      <Card><CardContent className="p-6">
        {configured.length ? (
          <>
            <h2 className="font-serif text-2xl">Provider credentials detected</h2>
            <p className="mt-2 text-sm text-muted-foreground">{configured.join(", ")} credentials are present in this deployment environment, but no payment SDK or transaction webhook pipeline is implemented in this repository. Do not treat this as a live payment connection.</p>
          </>
        ) : (
          <>
            <h2 className="font-serif text-2xl">Payment integration required</h2>
            <p className="mt-2 text-sm text-muted-foreground">No payment provider credentials or payment SDK are configured. Connect and test an approved provider before enabling revenue dashboards, invoices, refunds, subscription changes or payout controls.</p>
          </>
        )}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {paymentProviders.map((provider) => <div key={provider.name} className="border border-border p-3"><p className="text-sm font-medium">{provider.name}</p><p className="mt-1 text-xs text-muted-foreground">{provider.configured ? "Credentials detected; not verified" : "Not configured"}</p></div>)}
        </div>
      </CardContent></Card>
    </div>
  );
}
