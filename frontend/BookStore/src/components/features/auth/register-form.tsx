"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { register } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/client";

/** Same rule as the API: at least 8 characters, one uppercase letter, one special character. */
function passwordProblem(password: string) {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Z]/.test(password)) return "Password needs at least one uppercase letter.";
  if (!/[^A-Za-z0-9]/.test(password)) return "Password needs at least one special character.";
  return null;
}

export function RegisterForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") ?? "");
    const confirmPassword = String(data.get("confirm") ?? "");
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    if (password !== confirmPassword) return setError("Passwords do not match.");
    if (data.get("agreeTerms") !== "on") return setError("Please accept the terms to continue.");

    setSubmitting(true);
    setError(null);
    try {
      await register({
        firstName: String(data.get("firstName") ?? "").trim(),
        lastName: String(data.get("lastName") ?? "").trim(),
        email: String(data.get("email") ?? "").trim(),
        password,
        confirmPassword,
        agreeTerms: true,
        subscribeNewsletter: data.get("subscribeNewsletter") === "on",
      });
      router.push("/account");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" name="firstName" autoComplete="given-name" required />
        <Field label="Last name" name="lastName" autoComplete="family-name" required />
      </div>
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters, with one uppercase letter and one special character."
        required
      />
      <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password" required />
      <label className="flex items-start gap-2 text-xs text-muted">
        <input type="checkbox" name="agreeTerms" className="mt-0.5 accent-foreground" required />
        <span>
          I agree to the{" "}
          <Link href="/about" className="underline underline-offset-4">
            terms of service
          </Link>
          .
        </span>
      </label>
      <label className="flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" name="subscribeNewsletter" className="accent-foreground" /> Send me the bi-weekly
        literary gazette
      </label>
      {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
