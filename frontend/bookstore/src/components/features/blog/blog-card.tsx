import Image from "next/image";
import Link from "next/link";
import arrowRightSm from "@/assets/icons/arrow-right-sm.svg";
import { Icon } from "@/components/common/icon";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format-date";
import type { BlogPost } from "@/types/blog";

export function BlogMeta({ post }: { post: BlogPost }) {
  return (
    <p className="flex gap-2 text-label font-medium tracking-[0.55px] text-muted uppercase">
      <span>{post.topic && `${post.topic} · `}{formatDate(post.date, "short")}</span>
      <span aria-hidden="true">·</span>
      <span>{post.readMinutes} phút đọc</span>
    </p>
  );
}

/** Article photograph, or a warm gradient placeholder when the post has none. */
export function BlogIllustration({ post, className = "aspect-16/10" }: { post: BlogPost; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden bg-cream", className)} style={post.imageUrl ? undefined : { background: post.tone }}>
      {post.imageUrl ? (
        <Image
          src={post.imageUrl}
          unoptimized
          alt=""
          fill
          sizes="(min-width: 768px) 33vw, 100vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      ) : (
        <Icon
          name="book-open"
          size={64}
          strokeWidth={0.8}
          className="absolute right-6 bottom-4 text-white/25"
        />
      )}
    </div>
  );
}

export function BlogCard({ post }: { post: BlogPost }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-card bg-surface shadow-xs transition-shadow hover:shadow-md">
      <Link href={`/blogs/${post.slug}`}>
        <BlogIllustration post={post} className="h-57.5" />
      </Link>
      <div className="flex flex-1 flex-col p-7">
        <BlogMeta post={post} />
        <h3 className="mt-1 font-serif text-title font-semibold text-black">
          <Link href={`/blogs/${post.slug}`} className="hover:underline">
            {post.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 text-meta leading-5.25 text-muted">{post.excerpt}</p>
        <Link
          href={`/blogs/${post.slug}`}
          className="mt-auto inline-flex items-center gap-1 pt-6.5 text-caption font-semibold text-black"
        >
          Đọc bài viết <Image src={arrowRightSm} alt="" className="h-auto w-auto" />
        </Link>
      </div>
    </article>
  );
}
