import Image from "next/image";
import starIcon from "@/assets/icons/star.svg";
import { cn } from "@/lib/utils/cn";

const STAR_PATH =
  "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z";

export function Star({ filled = true, size = 12 }: { filled?: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={filled ? "fill-star" : "fill-line"}
    >
      <path d={STAR_PATH} />
    </svg>
  );
}

export function Stars({ value, size = 14, className }: { value: number; size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex gap-0.5", className)} aria-label={`${value} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} filled={n <= Math.round(value)} size={size} />
      ))}
    </span>
  );
}

/** Single star with the score, e.g. "★ 4.9 / 5.0" on book cards. */
export function RatingBadge({ value, suffix = "/ 5.0" }: { value: number; suffix?: string }) {
  return (
    <p className="flex items-center gap-1 text-label tracking-[0.88px]">
      <Image src={starIcon} alt="" className="h-auto w-auto" />
      <span className="font-semibold text-black">{value.toFixed(1)}</span>
      <span className="font-medium text-muted">{suffix}</span>
    </p>
  );
}
