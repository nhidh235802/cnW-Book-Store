import Link from "next/link";
import type { Author } from "@/types/book";

export function AuthorAvatar({ name, className = "size-16 text-lg" }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter((part) => /^[A-Za-zÀ-ỹ]/.test(part))
    .slice(0, 2)
    .map((part) => part[0])
    .join("");
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-serif text-foreground ${className}`}
    >
      {initials}
    </span>
  );
}

export function AuthorCard({ author, bookCount }: { author: Author; bookCount: number }) {
  return (
    <Link
      href={`/authors/${author.id}`}
      className="flex gap-4 rounded-sm border border-line bg-surface p-5 transition-colors hover:border-foreground/40"
    >
      <AuthorAvatar name={author.name} />
      <div className="min-w-0">
        <h3 className="font-serif text-lg leading-tight">{author.name}</h3>
        {(author.nationality || author.born) && (
          <p className="mt-0.5 text-[11px] text-muted">
            {[author.nationality, author.born && `b. ${author.born}`].filter(Boolean).join(" · ")}
          </p>
        )}
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">{author.bio}</p>
        <p className="mt-2 text-[10px] font-semibold tracking-wide uppercase">
          {bookCount} {bookCount === 1 ? "title" : "titles"} in store
        </p>
      </div>
    </Link>
  );
}
