"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/common/button";
import { errorMessage } from "@/lib/api/client";

interface SimpleRequestFormProps {
  children: ReactNode;
  submitLabel: string;
  successMessage: string;
  /** Sends the form to the API. Throw (or reject) to show an error; return a string to show it as an error. */
  onSubmit: (data: FormData) => Promise<string | void>;
}

/** Form that shows a confirmation message after a successful submit (forgot/reset password). */
export function SimpleRequestForm({ children, submitLabel, successMessage, onSubmit }: SimpleRequestFormProps) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(undefined);
    try {
      const problem = await onSubmit(new FormData(event.currentTarget));
      if (problem) setError(problem);
      else setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return <p className="rounded-[3px] bg-cream px-4 py-3 text-sm text-muted">{successMessage}</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {children}
      {error && <p className="text-xs text-[#9a3a2a]">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitLabel}
      </Button>
    </form>
  );
}
