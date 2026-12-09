"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import { AdminLoginForm } from "./admin-login-form";
import { AuthHeading } from "./auth-heading";
import { LoginForm } from "./login-form";

type Role = "member" | "admin";

const ROLES: { value: Role; label: string }[] = [
  { value: "member", label: "Khách hàng" },
  { value: "admin", label: "Quản trị viên" },
];

/** Sign-in screen for both roles. `?role=admin` opens the Admin tab; `?next=` is kept when switching. */
export function LoginPanel() {
  const router = useRouter();
  const params = useSearchParams();
  const role: Role = params.get("role") === "admin" ? "admin" : "member";
  const next = params.get("next");

  function switchTo(value: Role) {
    if (value === role) return;
    const query = new URLSearchParams();
    if (value === "admin") query.set("role", "admin");
    if (next) query.set("next", next);
    const search = query.toString();
    router.replace(search ? `/login?${search}` : "/login", { scroll: false });
  }

  return (
    <>
      <div role="tablist" aria-label="Đăng nhập với tư cách" className="mb-8 grid grid-cols-2 gap-1 rounded-sm bg-panel p-1">
        {ROLES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={role === value}
            onClick={() => switchTo(value)}
            className={cn(
              "h-9 rounded-[3px] text-sm font-medium transition-colors",
              role === value ? "bg-surface text-foreground shadow-card" : "text-muted hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {role === "admin" ? (
        <>
          <AuthHeading eyebrow="Chỉ dành cho nhân viên" title="Đăng nhập quản trị" description="Quản lý sách, đơn hàng và khách hàng." />
          <AdminLoginForm next={next} />
        </>
      ) : (
        <>
          <AuthHeading eyebrow="Chào mừng bạn quay lại" title="Đăng nhập" description="Theo dõi đơn hàng, sách yêu thích và thư viện của bạn." />
          <LoginForm />
          <p className="mt-6 text-center text-sm text-muted">
            New to cnW Books?{" "}
            <Link href="/register" className="text-foreground underline underline-offset-4">
              Create an account
            </Link>
          </p>
        </>
      )}
    </>
  );
}
