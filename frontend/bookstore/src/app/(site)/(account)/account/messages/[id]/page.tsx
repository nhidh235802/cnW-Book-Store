import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/common/icon";
import { MessageStatusBadge } from "@/components/features/message/message-status-badge";
import { getContactMessage } from "@/lib/api/account";
import { formatDate } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "Tin nhắn" };

// Reads URL params, so it streams in behind <Suspense>.
async function Message({ params }: { params: PageProps<"/account/messages/[id]">["params"] }) {
  const message = await getContactMessage((await params).id);
  if (!message) notFound();

  return (
    <section>
      <Link href="/account/messages" className="inline-flex items-center gap-1 text-xs text-muted hover:text-foreground">
        <Icon name="chevron-left" size={12} /> Tất cả tin nhắn
      </Link>
      <div className="mt-4 mb-1 flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-3xl break-words">{message.subject}</h1>
        <MessageStatusBadge status={message.status} />
      </div>
      <p className="mb-8 text-sm text-muted">Đã gửi {formatDate(message.createdAt)}</p>

      <div className="space-y-6">
        <div className="rounded-sm border border-line bg-surface p-5">
          <p className="eyebrow mb-3">Nội dung bạn đã viết</p>
          <p className="text-sm break-words whitespace-pre-line">{message.message}</p>
        </div>

        <div className="rounded-sm border border-line bg-surface p-5">
          <p className="eyebrow mb-3">Phản hồi của chúng tôi</p>
          {message.adminReply ? (
            <>
              <p className="text-sm break-words whitespace-pre-line">{message.adminReply}</p>
              {message.repliedAt && <p className="mt-2 text-xs text-muted">{formatDate(message.repliedAt)}</p>}
            </>
          ) : (
            <p className="text-sm text-muted">
              {message.status === "closed" ? "Tin nhắn này đã được đóng mà chưa có phản hồi." : "Chưa có phản hồi."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export default function MessagePage({ params }: PageProps<"/account/messages/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
      <Message params={params} />
    </Suspense>
  );
}
