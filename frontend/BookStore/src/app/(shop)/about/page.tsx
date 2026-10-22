import type { Metadata } from "next";
import { ButtonLink } from "@/components/common/button";
import { Icon, type IconName } from "@/components/common/icon";
import { PageHeader } from "@/components/common/section-header";

export const metadata: Metadata = { title: "About" };

const values: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "book-open",
    title: "Permanence over trend",
    text: "We stock books worth rereading in thirty years, not just this season’s bestsellers.",
  },
  {
    icon: "package",
    title: "Archival care",
    text: "Every copy is inspected by hand, wrapped in acid-free tissue, and shipped within 48 hours.",
  },
  {
    icon: "heart",
    title: "Reader first",
    text: "Our librarians answer every message personally and will hunt down rare editions on request.",
  },
];

const stats = [
  { value: "4,800+", label: "Curated editions" },
  { value: "38", label: "Partner binderies" },
  { value: "120k", label: "Books delivered" },
  { value: "2014", label: "Founded" },
];

export default function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="Our house"
        title="A Bookshop Built to Last"
        description="cnW Books began as a small reading room and a single shelf of rescued first editions. Today we are a curated house for readers who keep their books — and pass them on."
      />

      <section className="container-page grid gap-12 py-16 md:grid-cols-2 md:items-center">
        <div className="space-y-4 text-sm leading-relaxed text-muted">
          <h2 className="font-serif text-3xl text-foreground">Why we curate</h2>
          <p>
            There are more books in print than ever, and less time to read them. We believe a
            bookshop’s job is to choose — to read widely so you can read well.
          </p>
          <p>
            Our curators appraise every title for the clarity of its ideas, the quality of its
            translation, and the endurance of its paper and binding. What passes is catalogued on our
            shelves; what doesn’t, we simply leave out.
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-4">
          {stats.map((stat) => (
            <div key={stat.label} className="flex flex-col-reverse rounded-sm border border-line bg-surface p-6">
              <dt className="eyebrow mt-2">{stat.label}</dt>
              <dd className="font-serif text-3xl">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="bg-cream py-16">
        <div className="container-page grid gap-4 md:grid-cols-3">
          {values.map((value) => (
            <div key={value.title} className="rounded-sm bg-surface p-6">
              <Icon name={value.icon} size={20} className="text-accent" />
              <h3 className="mt-4 font-serif text-xl">{value.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{value.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page py-16 text-center">
        <h2 className="font-serif text-3xl">Begin your library</h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted">
          Browse our shelves or write to us — we love helping readers find their next lifelong book.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <ButtonLink href="/books">Shop Books</ButtonLink>
          <ButtonLink href="/contact" variant="secondary">
            Contact us
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
