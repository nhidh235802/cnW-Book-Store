"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { changePassword } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/client";
import { leaveTo } from "@/lib/auth/session";
import { updateProfile } from "@/lib/api/me";
import { PASSWORD_HINT, PASSWORD_MAX_LENGTH, passwordProblem } from "@/lib/utils/password";
import type { User } from "@/types/order";

function useSubmit(action: (form: HTMLFormElement) => Promise<string | void>) {
  const [status, setStatus] = useState<{ ok?: string; error?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setStatus({});
    try {
      setStatus({ ok: (await action(event.currentTarget)) || "Saved." });
    } catch (err) {
      // Plain Errors are our own validation messages; anything else (API, network) gets a safe message.
      const own = err instanceof Error && err.constructor === Error;
      setStatus({ error: own ? err.message : errorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  }

  return { onSubmit, submitting, status };
}

function Status({ ok, error }: { ok?: string; error?: string }): ReactNode {
  if (error) return <p className="text-xs text-[#9a3a2a]">{error}</p>;
  if (ok) return <p className="text-xs text-muted">{ok}</p>;
  return null;
}

/** PATCH /users/me. The email cannot be changed. */
export function ProfileForm({ user }: { user: User }) {
  const router = useRouter();
  const { onSubmit, submitting, status } = useSubmit(async (form) => {
    const data = new FormData(form);
    const birthDate = String(data.get("birthDate") ?? "") || null;
    // Checked here rather than with `max`, which would need the current date while prerendering.
    if (birthDate && birthDate > new Date().toLocaleDateString("en-CA")) {
      throw new Error("Date of birth cannot be in the future.");
    }
    await updateProfile({
      fullName: String(data.get("fullName") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim() || null,
      birthDate,
    });
    router.refresh();
    return "Profile updated.";
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-sm border border-line bg-surface p-6">
      <h2 className="font-serif text-xl">Profile</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" name="fullName" defaultValue={user.fullName} maxLength={100} required />
        <Field label="Date of birth" name="birthDate" type="date" defaultValue={user.birthDate} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" name="phone" type="tel" defaultValue={user.phone} />
        <Field label="Email" name="email" type="email" defaultValue={user.email} readOnly className="opacity-70" />
      </div>
      <Status {...status} />
      <Button type="submit" disabled={submitting}>
        {submitting ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}

/** POST /auth/change-password. Every session is revoked, so the user signs in again. */
export function PasswordForm() {
  const { onSubmit, submitting, status } = useSubmit(async (form) => {
    const data = new FormData(form);
    const newPassword = String(data.get("newPassword") ?? "");
    const confirmPassword = String(data.get("confirmPassword") ?? "");
    const problem = passwordProblem(newPassword);
    if (problem) throw new Error(problem);
    if (newPassword !== confirmPassword) throw new Error("Passwords do not match.");
    await changePassword(String(data.get("currentPassword") ?? ""), newPassword);
    leaveTo("/login");
    return "Password updated. Please sign in again.";
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-sm border border-line bg-surface p-6">
      <h2 className="font-serif text-xl">Password</h2>
      <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={PASSWORD_MAX_LENGTH}
          hint={PASSWORD_HINT}
          required
        />
        <Field
          label="Confirm new password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={PASSWORD_MAX_LENGTH}
          required
        />
      </div>
      <Status {...status} />
      <Button type="submit" disabled={submitting}>
        {submitting ? "Updating…" : "Update password"}
      </Button>
    </form>
  );
}
