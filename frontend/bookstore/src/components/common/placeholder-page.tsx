import Link from "next/link";
import { PageHeader } from "@/components/common/section-header";

/** A page whose real text the shop has not written yet. Says so instead of inventing policy. */
export function PlaceholderPage({ eyebrow, title, topics }: { eyebrow: string; title: string; topics: string[] }) {
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} />
      <div className="container-page max-w-3xl py-12">
        <p role="note" className="rounded-sm border border-line bg-cream p-4 text-sm">
          Trang này đang được hoàn thiện nội dung.
        </p>
        <h2 className="mt-10 font-serif text-2xl">Nội dung dự kiến</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-muted">
          {topics.map((topic) => (
            <li key={topic}>{topic}</li>
          ))}
        </ul>
        <p className="mt-10 text-sm">
          Bạn có thắc mắc?{" "}
          <Link href="/contact" className="underline underline-offset-4">
            Liên hệ với chúng tôi
          </Link>
          .
        </p>
      </div>
    </>
  );
}
