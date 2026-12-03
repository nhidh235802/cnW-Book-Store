import Image from "next/image";
import Link from "next/link";
import type { Author } from "@/types/book";

interface AuthorAvatarProps {
  name: string;
  photoUrl?: string;
  className?: string;
}

/** A person's photo, or their initials. Used for authors and for the signed-in member. */
export function AuthorAvatar({ name, photoUrl, className = "size-16 text-lg" }: AuthorAvatarProps) {
  // data: is the preview of a photo that has been picked but not uploaded yet.
  if (photoUrl && /^(https?:\/\/|data:image\/)/i.test(photoUrl)) {
    return (
      <span className={`relative shrink-0 overflow-hidden rounded-full bg-accent-soft ${className}`}>
        <Image src={photoUrl} alt={`Portrait of ${name}`} fill sizes="96px" unoptimized className="object-cover" />
      </span>
    );
  }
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

export function AuthorCard({ author, bookCount = author.bookCount }: { author: Author; bookCount?: number }) {
  return (
    <Link
      href={`/authors/${author.id}`}
      className="flex gap-4 rounded-sm border border-line bg-surface p-5 transition-colors hover:border-foreground/40"
    >
      <AuthorAvatar name={author.name} photoUrl={author.photoUrl} />
      <div className="min-w-0">
        <h3 className="font-serif text-lg leading-tight">{author.name}</h3>
        {author.bio && <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">{author.bio}</p>}
        <p className="mt-2 text-[10px] font-semibold tracking-wide uppercase">
          {bookCount} {bookCount === 1 ? "title" : "titles"} in store
        </p>
      </div>
    </Link>
  );
}
