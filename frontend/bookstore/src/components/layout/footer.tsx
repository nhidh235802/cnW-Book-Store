import Image from "next/image";
import Link from "next/link";
import bookClubIcon from "@/assets/icons/book-club.svg";
import mailIcon from "@/assets/icons/mail.svg";
import rssIcon from "@/assets/icons/rss.svg";
import { Logo } from "./header";

const columns = [
  {
    title: "Shop",
    links: [
      { href: "/books", label: "Shop" },
      { href: "/categories", label: "Categories" },
      { href: "/authors", label: "Authors" },
      { href: "/books?sort=newest", label: "New Arrivals" },
      { href: "/books?sort=featured", label: "Best Sellers" },
      { href: "/reviews", label: "Reader Reviews" },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/faq", label: "FAQ" },
      { href: "/track-order", label: "Track Order" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/login", label: "Sign In" },
      { href: "/register", label: "Create Account" },
    ],
  },
];

const legalLinks = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
];

const socialLinks = [
  { href: "/blogs", label: "Book Club", icon: bookClubIcon },
  { href: "/blogs", label: "Press Feed", icon: rssIcon },
  { href: "/contact", label: "Correspondence", icon: mailIcon },
];

export function Footer() {
  return (
    <footer className="mt-auto bg-cream">
      <div className="container-page flex flex-col gap-12 pt-12 pb-7">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="col-span-2 flex flex-col gap-2 md:col-span-1">
            <Logo size="md" />
            <p className="max-w-72 text-meta leading-5.25 text-muted">
              An independent boutique bookseller dedicated to curated discovery, bibliographic
              provenance, and enduring literary culture. Purveyors of physical craft and rare
              unbleached bindings.
            </p>
          </div>
          {columns.map((column) => (
            <div key={column.title} className="flex flex-col gap-4">
              <h4 className="text-caption font-semibold tracking-[0.6px] text-black uppercase">
                {column.title}
              </h4>
              <ul className="flex flex-col gap-2">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-meta text-ink-soft transition-colors hover:text-black"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col-reverse gap-4 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-7 gap-y-1 text-meta text-muted">
            {legalLinks.map((link) => (
              <Link key={link.label} href={link.href} className="hover:text-black">
                {link.label}
              </Link>
            ))}
            <span>Copyright © BOOKSTORE. All rights reserved.</span>
          </div>
          <div className="flex items-center gap-4">
            {socialLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                aria-label={link.label}
                className="transition-opacity hover:opacity-70"
              >
                <Image src={link.icon} alt="" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
