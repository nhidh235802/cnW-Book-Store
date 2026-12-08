import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthHeading } from "@/components/features/auth/auth-heading";
import { VerifyEmailForm } from "@/components/features/auth/verify-email-form";

export const metadata: Metadata = { title: "Xác minh email" };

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
        eyebrow="Chỉ còn một bước nữa"
        title="Xác minh email"
        description="Nhập mã gồm sáu chữ số chúng tôi đã gửi đến email của bạn."
      />
      <Suspense>
        <VerifyEmail searchParams={searchParams} />
      </Suspense>
      <p className="mt-6 text-center text-sm text-muted">
        Đã xác minh?{" "}
        <Link href="/login" className="text-foreground underline underline-offset-4">
          Đăng nhập
        </Link>
      </p>
    </>
  );
}
