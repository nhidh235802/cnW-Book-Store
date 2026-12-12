"use client";

import Image from "next/image";
import { useState } from "react";
import { BookCover } from "@/components/common/book-cover";
import { cn } from "@/lib/utils/cn";
import type { CoverStyle } from "@/types/book";

interface BookGalleryProps {
  title: string;
  authorName: string;
  cover: CoverStyle;
  coverUrl?: string;
  badge?: string;
  /** Extra photos, in the shop's order. */
  images: string[];
}

/** The cover, with thumbnails to look at the other photos when there are any. */
export function BookGallery({ title, authorName, cover, coverUrl, badge, images }: BookGalleryProps) {
  const photos = [...new Set(coverUrl ? [coverUrl, ...images] : images)];
  const [selected, setSelected] = useState(0);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative mx-auto aspect-[2/3] w-full max-w-[340px] overflow-hidden rounded-xl shadow-md">
        <BookCover
          title={title}
          authorName={authorName}
          cover={cover}
          image={photos[selected] ?? coverUrl}
          sizes="(min-width: 640px) 340px, 100vw"
          className="!absolute !inset-0 !aspect-auto !h-full !w-full !rounded-none !shadow-none"
        />
        {badge && (
          <span className="absolute top-3 left-3 z-10 rounded-md bg-orange-600 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
            {badge}
          </span>
        )}
      </div>
      {photos.length > 1 && (
        <ul aria-label="Ảnh sách" className="flex flex-wrap gap-2">
          {photos.map((url, index) => (
            <li key={url}>
              <button
                type="button"
                aria-label={`Xem ảnh ${index + 1} trên ${photos.length}`}
                aria-pressed={index === selected}
                onClick={() => setSelected(index)}
                className={cn(
                  "block border p-0.5",
                  index === selected ? "border-foreground" : "border-line hover:border-foreground/40",
                )}
              >
                <Image src={url} alt="" width={56} height={72} unoptimized className="h-18 w-14 object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
