interface AuthHeadingProps {
  eyebrow: string;
  title: string;
  description?: string;
}

export function AuthHeading({ eyebrow, title, description }: AuthHeadingProps) {
  return (
    <div className="mb-8 text-center">
      <p className="eyebrow mb-2">{eyebrow}</p>
      <h1 className="font-serif text-3xl">{title}</h1>
      {description && <p className="mt-2 text-sm text-muted">{description}</p>}
    </div>
  );
}
