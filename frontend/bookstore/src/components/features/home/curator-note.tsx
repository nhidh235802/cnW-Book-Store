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
          <p className="eyebrow mb-1">Ghi chú của người tuyển chọn · Số 88</p>
          <h2 className="mb-4 font-serif text-[32px] leading-10 font-medium tracking-[-0.8px] text-black sm:text-heading">
            Tuyển chọn dành cho tâm hồn ham hiểu biết
          </h2>
          <blockquote className="my-4 border-l-2 border-accent pl-4.5 font-serif text-lg leading-snug font-semibold text-foreground italic sm:text-title sm:leading-[30.25px] lg:max-w-135">
            “Chúng ta đọc không phải để trốn chạy cuộc đời, mà để chạm vào những điều chân thực nhất
            — được gìn giữ trong từng lớp vải, hương giấy và nét chữ.”
          </blockquote>
          <div className="flex max-w-149 flex-col gap-4 text-copy text-muted">
            <p>
              Trong thời đại mà các bảng tin thuật toán chi phối thói quen đọc chóng qua, hiệu sách
              của chúng tôi vẫn trân trọng những giá trị bền lâu. Mỗi cuốn sách trong bộ sưu tập đều
              được thẩm định kỹ lưỡng về nội dung lẫn hình thức: từ sự mạch lạc trong tư tưởng của tác
              giả, độ trung thực của bản dịch đến độ bền của giấy.
            </p>
            <p>
              Khi cầm trên tay một cuốn sách của chúng tôi, bạn đang tiếp nối truyền thống đóng sách
              đã trường tồn qua bao thế hệ. Hãy cùng xây dựng một thư viện riêng để con cháu bạn cũng
              nâng niu như thế.
            </p>
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <div>
              <p className="text-ui font-semibold text-black">Marcus H. Holloway</p>
              <p className="text-label font-medium tracking-[0.55px] text-muted uppercase">
                Trưởng nhóm tuyển chọn &amp; lưu trữ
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
