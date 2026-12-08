import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthHeading } from "@/components/features/auth/auth-heading";
import { ResetPasswordForm } from "@/components/features/auth/password-reset-forms";

export const metadata: Metadata = { title: "Đặt lại mật khẩu" };

export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeading eyebrow="Khôi phục tài khoản" title="Chọn mật khẩu mới" />
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
      <p className="mt-6 text-center text-sm text-muted">
        <Link href="/login" className="text-foreground underline underline-offset-4">
          Quay lại đăng nhập
        </Link>
      </p>
    </>
  );
}
