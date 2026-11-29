import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center bg-brand-surface text-brand-ink">
      <p className="text-[11px] tracking-[0.28em] uppercase text-brand-muted mb-3">
        404 · Page Not Found
      </p>
      <h1 className="font-display text-3xl sm:text-4xl font-normal mb-4">
        This piece could not be found.
      </h1>
      <p className="text-sm text-brand-muted max-w-md mb-8">
        The page you requested may have been moved or is no longer available.
      </p>
      <Link
        href="/"
        className="inline-flex items-center justify-center px-7 py-3 bg-brand-ink text-white text-xs tracking-[0.18em] uppercase hover:opacity-90 transition"
      >
        Return Home
      </Link>
    </main>
  );
}
