"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Icon } from "@/components/common/icon";
import { Field } from "@/components/common/input";
import { errorMessage } from "@/lib/api/client";
import { createAddress } from "@/lib/api/me";
import { AddressFields, phoneProblem, readAddress } from "./address-fields";

/** "Add address" button that opens the form in place. */
export function NewAddressForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = readAddress(new FormData(event.currentTarget));
    const problem = phoneProblem(address.phone);
    setError(problem);
    if (problem) return;
    setSaving(true);
    try {
      await createAddress(address);
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <Button size="sm" className="mb-6" onClick={() => setOpen(true)}>
        <Icon name="plus" size={12} /> Thêm địa chỉ
      </Button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mb-6 space-y-4 rounded-sm border border-line bg-surface p-6">
      <Field label="Nhãn (không bắt buộc)" name="label" placeholder="Nhà riêng, cơ quan…" maxLength={30} />
      <AddressFields />
      <label className="flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" name="isDefault" className="accent-foreground" /> Đặt làm địa chỉ mặc định
      </label>
      {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? "Đang lưu…" : "Lưu địa chỉ"}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Hủy
        </Button>
      </div>
    </form>
  );
}
