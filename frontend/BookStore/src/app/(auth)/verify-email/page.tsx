import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeading } from "@/components/features/auth/auth-heading";
import { VerifyEmailForm } from "@/components/features/auth/verify-email-form";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email = "" } = await searchParams;
  return (
    <>
      <AuthHeading
        eyebrow="One last step"
        title="Verify your email"
        description="Enter the six-digit code we sent to your email address."
      />
      <VerifyEmailForm initialEmail={email} />
      <p className="mt-6 text-center text-sm text-muted">
        Already verified?{" "}
        <Link href="/login" className="text-foreground underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </>
  );
}
