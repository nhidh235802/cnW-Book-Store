import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/common/icon";
import { BlogIllustration } from "@/components/features/blog/blog-card";
import { SaveArticleButton } from "@/components/features/blog/save-article-button";
import { ViewCounter } from "@/components/features/blog/view-counter";
import { getBlogPostBySlug, getBlogPosts, staticParamsOrPlaceholder } from "@/lib/api/catalog";
import { formatDate } from "@/lib/utils/format-date";

export async function generateStaticParams() {
  const posts = await getBlogPosts();
  return staticParamsOrPlaceholder("slug", posts.map((post) => post.slug));
}

export async function generateMetadata({ params }: PageProps<"/blogs/[slug]">): Promise<Metadata> {
  const post = await getBlogPostBySlug((await params).slug);
  return post ? { title: post.title, description: post.excerpt } : {};
}

// Reads URL params, so it streams in behind <Suspense> (keeps navigation instant).
async function BlogPostPageContent({ params }: { params: PageProps<"/blogs/[slug]">["params"] }) {
  const post = await getBlogPostBySlug((await params).slug);
  if (!post) notFound();

  return (
    <article className="container-page max-w-3xl py-12">
      <Link href="/blogs" className="inline-flex items-center gap-1 text-xs text-muted hover:text-foreground">
        <Icon name="chevron-left" size={12} /> Tạp chí văn học
      </Link>
      <p className="eyebrow mt-8">
        {post.topic && `${post.topic} · `}
        {formatDate(post.date)} · {post.readMinutes} phút đọc
      </p>
      <h1 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">{post.title}</h1>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Tác giả: {post.author}</p>
        <SaveArticleButton key={post.id} postId={post.id} slug={post.slug} />
      </div>
      <ViewCounter slug={post.slug} />
      <BlogIllustration post={post} className="mt-8 aspect-16/8 rounded-sm" />
      {/* Article HTML is authored by staff in the admin site and sanitised by the backend. */}
      <div
        className="mt-10 font-serif text-lg leading-relaxed break-words text-foreground/90 [&_a]:underline [&_blockquote]:mb-6 [&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-4 [&_h2]:mt-10 [&_h2]:mb-4 [&_h2]:text-2xl [&_h3]:mt-8 [&_h3]:mb-3 [&_h3]:text-xl [&_img]:mb-6 [&_img]:h-auto [&_img]:max-w-full [&_ol]:mb-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-6 [&_pre]:mb-6 [&_pre]:overflow-x-auto [&_table]:mb-6 [&_td]:border [&_td]:border-line [&_td]:px-2 [&_th]:border [&_th]:border-line [&_th]:px-2 [&_ul]:mb-6 [&_ul]:list-disc [&_ul]:pl-6"
        dangerouslySetInnerHTML={{ __html: post.contentHtml }}
      />
      {post.tags.length > 0 && (
        <ul className="mt-10 flex flex-wrap gap-2">
          {post.tags.map((tag) => (
            <li key={tag} className="rounded-full bg-cream px-3 py-1 text-xs text-muted">
              {tag}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export default function BlogPostPage({ params }: PageProps<"/blogs/[slug]">) {
  return (
    <Suspense fallback={<p className="container-page py-12 text-sm text-muted">Đang tải…</p>}>
      <BlogPostPageContent params={params} />
    </Suspense>
  );
}
