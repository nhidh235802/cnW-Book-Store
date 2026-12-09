"use client";

import { useEffect, useId, useRef, useState, type TransitionEvent } from "react";
import type { Book } from "@/types/book";
import { BookCard } from "./book-card";

const PAGE_SIZE = 5;
const MAX_BOOKS = 10;
const AUTO_ADVANCE_MS = 4500;

export function BookCarouselRow({ books, label }: { books: Book[]; label: string }) {
  const items = books.slice(0, MAX_BOOKS);
  const pages = Array.from({ length: Math.ceil(items.length / PAGE_SIZE) }, (_, index) =>
    items.slice(index * PAGE_SIZE, (index + 1) * PAGE_SIZE),
  );
  const totalPages = pages.length;
  const looping = totalPages > 1;
  const slides = looping ? [pages[totalPages - 1], ...pages, pages[0]] : pages;
  const viewportId = useId();
  const [index, setIndex] = useState(looping ? 1 : 0);
  const [transitionEnabled, setTransitionEnabled] = useState(true);
  const [isAnimating, setIsAnimating] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const transitioning = useRef(false);
  const trackIndex = looping ? Math.min(Math.max(index, 0), totalPages + 1) : 0;
  const activePage =
    looping && trackIndex === 0
      ? totalPages - 1
      : looping && trackIndex === totalPages + 1
        ? 0
        : trackIndex - (looping ? 1 : 0);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    if (!looping || hovered || focused || reducedMotion) return;
    const timer = window.setInterval(() => {
      if (transitioning.current) return;
      transitioning.current = true;
      setIsAnimating(true);
      setIndex((current) => Math.min(Math.max(current, 1), totalPages) + 1);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [looping, totalPages, hovered, focused, reducedMotion]);

  if (items.length === 0) return null;

  function moveTo(target: number) {
    if (transitioning.current) return;

    if (reducedMotion) {
      const normalized = target === 0 ? totalPages : target === totalPages + 1 ? 1 : target;
      setIndex(normalized);
      return;
    }

    transitioning.current = true;
    setIsAnimating(true);
    setTransitionEnabled(true);
    setIndex(target);
  }

  function showPreviousPage() {
    if (looping) moveTo(trackIndex - 1);
  }

  function showNextPage() {
    if (looping) moveTo(trackIndex + 1);
  }

  function handleTransitionEnd(event: TransitionEvent<HTMLDivElement>) {
    if (event.propertyName !== "transform") return;

    if (trackIndex === 0 || trackIndex === totalPages + 1) {
      const normalized = trackIndex === 0 ? totalPages : 1;
      setTransitionEnabled(false);
      setIndex(normalized);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTransitionEnabled(true);
          setIsAnimating(false);
          transitioning.current = false;
        });
      });
      return;
    }

    setIsAnimating(false);
    transitioning.current = false;
  }

  return (
    <div
      role="region"
      aria-label={label}
      aria-roledescription="băng chuyền sách"
      className="relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        const nextTarget = event.relatedTarget;
        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
          setFocused(false);
        }
      }}
    >
      {looping && (
        <button
          type="button"
          onClick={showPreviousPage}
          aria-label="5 cuốn trước"
          aria-controls={viewportId}
          disabled={isAnimating}
          className="absolute top-1/2 -left-3 z-20 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface text-foreground shadow-md transition-colors hover:bg-primary hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
        >
          ←
        </button>
      )}

      <div id={viewportId} className="w-full overflow-hidden py-1">
        <div
          onTransitionEnd={handleTransitionEnd}
          className={`flex w-full ${transitionEnabled ? "transition-transform duration-700 ease-in-out" : ""} motion-reduce:transition-none`}
          style={{ transform: `translateX(-${trackIndex * 100}%)` }}
        >
          {slides.map((pageBooks, slideIndex) => (
            <div
              key={slideIndex}
              aria-hidden={slideIndex !== trackIndex}
              inert={slideIndex !== trackIndex}
              className="grid w-full min-w-full shrink-0 grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5"
            >
              {pageBooks.map((book) => (
                <div key={book.id} className="min-w-0">
                  <BookCard book={book} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {looping && (
        <>
          <button
            type="button"
            onClick={showNextPage}
            aria-label="5 cuốn tiếp theo"
            aria-controls={viewportId}
            disabled={isAnimating}
            className="absolute top-1/2 -right-3 z-20 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface text-foreground shadow-md transition-colors hover:bg-primary hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
          >
            →
          </button>
          <div className="mt-4 flex justify-center gap-1.5">
            {pages.map((_, pageIndex) => (
              <button
                key={pageIndex}
                type="button"
                onClick={() => moveTo(pageIndex + 1)}
                aria-label={`Trang ${pageIndex + 1}`}
                aria-current={activePage === pageIndex ? "true" : undefined}
                disabled={isAnimating}
                className={`h-1.5 rounded-full transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 ${
                  activePage === pageIndex ? "w-6 bg-primary" : "w-1.5 bg-line"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
