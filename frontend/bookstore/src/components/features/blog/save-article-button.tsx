"use client";

import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/common/button";
import { Icon } from "@/components/common/icon";
import { ApiError, errorMessage } from "@/lib/api/client";
import { fetchArticleSaved, saveArticle, unsaveArticle } from "@/lib/api/me";
import { useSignedIn } from "@/lib/hooks/use-signed-in";

export function SaveArticleButton({ postId, slug }: { postId: string; slug: string }) {
  const signedIn = useSignedIn();
  // undefined: not known yet.
  const [saved, setSaved] = useState<boolean>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  // Saved articles belong to customer accounts; a signed-in admin has none.
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    let stale = false;
    fetchArticleSaved(postId).then(
      (value) => !stale && setSaved(value),
      (cause) => {
        if (stale) return;
        if (cause instanceof ApiError && cause.status === 403) setUnavailable(true);
        else setError(errorMessage(cause));
      },
    );
    return () => {
      stale = true;
    };
  }, [signedIn, postId]);

  async function toggle() {
    setPending(true);
    setError(undefined);
    try {
      await (saved ? unsaveArticle(postId) : saveArticle(postId));
      setSaved(!saved);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setPending(false);
    }
  }

  if (signedIn === undefined || unavailable) return null;
  if (!signedIn) {
    return (
      <ButtonLink href={`/login?next=${encodeURIComponent(`/blogs/${slug}`)}`} variant="outline" size="sm">
        <Icon name="bookmark" size={14} /> Đăng nhập để lưu bài viết
      </ButtonLink>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {error && (
        <p role="alert" className="text-xs text-[#9a3a2a]">
          {error}
        </p>
      )}
      {saved !== undefined && (
        <Button variant="outline" size="sm" aria-pressed={saved} disabled={pending} onClick={toggle}>
          <Icon name="bookmark" size={14} fill={saved ? "currentColor" : "none"} />
          {saved ? "Đã lưu" : "Lưu bài viết"}
        </Button>
      )}
    </div>
  );
}
