"use client";

import { useState } from "react";

const COLLAPSED_LENGTH = 180;

export function BookDescription({ description }: { description: string }) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!description) return null;

  if (description.length <= COLLAPSED_LENGTH) {
    return <p className="mt-6 max-w-xl whitespace-pre-line text-sm leading-relaxed text-muted">{description}</p>;
  }

  const preview = `${description.slice(0, COLLAPSED_LENGTH).trimEnd()}…`;

  return (
    <div className="mt-6 max-w-xl">
      <p className="whitespace-pre-line text-sm leading-relaxed text-muted">
        {isExpanded ? description : preview}
      </p>
      <button
        type="button"
        onClick={() => setIsExpanded((expanded) => !expanded)}
        className="mt-1.5 text-xs font-semibold text-primary hover:underline"
      >
        {isExpanded ? "Thu gọn" : "Đọc thêm"}
      </button>
    </div>
  );
}
