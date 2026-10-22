"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/common/button";

interface SimpleRequestFormProps {
  children: ReactNode;
  submitLabel: string;
  successMessage: string;
}

/** Form that shows a confirmation message after submit (forgot/reset password). */
export function SimpleRequestForm({ children, submitLabel, successMessage }: SimpleRequestFormProps) {
  const [done, setDone] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // TODO: call the corresponding auth endpoint once the backend is ready.
    setDone(true);
  }

  if (done) {
    return <p className="rounded-[3px] bg-cream px-4 py-3 text-sm text-muted">{successMessage}</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {children}
      <Button type="submit" size="lg" className="w-full">
        {submitLabel}
      </Button>
    </form>
  );
}
