import type { Metadata } from "next";
import Link from "next/link";
import { Field } from "@/components/common/input";
import { AuthHeading } from "@/components/features/auth/auth-heading";
import { SimpleRequestForm } from "@/components/features/auth/simple-request-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading
        eyebrow="Account recovery"
        title="Forgot password"
        description="Enter your email and we’ll send you a link to reset your password."
      />
      <SimpleRequestForm
        submitLabel="Send reset link"
        successMessage="If an account exists for that email, a reset link is on its way. Check your inbox."
      >
        <Field label="Email" name="email" type="email" autoComplete="email" required />
      </SimpleRequestForm>
      <p className="mt-6 text-center text-sm text-muted">
        <Link href="/login" className="text-foreground underline underline-offset-4">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
