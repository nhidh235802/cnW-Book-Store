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
import { COMPLAINT_TYPE_LABELS } from "@/lib/utils/complaint";

const MAX_PHOTOS = 5;

const TYPE_OPTIONS = Object.entries(COMPLAINT_TYPE_LABELS).map(([value, label]) => ({ value, label }));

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
    if (!subject || !content) return setError("Give your complaint a subject and tell us what happened.");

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
        <span className="text-xs font-medium text-foreground">What is it about?</span>
        <Select name="type" options={TYPE_OPTIONS} defaultValue={defaultOrderId ? "order" : "service"} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-foreground">Order (optional)</span>
        <Select
          name="orderId"
          options={[{ value: "", label: "No particular order" }, ...orders.map((o) => ({ value: o.orderId, label: o.label }))]}
          defaultValue={defaultOrderId ?? ""}
        />
      </label>
      <Field label="Subject" name="subject" maxLength={200} required />
      <TextAreaField label="What happened?" name="content" maxLength={5000} required />
      <PhotoPicker
        label={`Photos (optional, up to ${MAX_PHOTOS})`}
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
          {busy ? "Sending…" : "Send complaint"}
        </Button>
        <ButtonLink href="/account/complaints" variant="ghost" size="sm">
          Cancel
        </ButtonLink>
      </div>
    </form>
  );
}
