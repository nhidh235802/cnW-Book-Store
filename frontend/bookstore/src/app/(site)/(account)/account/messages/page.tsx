import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink } from "@/components/common/button";
import { AccountSection } from "@/components/features/account/account-section";
import { Pagination } from "@/components/features/book/pagination";
import { MessageStatusBadge } from "@/components/features/message/message-status-badge";
import { getContactMessages } from "@/lib/api/account";
import { formatDate } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "Messages" };

const PATH = "/account/messages";

// Reads the query string, so it streams in behind <Suspense>.
async function Messages({ searchParams }: { searchParams: PageProps<"/account/messages">["searchParams"] }) {
  const page = Math.max(1, Math.trunc(Number((await searchParams).page)) || 1);
  const { messages, meta } = await getContactMessages(page);

  return (
    <>
      {messages.length === 0 ? (
        <p className="text-sm text-muted">You have not sent us a message while signed in.</p>
      ) : (
        <ul className="divide-y divide-line rounded-sm border border-line bg-surface px-5">
          {messages.map((message) => (
            <li key={message.id}>
              <Link href={`${PATH}/${message.id}`} className="flex flex-wrap items-center gap-3 py-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{message.subject}</p>
                  <p className="mt-1 text-xs text-muted">
                    Sent {formatDate(message.createdAt)}
                    {message.repliedAt && ` · Replied ${formatDate(message.repliedAt)}`}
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
      title="Messages"
      description="What you sent through the contact form, and our replies. Replies are not emailed."
      action={
        <ButtonLink href="/contact" size="sm">
          New message
        </ButtonLink>
      }
    >
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Messages searchParams={searchParams} />
      </Suspense>
    </AccountSection>
  );
}
