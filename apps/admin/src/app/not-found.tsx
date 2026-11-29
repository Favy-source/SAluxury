import Link from "next/link";

export default function AdminNotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 text-center bg-brand-surface text-brand-ink">
      <p className="text-[11px] tracking-[0.22em] uppercase text-brand-muted mb-2">
        404 · Admin Studio
      </p>
      <h1 className="font-display text-3xl font-normal mb-3">Page not found</h1>
      <p className="text-sm text-brand-muted max-w-sm mb-6">
        This workspace view does not exist.
      </p>
      <Link
        href="/"
        className="inline-flex items-center justify-center px-6 py-2.5 bg-brand-ink text-white text-xs tracking-[0.14em] uppercase hover:opacity-90 transition"
      >
        Back to Overview
      </Link>
    </main>
  );
}
