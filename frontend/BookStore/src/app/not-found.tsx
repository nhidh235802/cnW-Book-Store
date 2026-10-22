import { ButtonLink } from "@/components/common/button";

export default function NotFound() {
  return (
    <div className="container-page flex flex-1 flex-col items-center justify-center py-24 text-center">
      <p className="eyebrow">Error 404</p>
      <h1 className="mt-3 font-serif text-4xl">This page is missing from the shelf</h1>
      <p className="mt-3 max-w-md text-sm text-muted">
        The volume you’re looking for may have been moved or is no longer in print.
      </p>
      <ButtonLink href="/books" className="mt-8">
        Browse the catalogue
      </ButtonLink>
    </div>
  );
}
