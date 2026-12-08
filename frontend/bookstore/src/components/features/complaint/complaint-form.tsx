"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Button, ButtonLink } from "@/components/common/button";
import { Field, TextAreaField } from "@/components/common/input";
import { PhotoPicker, usePhotoUpload } from "@/components/common/photo-picker";
import { Select } from "@/components/common/select";
import { errorMessage } from "@/lib/api/client";
import type { ComplaintTypeDto } from "@/lib/api/dto";
import { createComplaint, uploadEvidence } from "@/lib/api/me";

const MAX_PHOTOS = 5;

const TYPE_OPTIONS: { value: ComplaintTypeDto; label: string }[] = [
  { value: "order", label: "Đơn hàng" },
  { value: "product", label: "Sản phẩm" },
  { value: "payment", label: "Thanh toán" },
  { value: "service", label: "Dịch vụ" },
  { value: "other", label: "Khác" },
];

export interface ComplaintOrderOption {
  orderId: string;
  label: string;
}

/** Type, optional order, subject, details and up to five photos. */
export function ComplaintForm({ orders, defaultOrderId }: { orders: ComplaintOrderOption[]; defaultOrderId?: string }) {
  const router = useRouter();
  const [photos, setPhotos] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const [leaving, startLeaving] = useTransition();
  const upload = usePhotoUpload(uploadEvidence);
  const busy = sending || leaving;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const subject = String(data.get("subject") ?? "").trim();
    const content = String(data.get("content") ?? "").trim();
    if (!subject || !content) return setError("Vui lòng nhập tiêu đề và mô tả nội dung khiếu nại.");

    setSending(true);
    setError(undefined);
    try {
      const imageUrls = await upload(photos);
      const complaint = await createComplaint({
        type: String(data.get("type")) as ComplaintTypeDto,
        orderId: String(data.get("orderId") ?? "") || undefined,
        subject,
        content,
        imageUrls,
      });
      startLeaving(() => router.push(`/account/complaints/${complaint.id}`));
    } catch (cause) {
      setError(errorMessage(cause));
    }
    setSending(false);
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-4 rounded-sm border border-line bg-surface p-5">
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-foreground">Loại khiếu nại</span>
        <Select name="type" options={TYPE_OPTIONS} defaultValue={defaultOrderId ? "order" : "service"} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-foreground">Đơn hàng (không bắt buộc)</span>
        <Select
          name="orderId"
          options={[{ value: "", label: "Không liên quan đến đơn hàng cụ thể" }, ...orders.map((o) => ({ value: o.orderId, label: o.label }))]}
          defaultValue={defaultOrderId ?? ""}
        />
      </label>
      <Field label="Tiêu đề" name="subject" maxLength={200} required />
      <TextAreaField label="Nội dung sự việc" name="content" maxLength={5000} required />
      <PhotoPicker
        label={`Ảnh (không bắt buộc, tối đa ${MAX_PHOTOS} ảnh)`}
        photos={photos}
        max={MAX_PHOTOS}
        disabled={busy}
        onChange={setPhotos}
        onError={setError}
      />

      {error && (
        <p role="alert" className="text-xs text-[#9a3a2a]">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? "Đang gửi…" : "Gửi khiếu nại"}
        </Button>
        <ButtonLink href="/account/complaints" variant="ghost" size="sm">
          Hủy
        </ButtonLink>
      </div>
    </form>
  );
}
