import type { Metadata } from "next";
import Link from "next/link";
import { Field } from "@/components/common/input";
import { AuthHeading } from "@/components/features/auth/auth-heading";
import { SimpleRequestForm } from "@/components/features/auth/simple-request-form";

export const metadata: Metadata = { title: "Reset password" };

export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeading eyebrow="Account recovery" title="Choose a new password" />
      <SimpleRequestForm submitLabel="Update password" successMessage="Your password has been updated. You can now sign in.">
        <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      </SimpleRequestForm>
      <p className="mt-6 text-center text-sm text-muted">
        <Link href="/login" className="text-foreground underline underline-offset-4">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
