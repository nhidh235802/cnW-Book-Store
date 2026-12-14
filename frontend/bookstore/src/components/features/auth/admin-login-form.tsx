"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { session } from "@/admin/lib/http";

const ADMIN_HOME = "/admin";

/** Only paths inside the admin area may be followed after sign-in, to avoid open redirects. */
function safeAdminPath(next: string | null) {
  return next && /^\/admin(?:[/?#]|$)/.test(next) ? next : ADMIN_HOME;
}

/**
 * Admin sign-in. It talks to the backend's separate admin gate (/admin/auth/login) and keeps the
 * access token in memory, so after success we navigate client-side instead of reloading the page.
 */
export function AdminLoginForm({ next }: { next: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const target = safeAdminPath(next);

  // Already signed in (the refresh cookie is still valid): skip the form.
  useEffect(() => {
    let cancelled = false;
    session
      .restore()
      .then((signedIn) => {
        if (signedIn && !cancelled) router.replace(target);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [router, target]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    if (!email || !password) {
      setError("Please enter your email and password.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await session.login(email, password);
      router.push(target);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <Field label="Email" name="email" type="email" autoComplete="username" placeholder="admin@example.com" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" placeholder="Enter your password" />
      {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? "Signing in…" : "Sign in as admin"}
      </Button>
    </form>
  );
}
