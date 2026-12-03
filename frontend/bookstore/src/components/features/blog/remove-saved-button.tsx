"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/common/button";
import { ApiError, errorMessage } from "@/lib/api/client";
import { unsaveArticle } from "@/lib/api/me";

export function RemoveSavedButton({ postId, title }: { postId: string; title: string }) {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function remove() {
    setPending(true);
    setError(undefined);
    try {
      await unsaveArticle(postId);
    } catch (cause) {
      // 404: already removed elsewhere, so only the list is out of date.
      if (!(cause instanceof ApiError && cause.status === 404)) {
        setError(errorMessage(cause));
        setPending(false);
        return;
      }
    }
    startTransition(() => router.refresh());
    setPending(false);
  }

  return (
    <div className="text-right">
      <Button variant="ghost" size="sm" aria-label={`Remove “${title}”`} disabled={pending || refreshing} onClick={remove}>
        Remove
      </Button>
      {error && (
        <p role="alert" className="text-xs text-[#9a3a2a]">
          {error}
        </p>
      )}
    </div>
  );
}
