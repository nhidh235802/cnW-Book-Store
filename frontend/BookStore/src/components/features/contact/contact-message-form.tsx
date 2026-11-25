"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Field, TextAreaField } from "@/components/common/input";
import { sendContactMessage } from "@/lib/api/checkout";
import { errorMessage } from "@/lib/api/client";

export function ContactMessageForm() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    const subject = text("subject");
    setSubmitting(true);
    setError(undefined);
    try {
      await sendContactMessage({
        name: text("name"),
        email: text("email"),
        phone: text("phone") || undefined,
        // The API has no subject field, so it leads the message.
        message: subject ? `[${subject}] ${text("message")}` : text("message"),
      });
      setSent(true);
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
        <p className="mt-2 text-sm text-muted">Our librarians usually reply within one working day.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-sm border border-line bg-surface p-6 sm:p-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" name="name" autoComplete="name" required />
        <Field label="Email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" />
        <Field label="Subject" name="subject" placeholder="Order enquiry, rare book request…" />
      </div>
      <TextAreaField label="Message" name="message" required />
      {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
      <Button type="submit" size="lg" disabled={submitting}>
        {submitting ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}
