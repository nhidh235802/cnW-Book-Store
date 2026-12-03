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
  /** Extra photos, in the shop's order. */
  images: string[];
}

/** The cover, with thumbnails to look at the other photos when there are any. */
export function BookGallery({ title, authorName, cover, coverUrl, images }: BookGalleryProps) {
  const photos = [...new Set(coverUrl ? [coverUrl, ...images] : images)];
  const [selected, setSelected] = useState(0);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-1 items-center justify-center bg-[#f1ede4] px-[18%] py-[12%]">
        <BookCover title={title} authorName={authorName} cover={cover} image={photos[selected] ?? coverUrl} />
      </div>
      {photos.length > 1 && (
        <ul aria-label="Book photos" className="flex flex-wrap gap-2">
          {photos.map((url, index) => (
            <li key={url}>
              <button
                type="button"
                aria-label={`Show photo ${index + 1} of ${photos.length}`}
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
