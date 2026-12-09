"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Button, ButtonLink } from "@/components/common/button";
import { Field, TextAreaField } from "@/components/common/input";
import { PhotoPicker, usePhotoUpload } from "@/components/common/photo-picker";
import { Star } from "@/components/common/rating";
import { errorMessage } from "@/lib/api/client";
import type { MemberReviewDto } from "@/lib/api/dto";
import { createReview, fetchMyReview, uploadReviewPhoto } from "@/lib/api/me";
import { useSignedIn } from "@/lib/hooks/use-signed-in";

const MAX_PHOTOS = 5;

const MINE: Record<MemberReviewDto["status"], string> = {
  pending: "Cảm ơn bạn. Đánh giá đang chờ được duyệt.",
  approved: "Bạn đã đánh giá sách này.",
  rejected: "Đánh giá của bạn chưa được đăng.",
};

/** Under the book's score: sign in, write the one review, or see where it stands. */
export function WriteReview({ bookId, slug }: { bookId: string; slug: string }) {
  const signedIn = useSignedIn();
  // undefined: not known yet. null: no review of this book.
  const [mine, setMine] = useState<MemberReviewDto | null>();
  const [writing, setWriting] = useState(false);
  const [loadError, setLoadError] = useState<string>();

  useEffect(() => {
    if (!signedIn) return;
    let stale = false;
    fetchMyReview(bookId).then(
      (review) => !stale && setMine(review),
      (cause) => !stale && setLoadError(errorMessage(cause)),
    );
    return () => {
      stale = true;
    };
  }, [signedIn, bookId]);

  if (signedIn === undefined) return null;
  if (!signedIn) {
    return (
      <ButtonLink
        href={`/login?next=${encodeURIComponent(`/books/${slug}`)}`}
        variant="brand-outline"
        size="sm"
        className="w-full rounded-lg"
      >
        Đăng nhập để viết đánh giá
      </ButtonLink>
    );
  }
  if (loadError) return <p className="text-xs text-[#9a3a2a]">{loadError}</p>;
  if (mine === undefined) return null;

  if (mine) {
    return (
      <div role="status" className="text-xs leading-relaxed text-muted">
        <p>{MINE[mine.status]}</p>
        {mine.status === "rejected" && mine.rejectReason && <p className="mt-1">Lý do: {mine.rejectReason}</p>}
        <Link href="/account/reviews" className="mt-1 inline-block underline underline-offset-4">
          Đánh giá của tôi
        </Link>
      </div>
    );
  }

  if (!writing) {
    return (
      <Button variant="outline" size="sm" onClick={() => setWriting(true)}>
        Viết đánh giá
      </Button>
    );
  }
  return <ReviewForm bookId={bookId} onSent={setMine} onCancel={() => setWriting(false)} />;
}

interface ReviewFormProps {
  bookId: string;
  onSent: (review: MemberReviewDto) => void;
  onCancel: () => void;
}

function ReviewForm({ bookId, onSent, onCancel }: ReviewFormProps) {
  const [rating, setRating] = useState(0);
  const [photos, setPhotos] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const upload = usePhotoUpload(uploadReviewPhoto);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rating) return setError("Vui lòng chọn mức đánh giá từ 1 đến 5 sao.");
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim() || undefined;

    setSending(true);
    setError(undefined);
    try {
      const imageUrls = await upload(photos);
      onSent(await createReview(bookId, { rating, title: text("title"), content: text("content"), imageUrls }));
    } catch (cause) {
      setError(errorMessage(cause));
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <fieldset>
        <legend className="text-xs font-medium text-foreground">Đánh giá của bạn</legend>
        <div className="mt-1.5 flex gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} className="cursor-pointer rounded-[3px] has-focus-visible:outline-2">
              <input
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                onChange={() => setRating(value)}
                className="sr-only"
              />
              <Star filled={value <= rating} size={26} />
              <span className="sr-only">
                {value} {value === 1 ? "sao" : "sao"}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Tiêu đề (không bắt buộc)" name="title" maxLength={150} />
      <TextAreaField label="Đánh giá của bạn (không bắt buộc)" name="content" maxLength={5000} />
      <PhotoPicker
        label={`Ảnh (không bắt buộc, tối đa ${MAX_PHOTOS} ảnh)`}
        photos={photos}
        max={MAX_PHOTOS}
        maxMegabytes={5}
        disabled={sending}
        onChange={setPhotos}
        onError={setError}
      />
      <p className="text-xs text-muted">Mỗi sách chỉ được đánh giá một lần. Đánh giá sẽ hiển thị sau khi được duyệt và không thể chỉnh sửa.</p>
      {error && (
        <p role="alert" className="text-xs text-[#9a3a2a]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="sm" disabled={sending}>
          {sending ? "Đang gửi…" : "Gửi đánh giá"}
        </Button>
        <Button variant="ghost" size="sm" disabled={sending} onClick={onCancel}>
          Hủy
        </Button>
      </div>
    </form>
  );
}
