import type { Metadata } from "next";
import { PageHeader } from "@/components/common/section-header";
import { AuthorCard } from "@/components/features/author/author-card";
import { getAuthors } from "@/lib/api/catalog";

export const metadata: Metadata = { title: "Authors" };

export default async function AuthorsPage() {
  const authors = await getAuthors();

  return (
    <>
      <PageHeader
        eyebrow="The voices"
        title="Authors"
        description="Novelists, philosophers, engineers, and essayists whose work we are proud to keep on our shelves."
      />
      <div className="container-page grid gap-4 py-12 md:grid-cols-2 lg:grid-cols-3">
        {authors.map((author) => (
          <AuthorCard key={author.id} author={author} bookCount={author.bookCount} />
        ))}
      </div>
    </>
  );
}
