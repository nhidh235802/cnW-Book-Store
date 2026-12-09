import type { Metadata } from "next";
import { ButtonLink } from "@/components/common/button";
import { Icon, type IconName } from "@/components/common/icon";
import { PageHeader } from "@/components/common/section-header";

export const metadata: Metadata = { title: "Giới thiệu" };

const values: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "book-open",
    title: "Giá trị bền lâu",
    text: "Chúng tôi chọn những cuốn sách vẫn đáng đọc sau nhiều thập kỷ, không chỉ những tựa sách bán chạy nhất thời.",
  },
  {
    icon: "package",
    title: "Chăm chút từng ấn bản",
    text: "Mỗi cuốn sách đều được kiểm tra thủ công, bọc bằng giấy không axit và gửi đi trong vòng 48 giờ.",
  },
  {
    icon: "heart",
    title: "Độc giả là ưu tiên",
    text: "Đội ngũ của chúng tôi trực tiếp phản hồi mọi tin nhắn và sẵn lòng tìm ấn bản quý theo yêu cầu.",
  },
];

const stats = [
  { value: "4,800+", label: "Ấn bản tuyển chọn" },
  { value: "38", label: "Đối tác đóng sách" },
  { value: "120k", label: "Sách đã giao" },
  { value: "2014", label: "Năm thành lập" },
];

export default function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="Về chúng tôi"
        title="Hiệu sách dành cho những giá trị bền lâu"
        description="cnW Books bắt đầu từ một phòng đọc nhỏ với một kệ sách gồm những ấn bản đầu tiên được gìn giữ. Hôm nay, chúng tôi tuyển chọn sách cho những độc giả trân trọng từng cuốn sách và muốn truyền lại chúng."
      />

      <section className="container-page grid gap-12 py-16 md:grid-cols-2 md:items-center">
        <div className="space-y-4 text-sm leading-relaxed text-muted">
          <h2 className="font-serif text-3xl text-foreground">Vì sao chúng tôi tuyển chọn sách</h2>
          <p>
            Sách được xuất bản ngày càng nhiều, nhưng thời gian đọc của chúng ta thì có hạn. Chúng
            tôi tin rằng nhiệm vụ của hiệu sách là chọn lọc — đọc thật rộng để bạn có thể đọc thật
            sâu.
          </p>
          <p>
            Đội ngũ tuyển chọn đánh giá từng cuốn sách dựa trên chiều sâu tư tưởng, chất lượng bản
            dịch và độ bền của giấy, bìa. Những cuốn phù hợp sẽ được đưa lên kệ; những cuốn còn lại
            chúng tôi xin phép không giới thiệu.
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
        <h2 className="font-serif text-3xl">Bắt đầu xây dựng thư viện của bạn</h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted">
          Khám phá các kệ sách hoặc gửi lời nhắn cho chúng tôi — chúng tôi luôn sẵn lòng giúp bạn
          tìm thấy cuốn sách sẽ đồng hành lâu dài.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <ButtonLink href="/books">Xem sách</ButtonLink>
          <ButtonLink href="/contact" variant="secondary">
            Liên hệ
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
