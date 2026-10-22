"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { signIn } from "@/lib/auth/session";

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (!data.get("email") || !data.get("password")) {
      setError("Please enter your email and password.");
      return;
    }
    // TODO: replace with a call to the auth endpoint once the backend is ready.
    signIn();
    // Only follow same-site relative paths to avoid open redirects.
    router.push(next?.startsWith("/") && !next.startsWith("//") ? next : "/account");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <Field label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" />
      <div className="flex items-center justify-between text-xs">
        <label className="flex items-center gap-2 text-muted">
          <input type="checkbox" name="remember" className="accent-foreground" /> Remember me
        </label>
        <Link href="/forgot-password" className="text-muted underline-offset-4 hover:text-foreground hover:underline">
          Forgot password?
        </Link>
      </div>
      {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
      <Button type="submit" size="lg" className="w-full">
        Sign in
      </Button>
    </form>
  );
}
