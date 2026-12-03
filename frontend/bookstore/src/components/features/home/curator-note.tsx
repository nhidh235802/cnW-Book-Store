import Image from "next/image";
import curatorPortrait from "@/assets/images/curator.jpg";

export function CuratorNote() {
  return (
    <section className="container-page section-y">
      <div className="grid gap-8 rounded-card bg-panel p-6 shadow-card sm:p-8 lg:grid-cols-12 lg:items-center lg:p-12">
        <div className="relative aspect-4/5 overflow-hidden shadow-md sm:aspect-3/2 lg:col-span-5 lg:aspect-auto lg:h-133.75">
          <Image
            src={curatorPortrait}
            alt="A curator restoring an antique leather-bound book"
            fill
            sizes="(min-width: 1024px) 420px, 100vw"
            className="object-cover"
          />
        </div>

        <div className="lg:col-span-7 lg:pl-4">
          <p className="eyebrow mb-1">The curator’s note · Issue 88</p>
          <h2 className="mb-4 font-serif text-[32px] leading-10 font-medium tracking-[-0.8px] text-black sm:text-heading">
            Curated for the Inquisitive Mind
          </h2>
          <blockquote className="my-4 border-l-2 border-accent pl-4.5 font-serif text-lg leading-snug font-semibold text-foreground italic sm:text-title sm:leading-[30.25px] lg:max-w-135">
            “We read not to escape existence, but to encounter its unvarnished weight—bound in
            cloth, scent, and typographic devotion.”
          </blockquote>
          <div className="flex max-w-149 flex-col gap-4 text-copy text-muted">
            <p>
              In an era where algorithmic feeds dictate ephemeral reading habits, our boutique
              remains committed to permanence. Every title catalogued within our collection passes
              through rigorous physical and intellectual appraisal: examining the author’s clarity of
              thesis, the integrity of translation, and the physical endurance of paper stock.
            </p>
            <p>
              When you hold one of our volumes, you are engaging with bookbinding traditions that
              have outlived empires. We welcome you to build a personal library that your
              grandchildren will handle with the same reverence.
            </p>
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <div>
              <p className="text-ui font-semibold text-black">Marcus H. Holloway</p>
              <p className="text-label font-medium tracking-[0.55px] text-muted uppercase">
                Chief curator &amp; archivist
              </p>
            </div>
            <span className="h-px w-12 bg-line" aria-hidden="true" />
            <p className="text-caption font-semibold text-muted italic">Edinburgh, Scotland</p>
          </div>
        </div>
      </div>
    </section>
  );
}
