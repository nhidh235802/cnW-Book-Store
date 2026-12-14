"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { register } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/client";
import { readRegisterDraft, saveRegisterDraft } from "@/lib/auth/register-draft";
import { PASSWORD_MAX_LENGTH, passwordProblem } from "@/lib/utils/password";

const PASSWORD_HINT = "Ít nhất 8 ký tự, gồm ít nhất một chữ cái và một chữ số.";

function localizedPasswordProblem(password: string) {
  const problem = passwordProblem(password);
  if (!problem) return null;
  if (problem.includes("at least 8 characters")) return "Mật khẩu phải có ít nhất 8 ký tự.";
  if (problem.includes("at most")) return `Mật khẩu không được dài quá ${PASSWORD_MAX_LENGTH} ký tự.`;
  return "Mật khẩu phải có ít nhất một chữ cái và một chữ số.";
}

export function RegisterForm() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const form = formRef.current;
    const draft = readRegisterDraft();
    if (form && draft) {
      const fill = (name: keyof typeof draft) => {
        const input = form.elements.namedItem(name) as HTMLInputElement | null;
        if (input && !input.value) input.value = draft[name];
      };
      fill("firstName");
      fill("lastName");
      fill("email");
    }

    const resetSubmitting = () => setSubmitting(false);
    window.addEventListener("pageshow", resetSubmitting);
    return () => window.removeEventListener("pageshow", resetSubmitting);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const firstName = String(data.get("firstName") ?? "").trim();
    const lastName = String(data.get("lastName") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const confirmPassword = String(data.get("confirm") ?? "");
    const problem = localizedPasswordProblem(password);
    if (problem) return setError(problem);
    if (password !== confirmPassword) return setError("Mật khẩu xác nhận không khớp.");
    if (data.get("agreeTerms") !== "on") return setError("Vui lòng đồng ý với các điều khoản để tiếp tục.");

    setSubmitting(true);
    setError(null);
    saveRegisterDraft({ firstName, lastName, email });
    try {
      await register({
        fullName: [firstName, lastName].filter(Boolean).join(" "),
        email,
        password,
        confirmPassword,
      });
      router.push(`/verify-email?email=${encodeURIComponent(email)}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tên" name="firstName" autoComplete="given-name" placeholder="An" required />
        <Field label="Họ" name="lastName" autoComplete="family-name" placeholder="Nguyễn" required />
      </div>
      <Field label="Email" name="email" type="email" autoComplete="email" placeholder="ban@example.com" required />
      <Field
        label="Mật khẩu"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="Nhập mật khẩu"
        hint={PASSWORD_HINT}
        required
      />
      <Field label="Xác nhận mật khẩu" name="confirm" type="password" autoComplete="new-password" placeholder="Nhập lại mật khẩu" required />
      <label className="flex items-start gap-2 text-xs text-muted">
        <input type="checkbox" name="agreeTerms" className="mt-0.5 accent-foreground" required />
        <span>
          Tôi đồng ý với{" "}
          <Link href="/about" className="underline underline-offset-4">
            điều khoản sử dụng
          </Link>
          .
        </span>
      </label>
      <label className="flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" name="subscribeNewsletter" className="accent-foreground" /> Gửi cho tôi bản tin văn học hai tuần một lần
      </label>
      {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? "Đang tạo tài khoản…" : "Tạo tài khoản"}
      </Button>
    </form>
  );
}
