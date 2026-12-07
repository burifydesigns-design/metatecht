import { hasSupabaseEnv } from "@/lib/utils/env";

export function ConfigNotice({ feature }: { feature: string }) {
  if (hasSupabaseEnv()) return null;
  return (
    <div className="border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
      <p className="font-medium">Supabase configuration required</p>
      <p className="mt-1">{feature} requires NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local.</p>
    </div>
  );
}
