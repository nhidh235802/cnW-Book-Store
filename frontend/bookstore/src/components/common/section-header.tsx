import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import arrowRight from "@/assets/icons/arrow-right.svg";
import { cn } from "@/lib/utils/cn";

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  action?: { href: string; label: string; icon?: StaticImageData };
  aside?: ReactNode;
}

export function SectionHeader({ eyebrow, title, action, aside }: SectionHeaderProps) {
  return (
    <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-1">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="font-serif text-[32px] leading-10 font-medium tracking-[-0.8px] text-black sm:text-heading">
          {title}
        </h2>
      </div>
      {action && (
        <Link
          href={action.href}
          className="inline-flex shrink-0 items-center gap-1 text-meta text-muted transition-colors hover:text-foreground"
        >
          {action.label}
          <Image src={action.icon ?? arrowRight} alt="" className="h-auto w-auto" />
        </Link>
      )}
      {aside && <div className="max-w-96 text-meta text-muted">{aside}</div>}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <section className="bg-cream">
      <div className={cn("container-page", eyebrow ? "py-12 sm:py-16" : "py-8 sm:py-12")}>
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h1 className="font-serif text-4xl font-semibold sm:text-display">{title}</h1>
        {description && <p className="mt-4 max-w-2xl text-lead text-muted">{description}</p>}
      </div>
    </section>
  );
}
