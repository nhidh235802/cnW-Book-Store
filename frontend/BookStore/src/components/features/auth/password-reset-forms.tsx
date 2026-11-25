"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Field } from "@/components/common/input";
import { requestPasswordReset, resetPassword, validateResetToken } from "@/lib/api/auth";
import { SimpleRequestForm } from "./simple-request-form";

/** POST /auth/forgot-password */
export function ForgotPasswordForm() {
  return (
    <SimpleRequestForm
      submitLabel="Send reset link"
      successMessage="If an account exists for that email, a reset link is on its way. Check your inbox."
      onSubmit={async (data) => {
        await requestPasswordReset(String(data.get("email") ?? "").trim());
      }}
    >
      <Field label="Email" name="email" type="email" autoComplete="email" required />
    </SimpleRequestForm>
  );
}

/** GET /auth/reset-password/validate, then POST /auth/reset-password with the ?token= from the email link. */
export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [check, setCheck] = useState<{ token: string; valid: boolean; email?: string }>();

  useEffect(() => {
    if (!token) return;
    let active = true;
    validateResetToken(token)
      .then((result) => active && setCheck({ token, valid: result.valid, email: result.email }))
      .catch(() => active && setCheck({ token, valid: false }));
    return () => {
      active = false;
    };
  }, [token]);

  if (!token || (check?.token === token && !check.valid)) {
    return (
      <p className="rounded-[3px] bg-cream px-4 py-3 text-sm text-muted">
        This reset link is invalid or has expired. Please request a new one.
      </p>
    );
  }

  return (
    <SimpleRequestForm
      submitLabel="Update password"
      successMessage="Your password has been updated. You can now sign in."
      onSubmit={async (data) => {
        const newPassword = String(data.get("password") ?? "");
        const confirmPassword = String(data.get("confirm") ?? "");
        if (newPassword !== confirmPassword) return "Passwords do not match.";
        await resetPassword(token, newPassword, confirmPassword);
      }}
    >
      {check?.email && <p className="text-xs text-muted">Resetting the password for {check.email}</p>}
      <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
    </SimpleRequestForm>
  );
}
