import Image, { type StaticImageData } from "next/image";
import type { CoverStyle } from "@/types/book";
import { cn } from "@/lib/utils/cn";

interface BookCoverProps {
  title: string;
  authorName: string;
  cover: CoverStyle;
  /** Cover photograph; when present it replaces the typographic cover. */
  image?: StaticImageData | string;
  /** Layout hint for next/image when a photograph is shown. */
  sizes?: string;
  className?: string;
}

/** Book cover: the photograph when we have one, otherwise a CSS typographic cover. */
export function BookCover({
  title,
  authorName,
  cover,
  image,
  sizes = "(min-width: 1024px) 240px, 50vw",
  className,
}: BookCoverProps) {
  if (image) {
    return (
      <div className={cn("relative aspect-2/3 w-full overflow-hidden bg-cream", className)}>
        <Image
          src={image}
          alt={`${title} by ${authorName}`}
          fill
          sizes={sizes}
          unoptimized={typeof image === "string"}
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "@container relative aspect-3/4 w-full overflow-hidden rounded-xs shadow-[4px_6px_14px_rgba(40,28,10,0.18)]",
        className,
      )}
      style={{ background: cover.bg, color: cover.fg }}
    >
      <div className="absolute inset-y-0 left-0 w-[5%] bg-black/15" />
      <div className="absolute inset-y-0 left-[5%] w-px bg-white/25" />
      <div className="flex h-full flex-col justify-between py-[12%] pr-[10%] pl-[15%]">
        <span className="text-[6cqw] tracking-[0.18em] uppercase opacity-75">{authorName}</span>
        <div>
          <div className="mb-[6cqw] h-[1.5cqw] w-[22cqw]" style={{ background: cover.accent }} />
          <h3 className="font-serif text-[11cqw] leading-[1.08] font-semibold">{title}</h3>
        </div>
        <span className="text-[5cqw] tracking-[0.22em] uppercase" style={{ color: cover.accent }}>
          BOOKSTORE Editions
        </span>
      </div>
    </div>
  );
}
