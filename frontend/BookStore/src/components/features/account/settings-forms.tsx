"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { errorMessage } from "@/lib/api/client";
import { changePassword, updateProfile } from "@/lib/api/me";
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

/** PATCH /me. Email changes go through a separate verification flow, so it is read-only here. */
export function ProfileForm({ user }: { user: User }) {
  const router = useRouter();
  const { onSubmit, submitting, status } = useSubmit(async (form) => {
    const data = new FormData(form);
    await updateProfile({
      fullName: String(data.get("fullName") ?? "").trim(),
      displayName: String(data.get("displayName") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim(),
    });
    router.refresh();
    return "Profile updated.";
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-sm border border-line bg-surface p-6">
      <h2 className="font-serif text-xl">Profile</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" name="fullName" defaultValue={user.fullName} required />
        <Field label="Display name" name="displayName" defaultValue={user.displayName} />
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

/** POST /me/change-password */
export function PasswordForm() {
  const { onSubmit, submitting, status } = useSubmit(async (form) => {
    const data = new FormData(form);
    const newPassword = String(data.get("newPassword") ?? "");
    const confirmPassword = String(data.get("confirmPassword") ?? "");
    if (newPassword !== confirmPassword) throw new Error("Passwords do not match.");
    await changePassword(String(data.get("currentPassword") ?? ""), newPassword, confirmPassword);
    form.reset();
    return "Password updated.";
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-sm border border-line bg-surface p-6">
      <h2 className="font-serif text-xl">Password</h2>
      <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New password" name="newPassword" type="password" autoComplete="new-password" minLength={8} required />
        <Field
          label="Confirm new password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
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
