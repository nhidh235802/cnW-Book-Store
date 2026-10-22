import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeading } from "@/components/features/auth/auth-heading";
import { RegisterForm } from "@/components/features/auth/register-form";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <>
      <AuthHeading eyebrow="Join the circle" title="Create account" description="Save books, track orders, and check out faster." />
      <RegisterForm />
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="text-foreground underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </>
  );
}
