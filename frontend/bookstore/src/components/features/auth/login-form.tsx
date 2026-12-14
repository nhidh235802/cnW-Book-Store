"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { login } from "@/lib/api/auth";
import { ApiError, errorMessage } from "@/lib/api/client";
import { leaveTo, safeNextPath } from "@/lib/auth/session";

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const remember = data.get("remember") === "on";
    if (!email || !password) {
      setError("Vui lòng nhập email và mật khẩu.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password, remember);
      leaveTo(safeNextPath(next));
    } catch (err) {
      // The backend has just emailed a new code.
      if (err instanceof ApiError && err.code === "EMAIL_NOT_VERIFIED") {
        router.push(`/verify-email?email=${encodeURIComponent(email)}`);
        return;
      }
      setError(
        err instanceof ApiError && err.code === "CUSTOMER_ONLY"
          ? "Đây là tài khoản nhân viên. Vui lòng chọn tab Quản trị viên để đăng nhập."
          : errorMessage(err, "Email hoặc mật khẩu không chính xác."),
      );
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <Field label="Email" name="email" type="email" autoComplete="email" placeholder="ban@example.com" />
      <Field label="Mật khẩu" name="password" type="password" autoComplete="current-password" placeholder="Nhập mật khẩu" />
      <div className="flex items-center justify-between text-xs">
        <label className="flex items-center gap-2 text-muted">
          <input type="checkbox" name="remember" className="accent-foreground" /> Ghi nhớ đăng nhập
        </label>
        <Link href="/forgot-password" className="text-muted underline-offset-4 hover:text-foreground hover:underline">
          Quên mật khẩu?
        </Link>
      </div>
      {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? "Đang đăng nhập…" : "Đăng nhập"}
      </Button>
    </form>
  );
}
