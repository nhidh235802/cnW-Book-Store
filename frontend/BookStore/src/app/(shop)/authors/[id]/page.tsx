import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionHeader } from "@/components/common/section-header";
import { AuthorAvatar } from "@/components/features/author/author-card";
import { BookGrid } from "@/components/features/book/book-card";
import {
  getAuthorById,
  getAuthors,
  getBooksByAuthor,
  staticParamsOrPlaceholder,
} from "@/lib/api/catalog";

export async function generateStaticParams() {
  const authors = await getAuthors();
  return staticParamsOrPlaceholder("id", authors.map((author) => author.id));
}

export async function generateMetadata({ params }: PageProps<"/authors/[id]">): Promise<Metadata> {
  const author = await getAuthorById((await params).id);
  return author ? { title: author.name, description: author.bio.slice(0, 160) } : {};
}

// Reads URL params, so it streams in behind <Suspense> (keeps navigation instant).
async function AuthorPageContent({ params }: { params: PageProps<"/authors/[id]">["params"] }) {
  const author = await getAuthorById((await params).id);
  if (!author) notFound();

  const books = await getBooksByAuthor(author.id);

  return (
    <>
      <section className="border-b border-line bg-cream">
        <div className="container-page flex flex-col gap-6 py-14 sm:flex-row sm:items-center">
          <AuthorAvatar name={author.name} className="size-24 text-3xl" />
          <div>
            {(author.title || author.meta) && (
              <p className="eyebrow mb-2">{[author.title, author.meta].filter(Boolean).join(" · ")}</p>
            )}
            <h1 className="font-serif text-4xl sm:text-5xl">{author.name}</h1>
            {author.quote && <p className="mt-3 max-w-2xl font-serif text-lg italic">“{author.quote}”</p>}
            <p className="mt-4 max-w-2xl text-sm leading-relaxed whitespace-pre-line text-muted">{author.bio}</p>
          </div>
        </div>
      </section>
      <section className="container-page py-14">
        <SectionHeader eyebrow="In the house" title={`Books by ${author.name}`} />
        {books.length > 0 ? (
          <BookGrid books={books} />
        ) : (
          <p className="py-10 text-sm text-muted">No titles by this author are in stock right now.</p>
        )}
      </section>
    </>
  );
}

export default function AuthorPage({ params }: PageProps<"/authors/[id]">) {
  return (
    <Suspense fallback={<p className="container-page py-12 text-sm text-muted">Loading…</p>}>
      <AuthorPageContent params={params} />
    </Suspense>
  );
}
