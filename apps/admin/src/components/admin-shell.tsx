"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Shirt,
  FolderTree,
  Image as ImageIcon,
  Truck,
  ExternalLink,
  Menu,
  X,
  LogOut,
} from "lucide-react";
import { brandConfig } from "@saluxury/brand-config";
import { useApiHealth } from "@saluxury/api-client";
import { apiClient } from "@/lib/api";
import { useAdminAuth } from "@/lib/auth";

const NAV_ITEMS = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "Products", href: "/products", icon: Shirt },
  { label: "Categories", href: "/categories", icon: FolderTree },
  { label: "Storefront CMS", href: "/cms", icon: ImageIcon },
  { label: "Delivery Zones", href: "/shipping", icon: Truck },
];

function AuthGate() {
  const { authStatus, login, bootstrapOwner } = useAdminAuth();
  const isBootstrapMode = authStatus?.databaseConfigured && !authStatus.hasOwner;

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (isBootstrapMode) {
        await bootstrapOwner({ fullName, email, password });
      } else {
        await login({ email, password });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-brand-surface flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-brand-canvas border border-brand-border p-6 sm:p-10 space-y-6">
        <div className="space-y-1.5 text-center">
          <p className="font-display text-3xl tracking-[0.2em] uppercase">{brandConfig.name}</p>
          <p className="text-[11px] tracking-editorial uppercase text-brand-muted">
            {isBootstrapMode ? "Create Store Owner Account" : "Merchant Admin Studio"}
          </p>
        </div>

        {authStatus && !authStatus.databaseConfigured && (
          <div className="border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-1.5 leading-relaxed">
            <p className="font-medium uppercase tracking-caps">Cloud Database Not Connected Yet</p>
            <p>
              Paste your free Neon or Supabase <code>DATABASE_URL</code> into <code>.env</code>, run{" "}
              <code>pnpm db:push</code>, and restart the API to unlock login & product uploads.
            </p>
          </div>
        )}

        {error && (
          <div className="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isBootstrapMode && (
            <div className="space-y-1.5">
              <label className="block text-[11px] uppercase tracking-caps text-brand-muted">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Adaobi Nwosu"
                className="w-full min-h-[44px] border border-brand-border px-3.5 py-2.5 text-sm bg-brand-canvas focus:outline-none focus:border-brand-ink"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-[11px] uppercase tracking-caps text-brand-muted">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@saluxury.com"
              className="w-full min-h-[44px] border border-brand-border px-3.5 py-2.5 text-sm bg-brand-canvas focus:outline-none focus:border-brand-ink"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] uppercase tracking-caps text-brand-muted">
              Password
            </label>
            <input
              type="password"
              required
              minLength={isBootstrapMode ? 8 : 6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isBootstrapMode ? "Minimum 8 characters" : "Enter your password"}
              className="w-full min-h-[44px] border border-brand-border px-3.5 py-2.5 text-sm bg-brand-canvas focus:outline-none focus:border-brand-ink"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] bg-brand-ink text-brand-onInk text-xs uppercase tracking-caps font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {submitting
              ? "Please wait..."
              : isBootstrapMode
                ? "Initialize Store & Sign In"
                : "Sign In to Studio"}
          </button>
        </form>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, isLoading, logout } = useAdminAuth();
  const { data: health } = useApiHealth(apiClient);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-brand-surface flex items-center justify-center p-6">
        <div className="w-full max-w-md h-80 bg-brand-canvas border border-brand-border animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between p-6 bg-brand-ink text-brand-onInk">
      <div className="space-y-8">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="font-display text-2xl tracking-[0.2em] uppercase">{brandConfig.name}</p>
            <p className="text-[10px] tracking-editorial uppercase opacity-60">Merchant Studio</p>
          </div>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden -mr-2 -mt-1 p-2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-white/80 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setSidebarOpen(false)}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 text-xs tracking-wide transition-colors ${
                  active
                    ? "bg-white/15 text-white font-medium"
                    : "text-white/65 hover:text-white hover:bg-white/5"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                <span className="truncate">{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/15 pt-5 space-y-3 text-xs">
        <div className="space-y-0.5">
          <p className="text-white font-medium truncate">{user.fullName}</p>
          <p className="text-[11px] text-white/60 truncate">{user.email}</p>
        </div>
        <div className="flex items-center justify-between text-white/70">
          <span>Cloud DB</span>
          <span className="text-white font-medium capitalize">{health?.database ?? "standby"}</span>
        </div>
        <div className="flex flex-col gap-2 pt-1">
          <a
            href="http://localhost:3000"
            target="_blank"
            rel="noreferrer"
            className="min-h-[40px] inline-flex items-center justify-between w-full border border-white/25 px-3 py-2 text-[11px] uppercase tracking-caps hover:bg-white/10 transition-colors"
          >
            View Live Store
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={logout}
            className="min-h-[40px] inline-flex items-center justify-between w-full px-3 py-2 text-[11px] uppercase tracking-caps text-white/70 hover:text-white hover:bg-white/5 transition-colors"
          >
            Sign Out
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row overflow-x-clip">
      <header className="lg:hidden sticky top-0 z-30 h-16 bg-brand-ink text-brand-onInk px-4 flex items-center justify-between border-b border-white/10">
        <button
          type="button"
          aria-label="Open studio navigation"
          onClick={() => setSidebarOpen(true)}
          className="-ml-2 p-2.5 min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
        >
          <Menu className="w-5 h-5" strokeWidth={1.6} />
        </button>
        <span className="font-display text-lg tracking-[0.2em] uppercase">{brandConfig.name}</span>
        <span className="text-[10px] tracking-caps uppercase text-white/70">Studio</span>
      </header>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw]">{sidebarContent}</aside>
        </div>
      )}

      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-6 md:p-8 lg:p-10 max-w-6xl w-full">
        {children}
      </main>
    </div>
  );
}
