"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Shirt,
  FolderTree,
  ShoppingBag,
  Users,
  Image as ImageIcon,
  Truck,
  Percent,
  Settings,
  ExternalLink,
  Menu,
  X,
  LogOut,
} from "lucide-react";
import { brandConfig } from "@saluxury/brand-config";
import { useAdminOverview } from "@saluxury/api-client";
import { apiClient } from "@/lib/api";
import { useAdminAuth } from "@/lib/auth";

const NAV_ITEMS = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "Products", href: "/products", icon: Shirt },
  { label: "Categories & collections", href: "/categories", icon: FolderTree },
  { label: "Orders", href: "/orders", icon: ShoppingBag, showOrderBadge: true },
  { label: "Customers", href: "/customers", icon: Users },
  { label: "Storefront CMS", href: "/cms", icon: ImageIcon },
  { label: "Delivery zones", href: "/shipping", icon: Truck },
  { label: "Promo codes", href: "/promos", icon: Percent },
  { label: "Settings", href: "/settings", icon: Settings },
];

function AuthGate() {
  const { authStatus, login, bootstrapOwner, acceptInvite } = useAdminAuth();
  const isBootstrapMode = authStatus?.databaseConfigured && !authStatus.hasOwner;

  const [mode, setMode] = useState<"signin" | "invite" | "forgot" | "reset">("signin");
  const [setupToken, setSetupToken] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      if (isBootstrapMode) {
        await bootstrapOwner({ setupToken: setupToken.trim(), fullName, email, password });
      } else if (mode === "invite") {
        await acceptInvite({ token: tokenInput.trim(), fullName: fullName.trim(), password });
      } else if (mode === "forgot") {
        const res = await apiClient.forgotPassword({ email: email.trim() });
        setNotice(res.message);
        setMode("reset");
      } else if (mode === "reset") {
        const res = await apiClient.resetPassword({
          email: email.trim(),
          token: tokenInput.trim(),
          newPassword: password,
        });
        setNotice(res.message);
        setPassword("");
        setTokenInput("");
        setMode("signin");
      } else {
        await login({ email, password });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-brand-surface flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="text-center mb-7">
        <p className="font-display text-2xl sm:text-3xl tracking-[0.26em] uppercase text-brand-ink">
          {brandConfig.name}
        </p>
        <p className="text-xs text-brand-muted mt-1">Admin Studio</p>
      </div>

      <div className="w-full max-w-md bg-brand-canvas border border-brand-border p-6 sm:p-9 space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl font-medium text-brand-ink">
            {isBootstrapMode
              ? "Create store owner account"
              : mode === "invite"
                ? "Accept staff invitation"
                : mode === "forgot"
                  ? "Reset password"
                  : mode === "reset"
                    ? "Enter reset code"
                    : "Sign in"}
          </h1>
          <p className="text-xs text-brand-muted">
            {isBootstrapMode
              ? "First-time setup for the owner of this store."
              : mode === "invite"
                ? "Enter the invitation code sent by your store owner."
                  : mode === "forgot"
                    ? "We'll email a secure reset code to your work email."
                    : mode === "reset"
                      ? "Enter your work email, reset code, and new password."
                      : "For owners and staff of this store."}
          </p>
        </div>

        {authStatus && !authStatus.databaseConfigured && (
          <div className="border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-1.5 leading-relaxed">
            <p className="font-medium uppercase tracking-caps">Cloud Database Not Connected</p>
            <p>
              Verify <code>DATABASE_URL</code> in <code>.env</code> and start the API server.
            </p>
          </div>
        )}

        {notice && (
          <div className="border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-950">
            {notice}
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
              <label className="block text-xs text-brand-ink">One-time Setup Token</label>
              <input
                type="password"
                required
                value={setupToken}
                onChange={(e) => setSetupToken(e.target.value)}
                placeholder="Matches SETUP_TOKEN in server env"
                className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm font-mono focus:outline-none focus:border-brand-ink"
              />
            </div>
          )}

          {!isBootstrapMode && (mode === "invite" || mode === "reset") && (
            <div className="space-y-1.5">
              <label className="block text-xs text-brand-ink">
                {mode === "invite" ? "Invitation code" : "Reset code"}
              </label>
              <input
                type="text"
                required
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder={mode === "invite" ? "Paste invitation code" : "Paste reset code from email"}
                className="w-full min-h-[44px] border border-brand-border px-3.5 text-sm font-mono focus:outline-none focus:border-brand-ink"
              />
            </div>
          )}

          {(isBootstrapMode || mode === "invite") && (
            <div className="space-y-1.5">
              <label className="block text-xs text-brand-ink">Full name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your name"
                className="w-full min-h-[44px] border border-brand-border px-3.5 py-2.5 text-sm bg-brand-canvas focus:outline-none focus:border-brand-ink"
              />
            </div>
          )}

          {(isBootstrapMode || mode === "signin" || mode === "forgot" || mode === "reset") && (
            <div className="space-y-1.5">
              <label className="block text-xs text-brand-ink">Work email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@saluxury.com"
                className="w-full min-h-[44px] border border-brand-border px-3.5 py-2.5 text-sm bg-brand-canvas focus:outline-none focus:border-brand-ink"
              />
            </div>
          )}

          {(isBootstrapMode || mode === "signin" || mode === "invite" || mode === "reset") && (
            <div className="space-y-1.5">
              <label className="block text-xs text-brand-ink">
                {mode === "reset" ? "New password" : "Password"}
              </label>
              <input
                type="password"
                required
                minLength={mode === "signin" ? 6 : 8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "signin" ? "" : "Minimum 8 characters"}
                className="w-full min-h-[44px] border border-brand-border px-3.5 py-2.5 text-sm bg-brand-canvas focus:outline-none focus:border-brand-ink"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] bg-brand-ink text-brand-onInk text-xs font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {submitting
              ? "Please wait..."
              : isBootstrapMode
                ? "Create Owner & Continue"
                : mode === "invite"
                  ? "Join Admin Studio"
                  : mode === "forgot"
                    ? "Send Reset Code"
                    : mode === "reset"
                      ? "Update Password"
                      : "Continue"}
          </button>
        </form>

        {!isBootstrapMode && (
          <div className="flex items-center justify-between pt-2 text-xs text-brand-muted">
            {mode === "signin" ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setNotice(null);
                    setMode("forgot");
                  }}
                  className="underline hover:text-brand-ink"
                >
                  Forgot password?
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setNotice(null);
                    setMode("invite");
                  }}
                  className="underline hover:text-brand-ink"
                >
                  I have an invitation
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setNotice(null);
                  setMode("signin");
                }}
                className="underline hover:text-brand-ink"
              >
                Back to sign in
              </button>
            )}
          </div>
        )}
      </div>

      <p className="text-xs text-brand-muted mt-6">
        Customer?{" "}
        <a href="http://localhost:3000/account" className="underline text-brand-ink">
          Sign in to the store instead
        </a>
      </p>
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, isLoading, logout } = useAdminAuth();
  const { data: overview } = useAdminOverview(apiClient, Boolean(user));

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

  const pendingOrders = overview?.toFulfilCount ?? 0;

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between p-5 bg-brand-canvas border-r border-brand-border">
      <div className="space-y-7">
        <div className="flex items-start justify-between gap-2 px-1">
          <div>
            <p className="font-display text-xl tracking-[0.22em] uppercase text-brand-ink">
              {brandConfig.name}
            </p>
            <p className="text-[11px] text-brand-muted mt-0.5">Admin Studio</p>
          </div>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden -mr-2 -mt-1 p-2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-brand-muted hover:text-brand-ink"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map(({ label, href, icon: Icon, showOrderBadge }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setSidebarOpen(false)}
                className={`w-full min-h-[42px] flex items-center justify-between gap-3 px-3 py-2 text-[13px] transition-colors ${
                  active
                    ? "bg-brand-ink text-brand-onInk font-medium"
                    : "text-brand-ink/75 hover:text-brand-ink hover:bg-brand-surface"
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                  <span className="truncate">{label}</span>
                </span>
                {showOrderBadge && pendingOrders > 0 && (
                  <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-brand-accent text-white tabular-nums">
                    {pendingOrders}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-brand-border pt-4 space-y-2.5 text-xs">
        <div className="px-1">
          <p className="text-brand-ink font-medium truncate">{user.fullName}</p>
          <p className="text-[11px] text-brand-muted truncate">{user.email}</p>
        </div>
        <a
          href="http://localhost:3000"
          target="_blank"
          rel="noreferrer"
          className="min-h-[38px] inline-flex items-center justify-between w-full border border-brand-border px-3 py-1.5 text-[11px] uppercase tracking-caps text-brand-ink hover:border-brand-ink transition-colors"
        >
          View Storefront
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
        <button
          type="button"
          onClick={logout}
          className="min-h-[38px] inline-flex items-center justify-between w-full px-3 py-1.5 text-[11px] uppercase tracking-caps text-brand-muted hover:text-brand-ink hover:bg-brand-surface transition-colors"
        >
          Sign Out
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-brand-surface overflow-x-clip">
      {/* Mobile / Tablet Fixed-Height Top Header (0 CLS) */}
      <header className="lg:hidden sticky top-0 z-30 h-16 bg-brand-canvas px-4 flex items-center justify-between border-b border-brand-border">
        <button
          type="button"
          aria-label="Open studio navigation"
          onClick={() => setSidebarOpen(true)}
          className="-ml-2 p-2.5 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-brand-ink"
        >
          <Menu className="w-5 h-5" strokeWidth={1.6} />
        </button>
        <span className="font-display text-lg tracking-[0.2em] uppercase">{brandConfig.name}</span>
        <span className="text-[10px] tracking-caps uppercase text-brand-muted">Admin</span>
      </header>

      {/* Fixed Overlay Drawer on Mobile/Tablet */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw]">{sidebarContent}</aside>
        </div>
      )}

      {/* Desktop Persistent White Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-6 md:p-8 lg:p-10 max-w-6xl w-full">
        {children}
      </main>
    </div>
  );
}
