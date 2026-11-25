import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/common/icon";
import { BlogIllustration } from "@/components/features/blog/blog-card";
import { getBlogPostById, getBlogPosts } from "@/lib/api/catalog";
import { formatDate } from "@/lib/utils/format-date";

export async function generateStaticParams() {
  const posts = await getBlogPosts();
  return posts.map((post) => ({ id: post.id }));
}

export async function generateMetadata({ params }: PageProps<"/blogs/[id]">): Promise<Metadata> {
  const post = await getBlogPostById((await params).id);
  return post ? { title: post.title, description: post.excerpt } : {};
}

// Reads URL params, so it streams in behind <Suspense> (keeps navigation instant).
async function BlogPostPageContent({ params }: { params: PageProps<"/blogs/[id]">["params"] }) {
  const post = await getBlogPostById((await params).id);
  if (!post) notFound();

  return (
    <article className="container-page max-w-3xl py-12">
      <Link href="/blogs" className="inline-flex items-center gap-1 text-xs text-muted hover:text-foreground">
        <Icon name="chevron-left" size={12} /> The Literary Journal
      </Link>
      <p className="eyebrow mt-8">
        {formatDate(post.date)} · {post.readMinutes} min read
      </p>
      <h1 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">{post.title}</h1>
      <p className="mt-4 text-sm text-muted">By {post.author}</p>
      <BlogIllustration post={post} className="mt-8 aspect-16/8 rounded-sm" />
      <div className="mt-10 space-y-6 font-serif text-lg leading-relaxed text-foreground/90">
        {post.content.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>
    </article>
  );
}

export default function BlogPostPage({ params }: PageProps<"/blogs/[id]">) {
  return (
    <Suspense fallback={<p className="container-page py-12 text-sm text-muted">Loading…</p>}>
      <BlogPostPageContent params={params} />
    </Suspense>
  );
}
