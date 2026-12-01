import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeading } from "@/components/features/auth/auth-heading";
import { ForgotPasswordForm } from "@/components/features/auth/password-reset-forms";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading
        eyebrow="Account recovery"
        title="Forgot password"
        description="Enter your email and we’ll send you a code to reset your password."
      />
      <ForgotPasswordForm />
      <p className="mt-6 text-center text-sm text-muted">
        <Link href="/login" className="text-foreground underline underline-offset-4">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
