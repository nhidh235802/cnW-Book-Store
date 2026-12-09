"use client";

import type { MouseEvent, ReactNode } from "react";

export function ReviewCountLink({ children }: { children: ReactNode }) {
  function scrollToReviews(event: MouseEvent<HTMLAnchorElement>) {
    const reviews = document.getElementById("reviews");
    if (!reviews) return;

    event.preventDefault();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    reviews.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    window.history.replaceState(null, "", "#reviews");
  }

  return (
    <a
      href="#reviews"
      onClick={scrollToReviews}
      className="underline decoration-transparent underline-offset-4 transition-colors hover:text-primary hover:decoration-current"
    >
      {children}
    </a>
  );
}
