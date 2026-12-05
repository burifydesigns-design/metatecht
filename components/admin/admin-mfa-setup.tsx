"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function AdminMfaSetup({
  nextPath,
  initialFactorId,
  initialFactorStatus,
}: {
  nextPath: string;
  initialFactorId: string | null;
  initialFactorStatus: string | null;
}) {
  const router=useRouter();
  const [mode,setMode]=useState<"start"|"verify"|"enroll">(
    initialFactorId ? "verify" : "start",
  );
  const [factorId,setFactorId]=useState(initialFactorId);
  const [qrCode,setQrCode]=useState("");
  const [secret,setSecret]=useState("");
  const [code,setCode]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const supabase=useMemo(()=>createClient(),[]);

  async function beginEnrollment() {
    setBusy(true);setError("");
    const {data,error:enrollError}=await supabase.auth.mfa.enroll({
      factorType:"totp",
      friendlyName:"Metatecht administrator",
    });
    if(enrollError||!data){setError(enrollError?.message??"Could not start MFA enrollment.");setBusy(false);return;}
    setFactorId(data.id);
    setQrCode(data.totp.qr_code);
    setSecret(data.totp.secret);
    setMode("enroll");
    setBusy(false);
  }

  async function restartUnverifiedEnrollment() {
    if(!factorId||initialFactorStatus!=="unverified") return;
    setBusy(true);setError("");
    const {error:unenrollError}=await supabase.auth.mfa.unenroll({factorId});
    if(unenrollError){setError(unenrollError.message);setBusy(false);return;}
    setFactorId(null);setQrCode("");setSecret("");setCode("");setMode("start");setBusy(false);
  }

  async function verifyCode() {
    if(!factorId){setError("No authenticator factor is available.");return;}
    if(!/^\d{6}$/.test(code)){setError("Enter the six-digit code from your authenticator app.");return;}
    setBusy(true);setError("");
    const {data:challenge,error:challengeError}=await supabase.auth.mfa.challenge({factorId});
    if(challengeError||!challenge){setError(challengeError?.message??"Could not create an MFA challenge.");setBusy(false);return;}
    const {error:verifyError}=await supabase.auth.mfa.verify({
      factorId,
      challengeId:challenge.id,
      code,
    });
    if(verifyError){setError(verifyError.message);setBusy(false);return;}
    router.replace(nextPath);
    router.refresh();
  }

  return (
    <div className="mx-auto w-full max-w-xl space-y-6 border border-border bg-background p-6 sm:p-8">
      <div><p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Administrator security</p><h1 className="mt-2 font-serif text-3xl">Multi-factor authentication</h1><p className="mt-3 text-sm text-muted-foreground">Metatecht requires a verified authenticator factor (AAL2) for every administrative route and privileged database operation.</p></div>
      {mode==="start"?(
        <div className="space-y-3"><p className="text-sm">Set up an authenticator app before opening the administration console.</p><button type="button" disabled={busy} onClick={beginEnrollment} className="h-10 border border-border px-4 text-sm disabled:opacity-50">{busy?"Starting setup…":"Set up authenticator"}</button></div>
      ):null}
      {mode==="enroll"?(
        <div className="space-y-4">
          <p className="text-sm">Scan this QR code with an authenticator app, or enter the setup key manually.</p>
          {qrCode?<div className="inline-block border border-border bg-white p-3"><Image src={qrCode} alt="Authenticator enrollment QR code" width={192} height={192} unoptimized className="h-48 w-48"/></div>:null}
          <div className="space-y-1"><p className="text-xs text-muted-foreground">Manual setup key</p><code className="block break-all border border-border bg-muted p-3 text-sm">{secret}</code></div>
          <p className="text-xs text-muted-foreground">Keep this key private. Do not share it with support staff or anyone else.</p>
          <label className="grid gap-1 text-xs">Six-digit authenticator code<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event)=>setCode(event.target.value.replace(/\D/g,"").slice(0,6))} className="h-10 border border-input bg-background px-3 text-base tracking-[0.3em]"/></label>
          <button type="button" disabled={busy} onClick={verifyCode} className="h-10 border border-border px-4 text-sm disabled:opacity-50">{busy?"Verifying…":"Verify and enable MFA"}</button>
        </div>
      ):null}
      {mode==="verify"?(
        <div className="space-y-4">
          <p className="text-sm">{initialFactorStatus==="unverified"?"An unfinished authenticator enrollment was found. Use the authenticator app that was previously scanned.":"An authenticator factor is already enrolled. Verify a current code to continue."}</p>
          <label className="grid gap-1 text-xs">Six-digit authenticator code<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event)=>setCode(event.target.value.replace(/\D/g,"").slice(0,6))} className="h-10 border border-input bg-background px-3 text-base tracking-[0.3em]"/></label>
          <button type="button" disabled={busy} onClick={verifyCode} className="h-10 border border-border px-4 text-sm disabled:opacity-50">{busy?"Verifying…":"Verify and continue"}</button>
          {initialFactorStatus==="unverified"?<button type="button" disabled={busy} onClick={restartUnverifiedEnrollment} className="h-9 text-xs underline disabled:opacity-50">Lost the setup key? Restart enrollment</button>:null}
        </div>
      ):null}
      {error?<p role="alert" className="border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>:null}
      <p className="border-t border-border pt-4 text-xs text-muted-foreground">If you lose access to your authenticator, an existing Super Administrator must follow the account recovery process. MFA cannot be bypassed through the admin dashboard.</p>
    </div>
  );
}
