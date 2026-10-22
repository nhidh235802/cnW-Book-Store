"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/common/button";
import { Field, TextAreaField } from "@/components/common/input";

export function ContactMessageForm() {
  const [sent, setSent] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // TODO: post the message to the support endpoint.
    setSent(true);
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
      <Field label="Subject" name="subject" placeholder="Order enquiry, rare book request…" />
      <TextAreaField label="Message" name="message" required />
      <Button type="submit" size="lg">
        Send message
      </Button>
    </form>
  );
}
