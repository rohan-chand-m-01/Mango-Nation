"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Leaf } from "lucide-react";
import "./operations.css";

type MfaState = "loading" | "enroll" | "challenge" | "verify";
type MfaResponse = {
  error?: string;
  aal?: string | null;
  factorId?: string;
  challengeId?: string;
  qrCode?: string;
  secret?: string;
};

export default function AdminMfa() {
  const router = useRouter();
  const [state, setState] = useState<MfaState>("loading");
  const [factorId, setFactorId] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function request(payload: Record<string, string>): Promise<MfaResponse> {
    const response = await fetch("/api/operations/public/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(payload),
    });
    const data = await response.json() as MfaResponse;
    if (!response.ok) throw new Error(data.error || "Two-step verification could not be completed.");
    return data;
  }

  useEffect(() => {
    let active = true;
    void request({ action: "status" }).then(data => {
      if (!active) return;
      if (data.aal === "aal2") {
        router.refresh();
        return;
      }
      if (data.factorId) {
        setFactorId(data.factorId);
        setState("challenge");
      } else {
        setState("enroll");
      }
    }).catch(error => {
      if (active) {
        setState("enroll");
        setMessage(error instanceof Error ? error.message : "Two-step verification is unavailable.");
      }
    });
    return () => { active = false; };
  }, [router]);

  async function beginEnrollment() {
    setBusy(true);
    setMessage("");
    try {
      const data = await request({ action: "enroll" });
      setFactorId(data.factorId || "");
      setChallengeId(data.challengeId || "");
      setQrCode(data.qrCode || "");
      setSecret(data.secret || "");
      setState("verify");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Authenticator setup could not be started.");
    } finally {
      setBusy(false);
    }
  }

  async function beginChallenge() {
    setBusy(true);
    setMessage("");
    try {
      const data = await request({ action: "challenge", factorId });
      setChallengeId(data.challengeId || "");
      setState("verify");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Authenticator challenge could not be started.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await request({ action: "verify", factorId, challengeId, code });
      setSecret("");
      setQrCode("");
      setCode("");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That authenticator code could not be verified.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await fetch("/api/operations/public/logout", { method: "POST" });
      router.replace("/admin");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return <main id="main-content" className="ops-page signin-page">
    <div className="signin-intro"><Leaf size={36} strokeWidth={1.3}/><h1>Secure administrator sign-in.</h1><p>Use an authenticator app for a second verification step before opening store administration.</p></div>
    <section className="ops-panel">
      <h2>{state === "enroll" ? "Set up an authenticator app." : "Verify your administrator account."}</h2>
      {state === "loading" && <p role="status">Checking administrator security…</p>}
      {state === "enroll" && <div className="ops-stack"><p>Scan a one-time QR code with your authenticator app, then enter the six-digit code it generates. Keep the setup key private.</p><button className="ops-button" disabled={busy} onClick={beginEnrollment}>{busy ? "Please wait…" : "Set up authenticator"}</button></div>}
      {state === "challenge" && <div className="ops-stack"><p>Open your registered authenticator app and continue to enter its six-digit code.</p><button className="ops-button" disabled={busy} onClick={beginChallenge}>{busy ? "Please wait…" : "Continue with authenticator"}</button></div>}
      {state === "verify" && <form className="ops-stack" onSubmit={verify}>
        {qrCode && <div className="ops-mfa-enrolment"><Image className="ops-mfa-qr" src={qrCode} alt="Authenticator app setup QR code" width={220} height={220} unoptimized/><p>Or enter this setup key in your authenticator app:</p><code className="ops-mfa-secret">{secret}</code></div>}
        <label>Six-digit authenticator code<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event => setCode(event.target.value)}/></label>
        <button className="ops-button" disabled={busy || !challengeId}>{busy ? "Verifying…" : "Verify and open administration"}</button>
      </form>}
      {message && <p role="alert">{message}</p>}
      <button type="button" className="ops-textlink" disabled={busy} onClick={signOut}>Sign out</button>
    </section>
  </main>;
}
