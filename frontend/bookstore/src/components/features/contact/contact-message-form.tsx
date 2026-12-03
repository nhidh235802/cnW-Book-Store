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
        <p className="font-serif text-2xl">Message received</p>
        <p className="mt-2 text-sm text-muted">
          {sent === "member" ? (
            <>
              Our reply will appear on your{" "}
              <Link href="/account/messages" className="underline underline-offset-4">
                Messages
              </Link>{" "}
              page. We don’t email it.
            </>
          ) : (
            <>
              You sent this without signing in, so there is no reply page for it.{" "}
              <Link href={SIGN_IN} className="underline underline-offset-4">
                Sign in
              </Link>{" "}
              before your next message to see replies.
            </>
          )}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-sm border border-line bg-surface p-6 sm:p-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" name="name" autoComplete="name" maxLength={100} required />
        <Field label="Email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" maxLength={15} />
        <Field label="Subject" name="subject" placeholder="Order enquiry, rare book request…" maxLength={200} required />
      </div>
      <TextAreaField label="Message" name="message" maxLength={5000} required />
      {signedIn === false && (
        <p className="text-xs text-muted">
          <Link href={SIGN_IN} className="underline underline-offset-4">
            Sign in to see replies
          </Link>
          . We can only show our answer to signed-in readers.
        </p>
      )}
      {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
      <Button type="submit" size="lg" disabled={submitting}>
        {submitting ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}
