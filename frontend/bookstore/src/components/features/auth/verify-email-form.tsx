"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { resendEmailOtp, verifyEmail } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/client";
import { clearRegisterDraft } from "@/lib/auth/register-draft";
import { leaveTo } from "@/lib/auth/session";

const RESEND_COOLDOWN_SECONDS = 60;

export function VerifyEmailForm({ initialEmail }: { initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const submittedEmail = String(data.get("email") ?? "").trim();
    const otp = String(data.get("otp") ?? "").trim();
    setSubmitting(true);
    setError(undefined);
    setNotice(undefined);
    try {
      await verifyEmail(submittedEmail, otp);
      clearRegisterDraft();
      // Verifying also signs the user in.
      leaveTo("/account");
    } catch (err) {
      setError(errorMessage(err, "Mã xác minh không hợp lệ."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    const targetEmail = email.trim();
    if (!targetEmail) {
      setError("Vui lòng nhập email để gửi lại mã.");
      return;
    }
    setResending(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const result = await resendEmailOtp(targetEmail);
      setNotice(result.message);
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleVerify} className="space-y-4">
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <Field
          label="Mã xác minh"
          name="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
        />
        {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
        {notice && <p className="text-xs text-muted">{notice}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? "Đang xác minh…" : "Xác minh email"}
        </Button>
      </form>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={handleResend}
        disabled={resending || cooldown > 0}
      >
        {resending
          ? "Đang gửi lại…"
          : cooldown > 0
            ? `Gửi lại mã (${cooldown}s)`
            : "Gửi lại mã"}
      </Button>
      <div className="text-center">
        <Link href="/register" className="text-xs text-muted underline underline-offset-4 hover:text-foreground">
          Quay lại đổi email / sửa thông tin đăng ký
        </Link>
      </div>
    </div>
  );
}
