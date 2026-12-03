"use client";

import { useEffect, useRef } from "react";
import { recordPostView } from "@/lib/api/me";

/** Counts one read from the browser: the article itself is cached, so the server cannot count readers. */
export function ViewCounter({ slug }: { slug: string }) {
  // Effects can run again for the same article (Strict Mode, returning to a kept page).
  const counted = useRef<string>(undefined);

  useEffect(() => {
    if (counted.current === slug) return;
    counted.current = slug;
    // A missed count is not worth telling the reader about.
    recordPostView(slug).catch(() => {});
  }, [slug]);

  return null;
}
