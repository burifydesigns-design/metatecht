import { redirect } from "next/navigation";
import { AdminMfaSetup } from "@/components/admin/admin-mfa-setup";
import { createClient } from "@/lib/supabase/server";

export default async function AdminMfaPage({searchParams}:{searchParams:Promise<{next?:string}>}) {
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) redirect("/login?next=/admin");
  const {data:isAdmin}=await supabase.rpc("is_admin_user");
  if(!isAdmin) redirect("/app");
  const params=await searchParams;
  const requested=params.next??"/admin";
  const nextPath=requested.startsWith("/admin")&&!requested.startsWith("//")?requested:"/admin";
  const {data:assurance}=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if(assurance?.currentLevel==="aal2"&&assurance?.nextLevel==="aal2") redirect(nextPath);
  const {data:factors}=await supabase.auth.mfa.listFactors();
  const factor=factors?.totp?.find((item)=>item.status==="verified")??factors?.totp?.[0]??null;
  return (
    <main className="grid min-h-screen place-items-center bg-muted/30 p-4">
      <AdminMfaSetup nextPath={nextPath} initialFactorId={factor?.id??null} initialFactorStatus={factor?.status??null}/>
    </main>
  );
}
