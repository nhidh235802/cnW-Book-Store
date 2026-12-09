import Image from "next/image";
import curatorPortrait from "@/assets/images/curator.jpg";

export function CuratorNote() {
  return (
    <section className="container-page section-y">
      <div className="grid gap-8 rounded-card bg-panel p-6 shadow-card sm:p-8 lg:grid-cols-12 lg:items-center lg:p-12">
        <div className="relative aspect-4/5 overflow-hidden shadow-md sm:aspect-3/2 lg:col-span-5 lg:aspect-auto lg:h-133.75">
          <Image
            src={curatorPortrait}
            alt="Người tuyển chọn đang phục chế một cuốn sách bìa da cổ"
            fill
            sizes="(min-width: 1024px) 420px, 100vw"
            className="object-cover"
          />
        </div>

        <div className="lg:col-span-7 lg:pl-4">
          <p className="eyebrow mb-3">Ghi chú của người tuyển chọn</p>
          <h2 className="mb-4 font-serif text-[32px] leading-10 font-medium tracking-[-0.8px] text-black sm:text-heading">
            Tuyển chọn dành cho tâm hồn ham hiểu biết
          </h2>
          <blockquote className="my-4 border-l-2 border-accent pl-4.5 font-serif text-lg leading-snug font-semibold text-foreground italic sm:text-title sm:leading-[30.25px] lg:max-w-135">
            “Chúng ta đọc không phải để trốn chạy cuộc đời, mà để chạm vào những điều chân thực nhất
            — được gìn giữ trong từng lớp vải, hương giấy và nét chữ.”
          </blockquote>
          <div className="flex max-w-149 flex-col gap-4 text-copy text-muted">
            <p>
              Giữa nhịp gợi ý liên tục của các nền tảng số, chúng tôi dành chỗ cho những cuốn sách
              còn đọng lại lâu sau khi trang cuối khép lại. Mỗi ấn bản đều được chọn lọc kỹ càng,
              từ chiều sâu tư tưởng và chất lượng bản dịch đến giấy in, bìa sách cùng độ bền theo
              thời gian.
            </p>
            <p>
              Mỗi cuốn sách được chăm chút cũng góp phần gìn giữ nghề làm sách và tình yêu đọc qua
              nhiều thế hệ. Mong rằng những cuốn bạn chọn sẽ trở thành một phần của thư viện gia
              đình, được sẻ chia và trân quý theo năm tháng.
            </p>
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <div>
              <p className="text-ui font-semibold text-black">Ngô Thanh Ngân</p>
              <p className="text-label font-medium tracking-[0.55px] text-muted uppercase">
                Trưởng nhóm tuyển chọn &amp; lưu trữ
              </p>
            </div>
            <span className="h-px w-12 bg-line" aria-hidden="true" />
            <p className="text-caption font-semibold text-muted italic">Hà Nội, Việt Nam</p>
          </div>
        </div>
      </div>
    </section>
  );
}
