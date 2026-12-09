import Image from "next/image";
import Link from "next/link";
import bookClubIcon from "@/assets/icons/book-club.svg";
import mailIcon from "@/assets/icons/mail.svg";
import rssIcon from "@/assets/icons/rss.svg";
import { Logo } from "./header";

const columns = [
  {
    title: "Mua sắm",
    links: [
      { href: "/books", label: "Cửa hàng" },
      { href: "/categories", label: "Danh mục" },
      { href: "/authors", label: "Tác giả" },
      { href: "/reviews", label: "Đánh giá sách" },
    ],
  },
  {
    title: "Hỗ trợ",
    links: [
      { href: "/faq", label: "Câu hỏi thường gặp" },
      { href: "/track-order", label: "Tra cứu đơn hàng" },
      { href: "/contact", label: "Liên hệ" },
    ],
  },
  {
    title: "Tài khoản",
    links: [
      { href: "/login", label: "Đăng nhập" },
      { href: "/register", label: "Tạo tài khoản" },
    ],
  },
];

const legalLinks = [
  { href: "/privacy", label: "Chính sách quyền riêng tư" },
  { href: "/terms", label: "Điều khoản dịch vụ" },
];

const socialLinks = [
  { href: "/blogs", label: "Câu lạc bộ sách", icon: bookClubIcon },
  { href: "/blogs", label: "Tin tức", icon: rssIcon },
  { href: "/contact", label: "Liên hệ", icon: mailIcon },
];

export function Footer() {
  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <div className="container-page flex flex-col gap-12 pt-12 pb-7">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="col-span-2 flex flex-col gap-2 md:col-span-1">
            <Logo size="md" />
            <p className="max-w-72 text-meta leading-5.25 text-muted">
              Hiệu sách độc lập dành cho những độc giả yêu thích khám phá sách được tuyển chọn,
              giá trị xuất bản và văn hóa đọc bền vững. Chúng tôi trân trọng nghề làm sách thủ công
              và những ấn bản quý hiếm.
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
            <span>Bản quyền © BOOKSTORE. Bảo lưu mọi quyền.</span>
          </div>
          <div className="flex items-center gap-4">
            {socialLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                aria-label={link.label}
                className="transition-opacity hover:opacity-70"
              >
                <Image src={link.icon} alt="" className="h-auto w-auto" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
