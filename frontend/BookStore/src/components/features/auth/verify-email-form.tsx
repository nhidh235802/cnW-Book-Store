"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { resendEmailOtp, verifyEmail } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/client";
import { leaveTo } from "@/lib/auth/session";

export function VerifyEmailForm({ initialEmail }: { initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const submittedEmail = String(data.get("email") ?? "").trim();
    const otp = String(data.get("otp") ?? "").trim();
    setSubmitting(true);
    setError(undefined);
    setNotice(undefined);
    try {
      await verifyEmail(submittedEmail, otp);
      // Verifying also signs the user in.
      leaveTo("/account");
    } catch (err) {
      setError(errorMessage(err, "That verification code is not valid."));
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setError(undefined);
    setNotice(undefined);
    try {
      const result = await resendEmailOtp(email.trim());
      setNotice(result.message);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleVerify} className="space-y-4">
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <Field
          label="Verification code"
          name="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
        />
        {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
        {notice && <p className="text-xs text-muted">{notice}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? "Verifying…" : "Verify email"}
        </Button>
      </form>
      <Button type="button" variant="outline" className="w-full" onClick={handleResend}>
        Resend code
      </Button>
    </div>
  );
}
