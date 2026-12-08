import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeading } from "@/components/features/auth/auth-heading";
import { RegisterForm } from "@/components/features/auth/register-form";

export const metadata: Metadata = { title: "Tạo tài khoản" };

export default function RegisterPage() {
  return (
    <>
      <AuthHeading eyebrow="Tham gia cộng đồng" title="Tạo tài khoản" description="Lưu sách yêu thích, theo dõi đơn hàng và thanh toán nhanh hơn." />
      <RegisterForm />
      <p className="mt-6 text-center text-sm text-muted">
        Đã có tài khoản?{" "}
        <Link href="/login" className="text-foreground underline underline-offset-4">
          Đăng nhập
        </Link>
      </p>
    </>
  );
}
