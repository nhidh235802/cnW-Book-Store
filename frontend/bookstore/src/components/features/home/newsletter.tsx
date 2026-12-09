"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import watermark from "@/assets/images/newsletter-watermark.svg";
import { subscribeNewsletter } from "@/lib/api/checkout";
import { errorMessage } from "@/lib/api/client";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Newsletter() {
  const [subscribed, setSubscribed] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("email")?.toString().trim() ?? "";
    if (!EMAIL_PATTERN.test(email)) {
      setError("Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await subscribeNewsletter(email);
      setSubscribed(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="container-page section-y">
      <div className="relative overflow-hidden rounded-card bg-primary px-6 py-12 shadow-xl sm:px-12">
        <Image
          src={watermark}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -bottom-12 hidden select-none md:block"
        />

        <div className="relative mx-auto flex max-w-2xl flex-col items-center text-center">
          <p className="mb-1 text-label font-medium tracking-[1.1px] text-accent-soft uppercase">
            Bản tin văn học hai tuần một lần
          </p>
          <h2 className="mb-2 font-serif text-[32px] leading-10 font-medium tracking-[-0.8px] text-white sm:text-heading">
            Tham gia cộng đồng yêu sách
          </h2>
          <p className="mb-7 text-base leading-relaxed text-mist sm:text-lead">
            Nhận bài viết chuyên sâu, quyền tiếp cận sớm các ấn bản in giới hạn và gợi ý đọc sách
            được tuyển chọn trực tiếp từ đội ngũ của chúng tôi.
          </p>

          {subscribed ? (
            <p role="status" className="text-ui text-accent-soft">
              Cảm ơn bạn — bản tin tiếp theo sẽ sớm được gửi đến.
            </p>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="flex w-full max-w-md flex-col gap-2 sm:flex-row"
            >
              <div className="flex flex-1 flex-col text-left">
                <input
                  type="email"
                  name="email"
                  placeholder="Nhập địa chỉ email của bạn..."
                  aria-label="Địa chỉ email"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "newsletter-error" : undefined}
                  onChange={() => error && setError("")}
                  className="h-10 w-full bg-white px-4 text-meta text-foreground outline-none placeholder:text-subtle focus:ring-2 focus:ring-accent-soft"
                />
                {error && (
                  <p id="newsletter-error" className="mt-1.5 text-meta text-accent-soft">
                    {error}
                  </p>
                )}
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="h-10 bg-accent px-7 text-ui font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
              >
                Đăng ký
              </button>
            </form>
          )}

          <p className="mt-4 text-meta text-mist/70">
            Không thư rác tiếp thị hay khuyến mãi nhất thời. Xem{" "}
            <Link href="/privacy" className="underline hover:text-mist">
              Chính sách quyền riêng tư
            </Link>
            . Bạn có thể hủy đăng ký bất cứ lúc nào chỉ với một lần nhấn.
          </p>
        </div>
      </div>
    </section>
  );
}
