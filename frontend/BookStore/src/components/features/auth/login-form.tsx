"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { login, verifyTwoFactor } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/client";

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [twoFactor, setTwoFactor] = useState<{ token: string; remember: boolean } | null>(null);

  function finish() {
    // Only follow same-site relative paths to avoid open redirects.
    router.push(next?.startsWith("/") && !next.startsWith("//") ? next : "/account");
    router.refresh();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const remember = data.get("remember") === "on";
    if (!email || !password) {
      setError("Please enter your email and password.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await login(email, password, remember);
      if (result.status === "2fa") {
        setTwoFactor({ token: result.twoFactorToken, remember });
        setSubmitting(false);
        return;
      }
      finish();
    } catch (err) {
      setError(errorMessage(err, "Email or password is incorrect."));
      setSubmitting(false);
    }
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!twoFactor) return;
    const code = String(new FormData(event.currentTarget).get("code") ?? "").trim();
    setSubmitting(true);
    setError(null);
    try {
      await verifyTwoFactor(twoFactor.token, code, twoFactor.remember);
      finish();
    } catch (err) {
      setError(errorMessage(err, "That code is not valid."));
      setSubmitting(false);
    }
  }

  if (twoFactor) {
    return (
      <form onSubmit={handleVerify} className="space-y-4">
        <p className="text-sm text-muted">Enter the 6-digit code from your authenticator or SMS.</p>
        <Field
          label="Verification code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          required
        />
        {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? "Verifying…" : "Verify"}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <Field label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" />
      <div className="flex items-center justify-between text-xs">
        <label className="flex items-center gap-2 text-muted">
          <input type="checkbox" name="remember" className="accent-foreground" /> Remember me
        </label>
        <Link href="/forgot-password" className="text-muted underline-offset-4 hover:text-foreground hover:underline">
          Forgot password?
        </Link>
      </div>
      {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
