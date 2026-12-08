import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginPanel } from "@/components/features/auth/login-panel";

export const metadata: Metadata = { title: "Đăng nhập" };

export default function LoginPage() {
  return (
    <Suspense>
      <LoginPanel />
    </Suspense>
  );
}
