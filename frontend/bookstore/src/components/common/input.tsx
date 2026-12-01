import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";

interface FieldProps extends ComponentProps<"input"> {
  label: string;
  hint?: string;
}

export const inputStyles =
  "h-11 w-full rounded-[3px] border border-line bg-surface px-3 text-sm outline-none placeholder:text-muted/70 focus:border-foreground";

export function Field({ label, hint, className, id, name, ...props }: FieldProps) {
  const fieldId = id ?? name;
  return (
    <label htmlFor={fieldId} className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-xs font-medium text-foreground">{label}</span>
      <input id={fieldId} name={name} className={inputStyles} {...props} />
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

interface TextAreaFieldProps extends ComponentProps<"textarea"> {
  label: string;
}

export function TextAreaField({ label, className, id, name, ...props }: TextAreaFieldProps) {
  const fieldId = id ?? name;
  return (
    <label htmlFor={fieldId} className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-xs font-medium text-foreground">{label}</span>
      <textarea
        id={fieldId}
        name={name}
        className="min-h-32 w-full rounded-[3px] border border-line bg-surface p-3 text-sm outline-none placeholder:text-muted/70 focus:border-foreground"
        {...props}
      />
    </label>
  );
}
