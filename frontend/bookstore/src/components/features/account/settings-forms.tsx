"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/common/button";
import { Field } from "@/components/common/input";
import { usePhotoUpload } from "@/components/common/photo-picker";
import { AuthorAvatar } from "@/components/features/author/author-card";
import { changePassword } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/client";
import { leaveTo } from "@/lib/auth/session";
import { updateProfile, uploadAvatar } from "@/lib/api/me";
import { PASSWORD_MAX_LENGTH, passwordProblem } from "@/lib/utils/password";
import type { User } from "@/types/order";

const PASSWORD_HINT = "Ít nhất 8 ký tự, gồm ít nhất một chữ cái và một chữ số.";

function localizedPasswordProblem(password: string) {
  const problem = passwordProblem(password);
  if (!problem) return null;
  if (problem.includes("at least 8 characters")) return "Mật khẩu phải có ít nhất 8 ký tự.";
  if (problem.includes("at most")) return `Mật khẩu không được dài quá ${PASSWORD_MAX_LENGTH} ký tự.`;
  return "Mật khẩu phải có ít nhất một chữ cái và một chữ số.";
}

function useSubmit(action: (form: HTMLFormElement) => Promise<string | void>) {
  const [status, setStatus] = useState<{ ok?: string; error?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setStatus({});
    try {
      setStatus({ ok: (await action(event.currentTarget)) || "Đã lưu." });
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

const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
const AVATAR_MAX_MEGABYTES = 2;

/**
 * The photo picked on the form but not saved yet: a new file, "remove", or null for no change.
 * Nothing is uploaded until the profile is saved.
 */
type AvatarChange = { file: File; preview: string } | "remove" | null;

/** PATCH /users/me. The email cannot be changed. */
export function ProfileForm({ user }: { user: User }) {
  const router = useRouter();
  const upload = usePhotoUpload(uploadAvatar);
  const [savedAvatar, setSavedAvatar] = useState(user.avatarUrl);
  const [avatar, setAvatar] = useState<AvatarChange>(null);
  const [avatarError, setAvatarError] = useState<string>();
  const shownAvatar = avatar === "remove" ? undefined : (avatar?.preview ?? savedAvatar);

  function pickAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Lets the same file be picked again.
    event.target.value = "";
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type) || file.size > AVATAR_MAX_MEGABYTES * 1024 * 1024) {
      return setAvatarError(`Ảnh phải có định dạng JPEG, PNG hoặc WebP và dung lượng tối đa ${AVATAR_MAX_MEGABYTES} MB.`);
    }
    setAvatarError(undefined);
    const reader = new FileReader();
    reader.onload = () => setAvatar({ file, preview: String(reader.result) });
    reader.readAsDataURL(file);
  }

  const { onSubmit, submitting, status } = useSubmit(async (form) => {
    const data = new FormData(form);
    const birthDate = String(data.get("birthDate") ?? "") || null;
    // Checked here rather than with `max`, which would need the current date while prerendering.
    if (birthDate && birthDate > new Date().toLocaleDateString("en-CA")) {
      throw new Error("Ngày sinh không thể là ngày trong tương lai.");
    }
    const changed =
      avatar === null ? {} : { avatarUrl: avatar === "remove" ? null : (await upload([avatar.file]))[0] };
    const saved = await updateProfile({
      fullName: String(data.get("fullName") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim() || null,
      birthDate,
      ...changed,
    });
    setSavedAvatar(saved.avatarUrl ?? undefined);
    setAvatar(null);
    router.refresh();
    return "Đã cập nhật hồ sơ.";
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-sm border border-line bg-surface p-6">
      <h2 className="font-serif text-xl">Hồ sơ</h2>
      <div className="flex flex-wrap items-center gap-4">
        <AuthorAvatar name={user.fullName} photoUrl={shownAvatar} />
        {/* min-w-0: the native file input is wider than a 320px screen leaves room for. */}
        <div className="min-w-0 space-y-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-foreground">Ảnh đại diện</span>
            <input
              type="file"
              accept={AVATAR_TYPES.join(",")}
              disabled={submitting}
              onChange={pickAvatar}
              className="text-xs file:mr-3 file:border file:border-line file:bg-surface file:px-3 file:py-2 file:text-xs"
            />
          </label>
          {shownAvatar && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setAvatar(savedAvatar ? "remove" : null)}
              className="text-xs text-muted underline underline-offset-4"
            >
              Xóa ảnh
            </button>
          )}
          {avatarError ? (
            <p className="text-xs text-[#9a3a2a]">{avatarError}</p>
          ) : (
            <p className="text-xs text-muted">
              Định dạng JPEG, PNG hoặc WebP, dung lượng tối đa {AVATAR_MAX_MEGABYTES} MB. Ảnh sẽ được áp dụng khi bạn lưu.
            </p>
          )}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Họ và tên" name="fullName" defaultValue={user.fullName} maxLength={100} required />
        <Field label="Ngày sinh" name="birthDate" type="date" defaultValue={user.birthDate} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Số điện thoại" name="phone" type="tel" defaultValue={user.phone} />
        <Field label="Email" name="email" type="email" defaultValue={user.email} readOnly className="opacity-70" />
      </div>
      <Status {...status} />
      <Button type="submit" disabled={submitting}>
        {submitting ? "Đang lưu…" : "Lưu thay đổi"}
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
    const problem = localizedPasswordProblem(newPassword);
    if (problem) throw new Error(problem);
    if (newPassword !== confirmPassword) throw new Error("Mật khẩu xác nhận không khớp.");
    await changePassword(String(data.get("currentPassword") ?? ""), newPassword);
    leaveTo("/login");
    return "Đã cập nhật mật khẩu. Vui lòng đăng nhập lại.";
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-sm border border-line bg-surface p-6">
      <h2 className="font-serif text-xl">Mật khẩu</h2>
      <Field label="Mật khẩu hiện tại" name="currentPassword" type="password" autoComplete="current-password" placeholder="Nhập mật khẩu hiện tại" required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Mật khẩu mới"
          name="newPassword"
          type="password"
          placeholder="Nhập mật khẩu mới"
          autoComplete="new-password"
          minLength={8}
          maxLength={PASSWORD_MAX_LENGTH}
          hint={PASSWORD_HINT}
          required
        />
        <Field
          label="Xác nhận mật khẩu mới"
          name="confirmPassword"
          type="password"
          placeholder="Nhập lại mật khẩu mới"
          autoComplete="new-password"
          minLength={8}
          maxLength={PASSWORD_MAX_LENGTH}
          required
        />
      </div>
      <Status {...status} />
      <Button type="submit" disabled={submitting}>
        {submitting ? "Đang cập nhật…" : "Cập nhật mật khẩu"}
      </Button>
    </form>
  );
}
