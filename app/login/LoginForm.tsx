"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CaptchaBox } from "@/components/CaptchaBox";
import { Captcha, CaptchaError } from "@/lib/auth/captcha";
import { createClient } from "@/lib/supabase/client";

export default function LoginForm({ initialError }: { initialError?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(initialError ?? "");
  const [busy, setBusy] = useState(false);
  const [captcha] = useState(() => new Captcha());

  function fail(e: { status?: number; code?: string }, fallback: string) {
    if (e.code === "captcha_failed") return setError(new CaptchaError().message);
    setError(e.status === 429 ? "Too many attempts. Wait a minute and try again." : fallback);
  }

  async function send(ev?: React.FormEvent) {
    ev?.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { error: e } = await captcha.run((captchaToken) => createClient().auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true, emailRedirectTo: `${location.origin}/auth/confirm`, captchaToken },
      }));
      if (e) return fail(e, "Could not send the email. Check the address and try again.");
      setSent(true);
    } catch (e) {
      setError(e instanceof CaptchaError ? e.message : "Could not send the email. Check the address and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(ev: React.FormEvent) {
    ev.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { error: e } = await createClient().auth.verifyOtp({ email, token, type: "email" });
      if (e) return fail(e, "That code is wrong or expired. Request a new one.");
      router.replace("/dashboard");
    } catch {
      setError("That code is wrong or expired. Request a new one.");
    } finally {
      setBusy(false);
    }
  }

  if (!sent) {
    return (
      <form onSubmit={send} className="flex flex-col gap-5">
        <label className="flex flex-col gap-1.5 font-bold">
          Email
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="field" />
        </label>
        <CaptchaBox captcha={captcha} />
        <p role="alert" className="alert">{error}</p>
        <button type="submit" disabled={busy} className="btn bg-accent">Send sign-in email</button>
      </form>
    );
  }
  return (
    <form onSubmit={verify} className="flex flex-col gap-5">
      <p className="wrap-anywhere">We sent a sign-in link and a 6-digit code to {email}.</p>
      <label className="flex flex-col gap-1.5 font-bold">
        6-digit code
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className="field title text-3xl tracking-[.2em]"
        />
      </label>
      <CaptchaBox captcha={captcha} />
      <p role="alert" className="alert">{error}</p>
      <button type="submit" disabled={busy} className="btn bg-accent">Sign in</button>
      <button type="button" disabled={busy} onClick={() => send()} className="link min-h-11 cursor-pointer self-center">Send a new code</button>
    </form>
  );
}
