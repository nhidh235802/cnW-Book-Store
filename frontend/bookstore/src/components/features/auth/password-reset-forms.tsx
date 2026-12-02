"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Field } from "@/components/common/input";
import { requestPasswordReset, resetPassword } from "@/lib/api/auth";
import { PASSWORD_HINT, PASSWORD_MAX_LENGTH, passwordProblem } from "@/lib/utils/password";
import { SimpleRequestForm } from "./simple-request-form";

/** POST /auth/forgot-password, then on to the code form. */
export function ForgotPasswordForm() {
  const router = useRouter();
  return (
    <SimpleRequestForm
      submitLabel="Send reset code"
      successMessage="If an account exists for that email, a reset code is on its way. Check your inbox."
      onSubmit={async (data) => {
        const email = String(data.get("email") ?? "").trim();
        await requestPasswordReset(email);
        router.push(`/reset-password?email=${encodeURIComponent(email)}`);
      }}
    >
      <Field label="Email" name="email" type="email" autoComplete="email" required />
    </SimpleRequestForm>
  );
}

/** POST /auth/reset-password with the six-digit code from the email. */
export function ResetPasswordForm() {
  const email = useSearchParams().get("email") ?? "";
  return (
    <SimpleRequestForm
      submitLabel="Update password"
      successMessage="Your password has been updated. You can now sign in."
      onSubmit={async (data) => {
        const text = (name: string) => String(data.get(name) ?? "");
        const problem = passwordProblem(text("password"));
        if (problem) return problem;
        if (text("password") !== text("confirm")) return "Passwords do not match.";
        await resetPassword(text("email").trim(), text("otp").trim(), text("password"));
      }}
    >
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={email} required />
      <Field
        label="Reset code"
        name="otp"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        hint="The six-digit code we emailed you."
        required
      />
      <Field
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        maxLength={PASSWORD_MAX_LENGTH}
        hint={PASSWORD_HINT}
        required
      />
      <Field
        label="Confirm password"
        name="confirm"
        type="password"
        autoComplete="new-password"
        minLength={8}
        maxLength={PASSWORD_MAX_LENGTH}
        required
      />
    </SimpleRequestForm>
  );
}
