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
  pending: "Thank you. Your review is waiting for approval.",
  approved: "You have reviewed this book.",
  rejected: "Your review was not published.",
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
      <ButtonLink href={`/login?next=${encodeURIComponent(`/books/${slug}`)}`} variant="outline" size="sm">
        Sign in to write a review
      </ButtonLink>
    );
  }
  if (loadError) return <p className="text-xs text-[#9a3a2a]">{loadError}</p>;
  if (mine === undefined) return null;

  if (mine) {
    return (
      <div role="status" className="text-xs leading-relaxed text-muted">
        <p>{MINE[mine.status]}</p>
        {mine.status === "rejected" && mine.rejectReason && <p className="mt-1">Reason: {mine.rejectReason}</p>}
        <Link href="/account/reviews" className="mt-1 inline-block underline underline-offset-4">
          My reviews
        </Link>
      </div>
    );
  }

  if (!writing) {
    return (
      <Button variant="outline" size="sm" onClick={() => setWriting(true)}>
        Write a review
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
    if (!rating) return setError("Choose a rating from 1 to 5 stars.");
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
        <legend className="text-xs font-medium text-foreground">Your rating</legend>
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
                {value} {value === 1 ? "star" : "stars"}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Title (optional)" name="title" maxLength={150} />
      <TextAreaField label="Your review (optional)" name="content" maxLength={5000} />
      <PhotoPicker
        label={`Photos (optional, up to ${MAX_PHOTOS})`}
        photos={photos}
        max={MAX_PHOTOS}
        maxMegabytes={5}
        disabled={sending}
        onChange={setPhotos}
        onError={setError}
      />
      <p className="text-xs text-muted">One review per book. It appears after approval and cannot be edited.</p>
      {error && (
        <p role="alert" className="text-xs text-[#9a3a2a]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="sm" disabled={sending}>
          {sending ? "Sending…" : "Send review"}
        </Button>
        <Button variant="ghost" size="sm" disabled={sending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
