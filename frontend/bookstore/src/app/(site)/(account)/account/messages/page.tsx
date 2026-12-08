import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink } from "@/components/common/button";
import { AccountSection } from "@/components/features/account/account-section";
import { Pagination } from "@/components/features/book/pagination";
import { MessageStatusBadge } from "@/components/features/message/message-status-badge";
import { getContactMessages } from "@/lib/api/account";
import { formatDate } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "Tin nhắn" };

const PATH = "/account/messages";

// Reads the query string, so it streams in behind <Suspense>.
async function Messages({ searchParams }: { searchParams: PageProps<"/account/messages">["searchParams"] }) {
  const page = Math.max(1, Math.trunc(Number((await searchParams).page)) || 1);
  const { messages, meta } = await getContactMessages(page);

  return (
    <>
      {messages.length === 0 ? (
        <p className="text-sm text-muted">Bạn chưa gửi tin nhắn nào khi đăng nhập.</p>
      ) : (
        <ul className="divide-y divide-line rounded-sm border border-line bg-surface px-5">
          {messages.map((message) => (
            <li key={message.id}>
              <Link href={`${PATH}/${message.id}`} className="flex flex-wrap items-center gap-3 py-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{message.subject}</p>
                  <p className="mt-1 text-xs text-muted">
                    Đã gửi {formatDate(message.createdAt)}
                    {message.repliedAt && ` · Đã phản hồi ${formatDate(message.repliedAt)}`}
                  </p>
                </div>
                <MessageStatusBadge status={message.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Pagination page={page} totalPages={meta?.totalPages ?? 1} basePath={PATH} params={{}} />
    </>
  );
}

export default function MessagesPage({ searchParams }: PageProps<"/account/messages">) {
  return (
    <AccountSection
      title="Tin nhắn"
      description="Tin nhắn bạn gửi qua biểu mẫu liên hệ và phản hồi của chúng tôi. Phản hồi không được gửi qua email."
      action={
        <ButtonLink href="/contact" size="sm">
          Tin nhắn mới
        </ButtonLink>
      }
    >
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <Messages searchParams={searchParams} />
      </Suspense>
    </AccountSection>
  );
}
