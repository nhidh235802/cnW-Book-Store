"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Field } from "@/components/common/input";
import { requestPasswordReset, resetPassword } from "@/lib/api/auth";
import { PASSWORD_MAX_LENGTH, passwordProblem } from "@/lib/utils/password";
import { SimpleRequestForm } from "./simple-request-form";

const PASSWORD_HINT = "Ít nhất 8 ký tự, gồm ít nhất một chữ cái và một chữ số.";

function localizedPasswordProblem(password: string) {
  const problem = passwordProblem(password);
  if (!problem) return null;
  if (problem.includes("at least 8 characters")) return "Mật khẩu phải có ít nhất 8 ký tự.";
  if (problem.includes("at most")) return `Mật khẩu không được dài quá ${PASSWORD_MAX_LENGTH} ký tự.`;
  return "Mật khẩu phải có ít nhất một chữ cái và một chữ số.";
}

/** POST /auth/forgot-password, then on to the code form. */
export function ForgotPasswordForm() {
  const router = useRouter();
  return (
    <SimpleRequestForm
      submitLabel="Gửi mã đặt lại"
      successMessage="Nếu email này đã đăng ký tài khoản, mã đặt lại mật khẩu đang được gửi đến bạn. Hãy kiểm tra hộp thư."
      onSubmit={async (data) => {
        const email = String(data.get("email") ?? "").trim();
        await requestPasswordReset(email);
        router.push(`/reset-password?email=${encodeURIComponent(email)}`);
      }}
    >
      <Field label="Email" name="email" type="email" autoComplete="email" placeholder="ban@example.com" required />
    </SimpleRequestForm>
  );
}

/** POST /auth/reset-password with the six-digit code from the email. */
export function ResetPasswordForm() {
  const email = useSearchParams().get("email") ?? "";
  return (
    <SimpleRequestForm
      submitLabel="Cập nhật mật khẩu"
      successMessage="Mật khẩu đã được cập nhật. Bạn có thể đăng nhập ngay."
      onSubmit={async (data) => {
        const text = (name: string) => String(data.get(name) ?? "");
        const problem = localizedPasswordProblem(text("password"));
        if (problem) return problem;
        if (text("password") !== text("confirm")) return "Mật khẩu xác nhận không khớp.";
        await resetPassword(text("email").trim(), text("otp").trim(), text("password"));
      }}
    >
      <Field label="Email" name="email" type="email" autoComplete="email" placeholder="ban@example.com" defaultValue={email} required />
      <Field
        label="Mã đặt lại"
        name="otp"
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="123456"
        pattern="[0-9]{6}"
        maxLength={6}
        hint="Mã gồm sáu chữ số chúng tôi đã gửi qua email."
        required
      />
      <Field
        label="Mật khẩu mới"
        name="password"
        type="password"
        placeholder="Nhập mật khẩu mới"
        autoComplete="new-password"
        minLength={8}
        maxLength={PASSWORD_MAX_LENGTH}
        hint={PASSWORD_HINT}
        required
      />
      <Field
        label="Xác nhận mật khẩu"
        name="confirm"
        type="password"
        placeholder="Nhập lại mật khẩu mới"
        autoComplete="new-password"
        minLength={8}
        maxLength={PASSWORD_MAX_LENGTH}
        required
      />
    </SimpleRequestForm>
  );
}
