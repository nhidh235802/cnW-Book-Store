import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccountSection } from "@/components/features/account/account-section";
import { BlogMeta } from "@/components/features/blog/blog-card";
import { RemoveSavedButton } from "@/components/features/blog/remove-saved-button";
import { Pagination } from "@/components/features/book/pagination";
import { getSavedArticles } from "@/lib/api/account";

export const metadata: Metadata = { title: "Bài viết đã lưu" };

const PATH = "/account/saved-articles";

// Reads the query string, so it streams in behind <Suspense>.
async function Saved({ searchParams }: { searchParams: PageProps<"/account/saved-articles">["searchParams"] }) {
  const page = Math.max(1, Math.trunc(Number((await searchParams).page)) || 1);
  const { posts, meta } = await getSavedArticles(page);

  return (
    <>
      {posts.length === 0 ? (
        <p className="text-sm text-muted">
          Chưa có bài viết nào. Hãy lưu bài viết từ{" "}
          <Link href="/blogs" className="underline underline-offset-4">
            mục bài viết
          </Link>
          .
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-sm border border-line bg-surface px-5">
          {posts.map((post) => (
            <li key={post.id} className="flex flex-wrap items-start gap-3 py-4">
              <div className="min-w-0 flex-1">
                <Link href={`/blogs/${post.slug}`} className="font-serif text-lg break-words hover:underline">
                  {post.title}
                </Link>
                <BlogMeta post={post} />
                {post.excerpt && <p className="mt-1 line-clamp-2 text-sm text-muted">{post.excerpt}</p>}
              </div>
              <RemoveSavedButton postId={post.id} title={post.title} />
            </li>
          ))}
        </ul>
      )}

      <Pagination page={page} totalPages={meta?.totalPages ?? 1} basePath={PATH} params={{}} />
    </>
  );
}

export default function SavedArticlesPage({ searchParams }: PageProps<"/account/saved-articles">) {
  return (
    <AccountSection title="Bài viết đã lưu" description="Những bài viết bạn đã lưu để đọc sau.">
    <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <Saved searchParams={searchParams} />
      </Suspense>
    </AccountSection>
  );
}
