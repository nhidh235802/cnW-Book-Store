import type { Metadata } from "next";
import { PageHeader } from "@/components/common/section-header";
import { AuthorCard } from "@/components/features/author/author-card";
import { getAuthors } from "@/lib/api/catalog";

export const metadata: Metadata = { title: "Tác giả" };

export default async function AuthorsPage() {
  const authors = await getAuthors();

  return (
    <>
      <PageHeader
        eyebrow="Những tiếng nói văn chương"
        title="Tác giả"
        description="Các nhà văn, triết gia, kỹ sư và nhà tiểu luận có tác phẩm mà chúng tôi trân trọng giới thiệu."
      />
      <div className="container-page grid gap-4 py-12 md:grid-cols-2 lg:grid-cols-3">
        {authors.map((author) => (
          <AuthorCard key={author.id} author={author} />
        ))}
      </div>
    </>
  );
}
