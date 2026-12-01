import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthHeading } from "@/components/features/auth/auth-heading";
import { VerifyEmailForm } from "@/components/features/auth/verify-email-form";

export const metadata: Metadata = { title: "Verify your email" };

type SearchParams = PageProps<"/verify-email">["searchParams"];

// Reads the query string, so it renders behind <Suspense> and the rest of the page stays instant.
async function VerifyEmail({ searchParams }: { searchParams: SearchParams }) {
  const { email } = await searchParams;
  return <VerifyEmailForm initialEmail={typeof email === "string" ? email : ""} />;
}

export default function VerifyEmailPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <AuthHeading
        eyebrow="One last step"
        title="Verify your email"
        description="Enter the six-digit code we sent to your email address."
      />
      <Suspense>
        <VerifyEmail searchParams={searchParams} />
      </Suspense>
      <p className="mt-6 text-center text-sm text-muted">
        Already verified?{" "}
        <Link href="/login" className="text-foreground underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </>
  );
}
