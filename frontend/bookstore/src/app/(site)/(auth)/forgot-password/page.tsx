import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeading } from "@/components/features/auth/auth-heading";
import { ForgotPasswordForm } from "@/components/features/auth/password-reset-forms";

export const metadata: Metadata = { title: "Quên mật khẩu" };

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading
        eyebrow="Khôi phục tài khoản"
        title="Quên mật khẩu"
        description="Nhập email để nhận mã đặt lại mật khẩu."
      />
      <ForgotPasswordForm />
      <p className="mt-6 text-center text-sm text-muted">
        <Link href="/login" className="text-foreground underline underline-offset-4">
          Quay lại đăng nhập
        </Link>
      </p>
    </>
  );
}
