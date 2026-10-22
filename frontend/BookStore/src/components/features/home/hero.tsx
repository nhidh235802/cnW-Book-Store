import Image from "next/image";
import Link from "next/link";
import arrowRightWhite from "@/assets/icons/arrow-right-white.svg";
import heroBooks from "@/assets/images/hero-books.jpg";
import { ButtonLink } from "@/components/common/button";
import { formatPrice } from "@/lib/utils/format-price";

const stats = [
  { value: "4,800+", label: "Curated editions" },
  { value: "100%", label: "Acid-free paper" },
  { value: "48h", label: "Archival packaging" },
];

export function Hero() {
  return (
    <section className="container-page pt-4 pb-12">
      <div className="grid items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <p className="eyebrow mb-2 flex items-center gap-1">
            <span className="size-2 rounded-pill bg-tan" aria-hidden="true" />
            Spring bibliographic curation · Vol. XIV
          </p>
          <h1 className="mb-4 font-serif text-[40px] leading-[1.08] font-semibold tracking-[-1px] text-foreground sm:text-display">
            Books That Stay With You
          </h1>
          <p className="mb-7 max-w-xl text-base leading-relaxed text-muted sm:text-lead">
            An intimate assembly of enduring prose, physical typography, and archival bindings. We
            curate volumes shaped by relentless intellect and patient craftsmanship—designed to live
            on your nightstand for decades.
          </p>
          <div className="flex flex-wrap gap-4">
            <ButtonLink href="/books" className="shadow-md">
              Shop Books <Image src={arrowRightWhite} alt="" />
            </ButtonLink>
            <ButtonLink href="/categories" variant="secondary">
              Explore Categories
            </ButtonLink>
          </div>
          <dl className="mt-12 flex flex-wrap items-center gap-x-7 gap-y-4 pt-4">
            {stats.map((stat, index) => (
              <div key={stat.label} className="flex items-center gap-7">
                {index > 0 && <span className="h-8 w-px bg-line" aria-hidden="true" />}
                <div className="flex flex-col-reverse">
                  <dt className="text-caption font-semibold text-ink-soft uppercase">{stat.label}</dt>
                  <dd className="font-serif text-title font-semibold text-black">{stat.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>

        <Link
          href="/books"
          className="group relative flex aspect-4/5 overflow-hidden sm:aspect-4/3 rounded-card bg-cream p-7 shadow-xl lg:col-span-6 lg:aspect-auto lg:h-145"
        >
          <div className="relative flex-1 overflow-hidden">
            <Image
              src={heroBooks}
              alt="A stack of cloth-bound classics on a reading table"
              fill
              priority
              sizes="(min-width: 1024px) 512px, 100vw"
              className="object-cover transition-transform duration-700 group-hover:scale-[1.02]"
            />
          </div>
          <div className="absolute inset-x-6 bottom-6 flex items-center justify-between gap-4 bg-background/90 p-4 shadow-lg backdrop-blur-[6px]">
            <div>
              <p className="eyebrow">Collector’s edition</p>
              <p className="font-serif text-lg font-semibold text-black sm:text-title">
                The Architecture of Prose
              </p>
            </div>
            <span className="text-ui font-semibold text-black">{formatPrice(45)}</span>
          </div>
        </Link>
      </div>
    </section>
  );
}
