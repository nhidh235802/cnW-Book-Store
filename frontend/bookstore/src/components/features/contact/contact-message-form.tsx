"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Field, TextAreaField } from "@/components/common/input";
import { sendContactMessage } from "@/lib/api/checkout";
import { errorMessage } from "@/lib/api/client";
import { useSignedIn } from "@/lib/hooks/use-signed-in";

const SIGN_IN = "/login?next=%2Fcontact";

export function ContactMessageForm() {
  const signedIn = useSignedIn();
  // Whether the server linked the message to an account.
  const [sent, setSent] = useState<"member" | "guest">();
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    setSubmitting(true);
    setError(undefined);
    try {
      const { accessToken } = await sendContactMessage({
        name: text("name"),
        email: text("email"),
        phone: text("phone") || undefined,
        subject: text("subject"),
        message: text("message"),
      });
      setSent(accessToken ? "guest" : "member");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-sm border border-line bg-surface p-8 text-center">
        <p className="font-serif text-2xl">Đã nhận được tin nhắn</p>
        <p className="mt-2 text-sm text-muted">
          {sent === "member" ? (
            <>
              Câu trả lời sẽ xuất hiện trong mục{" "}
              <Link href="/account/messages" className="underline underline-offset-4">
                Tin nhắn
              </Link>{" "}
              của bạn. Chúng tôi không gửi câu trả lời qua email.
            </>
          ) : (
            <>
              Bạn đã gửi tin nhắn khi chưa đăng nhập nên sẽ không có trang để xem câu trả lời.{" "}
              <Link href={SIGN_IN} className="underline underline-offset-4">
                Đăng nhập
              </Link>{" "}
              trước khi gửi tin nhắn lần sau để xem câu trả lời.
            </>
          )}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-sm border border-line bg-surface p-6 sm:p-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Họ và tên" name="name" autoComplete="name" maxLength={100} required />
        <Field label="Email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Điện thoại (không bắt buộc)" name="phone" type="tel" autoComplete="tel" maxLength={15} />
        <Field label="Chủ đề" name="subject" placeholder="Hỏi về đơn hàng, tìm sách quý..." maxLength={200} required />
      </div>
      <TextAreaField label="Tin nhắn" name="message" maxLength={5000} required />
      {signedIn === false && (
        <p className="text-xs text-muted">
          <Link href={SIGN_IN} className="underline underline-offset-4">
            Đăng nhập để xem câu trả lời
          </Link>
          . Chỉ độc giả đã đăng nhập mới xem được câu trả lời.
        </p>
      )}
      {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
      <Button type="submit" size="lg" disabled={submitting}>
        {submitting ? "Đang gửi…" : "Gửi tin nhắn"}
      </Button>
    </form>
  );
}
