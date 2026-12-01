import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/common/icon";
import { PageHeader } from "@/components/common/section-header";
import { BlogCard, BlogIllustration, BlogMeta } from "@/components/features/blog/blog-card";
import { getBlogPosts, getFeaturedPost } from "@/lib/api/catalog";

export const metadata: Metadata = { title: "The Literary Journal" };

export default async function BlogsPage() {
  const [featuredPost, posts] = await Promise.all([getFeaturedPost(), getBlogPosts(13)]);
  const featured = featuredPost ?? posts[0];
  const rest = posts.filter((post) => post.id !== featured?.id).slice(0, 12);

  return (
    <>
      <PageHeader
        eyebrow="Essays & inquiries"
        title="The Literary Journal"
        description="Dispatches from our curators on reading, binding, printing history, and the long life of books."
      />
      <div className="container-page space-y-12 py-12">
        {featured && (
          <Link
            href={`/blogs/${featured.slug}`}
            className="group grid overflow-hidden rounded-sm bg-surface shadow-[0_1px_2px_rgba(40,28,10,0.06)] md:grid-cols-2"
          >
            <BlogIllustration post={featured} className="aspect-16/10 md:aspect-auto md:min-h-80" />
            <div className="flex flex-col justify-center p-8">
              <p className="eyebrow mb-3 text-accent">Featured dispatch</p>
              <BlogMeta post={featured} />
              <h2 className="mt-3 font-serif text-3xl leading-tight group-hover:underline">{featured.title}</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">{featured.excerpt}</p>
              <span className="mt-6 inline-flex items-center gap-1 text-xs font-semibold">
                Read Dispatch <Icon name="arrow-right" size={12} />
              </span>
            </div>
          </Link>
        )}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rest.map((post) => (
            <BlogCard key={post.id} post={post} />
          ))}
        </div>
      </div>
    </>
  );
}
