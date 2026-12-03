"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { TextAreaField } from "@/components/common/input";
import { PhotoPicker, usePhotoUpload } from "@/components/common/photo-picker";
import { errorMessage } from "@/lib/api/client";
import { createReturnRequest, uploadEvidence } from "@/lib/api/me";

const MAX_PHOTOS = 5;

/** Reason, 1–5 photos and the unopened-seal promise. The whole order is returned. */
export function ReturnRequestForm({ orderId, onCancel }: { orderId: string; onCancel: () => void }) {
  const router = useRouter();
  const [photos, setPhotos] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const [refreshing, startRefresh] = useTransition();
  const busy = sending || refreshing;
  const upload = usePhotoUpload(uploadEvidence);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (!reason) return setError("Tell us why you are returning the order.");
    if (photos.length === 0) return setError("Add at least one photo.");

    setSending(true);
    setError(undefined);
    try {
      const imageUrls = await upload(photos);
      await createReturnRequest({ orderId, reason, imageUrls });
      startRefresh(() => router.refresh());
    } catch (cause) {
      setError(errorMessage(cause));
    }
    setSending(false);
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4 border-t border-line pt-4">
      <TextAreaField label="Why are you returning it?" name="reason" maxLength={5000} required />

      <PhotoPicker
        label={`Photos (1–${MAX_PHOTOS})`}
        photos={photos}
        max={MAX_PHOTOS}
        disabled={busy}
        onChange={setPhotos}
        onError={setError}
      />

      <label className="flex items-start gap-2 text-xs text-muted">
        <input type="checkbox" required className="mt-0.5 accent-foreground" />
        I have not opened the seal on any book in this order.
      </label>
      <p className="text-xs text-muted">
        The whole order is returned. Shipping is not refunded, and a request that is turned down cannot be sent again.
      </p>

      {error && (
        <p role="alert" className="text-xs text-[#9a3a2a]">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? "Sending…" : "Send return request"}
        </Button>
        <Button variant="ghost" size="sm" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
