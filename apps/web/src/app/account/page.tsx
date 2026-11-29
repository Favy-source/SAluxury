"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Check, LogOut } from "lucide-react";
import type { AuthUser, OrderDetail } from "@saluxury/types";
import { brandConfig, formatMoney } from "@saluxury/brand-config";
import { apiClient } from "@/lib/api";

export default function WebAccountPage() {
  const [tab, setTab] = useState<"signin" | "register" | "forgot" | "reset">("signin");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [orders, setOrders] = useState<OrderDetail[]>([]);
  const [loadingUser, setLoadingUser] = useState(true);

  // Sign In & Recovery fields
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [keepSignedIn, setKeepSignedIn] = useState(true);

  // Create Account fields
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [countryCode, setCountryCode] = useState("+234");
  const [phoneLocal, setPhoneLocal] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const me = await apiClient.getMe();
        if (active) setUser(me);
        const myOrders = await apiClient.getMyOrders().catch(() => ({ items: [] }));
        if (active) setOrders(myOrders.items);
      } catch {
        // Not signed in
      } finally {
        if (active) setLoadingUser(false);
      }
    }
    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiClient.login({ email: identifier.trim(), password });
      setUser(res.user);
      const myOrders = await apiClient.getMyOrders().catch(() => ({ items: [] }));
      setOrders(myOrders.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const fullPhone = phoneLocal.trim() ? `${countryCode}${phoneLocal.replace(/\s+/g, "")}` : undefined;
      const res = await apiClient.registerCustomer({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: regEmail.trim(),
        phone: fullPhone,
        password: regPassword,
      });
      setUser(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await apiClient.logout().catch(() => undefined);
    setUser(null);
    setOrders([]);
  }

  return (
    <div className="min-h-screen flex flex-col bg-brand-canvas text-brand-ink overflow-x-clip">
      {/* Minimal Centered Header (Matches SA Luxury Mockups (3) Page 3, fixed h-16 = 0 CLS) */}
      <header className="h-16 border-b border-brand-border flex items-center justify-center px-4">
        <Link
          href="/"
          className="font-display text-xl sm:text-2xl tracking-[0.28em] uppercase font-medium"
        >
          {brandConfig.name}
        </Link>
      </header>

      {loadingUser ? (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-2">
          <div className="bg-[#262320] min-h-[260px] lg:min-h-full" />
          <div className="p-10 flex items-center justify-center">
            <div className="w-full max-w-md h-80 bg-brand-surface animate-pulse" />
          </div>
        </div>
      ) : user ? (
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-12 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-brand-border pb-6">
            <div>
              <p className="text-[11px] tracking-editorial uppercase text-brand-muted mb-1">
                Member Profile
              </p>
              <h1 className="font-display text-4xl">Welcome, {user.fullName}</h1>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[42px] px-4 border border-brand-border text-xs uppercase tracking-caps inline-flex items-center gap-2 hover:border-brand-ink self-start sm:self-auto"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="border border-brand-border p-6 space-y-3">
              <p className="text-[10px] tracking-editorial uppercase text-brand-muted">
                Account Details
              </p>
              <p className="text-sm font-medium">{user.fullName}</p>
              <p className="text-brand-muted">{user.email}</p>
              {user.phone && <p className="text-brand-muted">{user.phone}</p>}
            </div>

            <div className="border border-brand-border p-6 space-y-3">
              <p className="text-[10px] tracking-editorial uppercase text-brand-muted">
                Quick Links
              </p>
              <div className="flex flex-col gap-2.5 pt-1">
                <Link href="/shop" className="underline hover:opacity-75">
                  Continue Shopping
                </Link>
                <Link href="/shop?saved=true" className="underline hover:opacity-75">
                  View Saved Pieces
                </Link>
                {(user.role === "OWNER" || user.role === "STAFF") && (
                  <a
                    href="http://localhost:3001"
                    target="_blank"
                    rel="noreferrer"
                    className="underline font-medium"
                  >
                    Open Merchant Admin Studio
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Live Customer Order History */}
          <section className="border border-brand-border p-6 space-y-4">
            <p className="text-[10px] tracking-editorial uppercase text-brand-muted">
              Your Orders ({orders.length})
            </p>
            {orders.length === 0 ? (
              <p className="text-xs text-brand-muted">
                You haven&apos;t placed an order yet. Completed orders will appear here with live
                delivery tracking.
              </p>
            ) : (
              <div className="divide-y divide-brand-border text-xs">
                {orders.map((order) => (
                  <Link
                    key={order.id}
                    href={`/order/${order.orderNumber}`}
                    className="py-3.5 flex flex-wrap items-center justify-between gap-3 hover:opacity-75"
                  >
                    <div>
                      <p className="font-mono font-medium">{order.orderNumber}</p>
                      <p className="text-brand-muted">
                        {order.items.length} item(s) · {order.shippingZoneName}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium tabular-nums">
                        {formatMoney(order.totalMinor, brandConfig.commerce.defaultCurrency)}
                      </p>
                      <p className="text-[11px] uppercase tracking-caps text-brand-muted">
                        {order.status.replace(/_/g, " ")}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </main>
      ) : (
        /* 50/50 Editorial Split (Matches SA Luxury Mockups (3) Page 3) */
        <main className="flex-1 grid grid-cols-1 lg:grid-cols-2">
          {/* Left Dark Editorial Panel */}
          <section className="relative bg-[#262320] text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between min-h-[280px] lg:min-h-[calc(100vh-4rem)]">
            <p className="text-[10px] tracking-editorial uppercase text-white/60">
              Account Artwork · Campaign Still
            </p>

            <div className="space-y-6 max-w-md pt-12">
              <div className="space-y-2">
                <p className="text-[10px] tracking-editorial uppercase text-white/70">Members</p>
                <h1 className="font-display text-4xl sm:text-5xl font-normal leading-[1.06]">
                  The atelier, a little closer
                </h1>
              </div>

              <ul className="space-y-2.5 text-xs sm:text-sm text-white/85">
                {[
                  "Early access to new collections",
                  "Restock alerts for your saved sizes",
                  "Order tracking and faster checkout",
                ].map((perk) => (
                  <li key={perk} className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-white/75 shrink-0" strokeWidth={1.6} />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Right White Auth Form Panel */}
          <section className="p-6 sm:p-12 lg:p-16 flex items-center justify-center">
            <div className="w-full max-w-md space-y-7">
              {/* Underlined Tabs: SIGN IN | CREATE ACCOUNT */}
              <div className="grid grid-cols-2 border-b border-brand-border">
                <button
                  type="button"
                  onClick={() => {
                    setTab("signin");
                    setError(null);
                  }}
                  className={`pb-3 text-[11px] tracking-caps uppercase font-medium border-b-2 transition-colors ${
                    tab === "signin"
                      ? "border-brand-ink text-brand-ink"
                      : "border-transparent text-brand-muted hover:text-brand-ink"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("register");
                    setError(null);
                  }}
                  className={`pb-3 text-[11px] tracking-caps uppercase font-medium border-b-2 transition-colors ${
                    tab === "register"
                      ? "border-brand-ink text-brand-ink"
                      : "border-transparent text-brand-muted hover:text-brand-ink"
                  }`}
                >
                  Create Account
                </button>
              </div>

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

              {tab === "forgot" ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError(null);
                    setNotice(null);
                    setSubmitting(true);
                    try {
                      const res = await apiClient.forgotPassword({
                        email: identifier.trim(),
                      });
                      setNotice(res.message);
                      setTab("reset");
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Could not request reset.");
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="space-y-4"
                >
                  <h2 className="font-display text-3xl font-normal">Reset your password</h2>
                  <p className="text-xs text-brand-muted">
                    Enter your account email to receive a secure password reset code.
                  </p>
                  <input
                    required
                    type="email"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full min-h-[46px] border border-brand-border px-3.5 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] bg-brand-ink text-brand-onInk text-[11px] tracking-caps uppercase font-medium"
                  >
                    {submitting ? "Sending..." : "Send Reset Code"}
                  </button>
                </form>
              ) : tab === "reset" ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError(null);
                    setNotice(null);
                    setSubmitting(true);
                    try {
                      const res = await apiClient.resetPassword({
                        email: identifier.trim(),
                        token: resetCode.trim(),
                        newPassword,
                      });
                      setNotice(res.message);
                      setResetCode("");
                      setNewPassword("");
                      setTab("signin");
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Could not reset password.");
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="space-y-4"
                >
                  <h2 className="font-display text-3xl font-normal">Choose a new password</h2>
                  <input
                    required
                    type="email"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Account email"
                    className="w-full min-h-[46px] border border-brand-border px-3.5 text-sm"
                  />
                  <input
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="Paste reset code from email"
                    className="w-full min-h-[46px] border border-brand-border px-3.5 text-sm font-mono"
                  />
                  <input
                    required
                    minLength={8}
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 8 chars)"
                    className="w-full min-h-[46px] border border-brand-border px-3.5 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] bg-brand-ink text-brand-onInk text-[11px] tracking-caps uppercase font-medium"
                  >
                    {submitting ? "Updating..." : "Update Password"}
                  </button>
                </form>
              ) : tab === "signin" ? (
                <form onSubmit={handleSignIn} className="space-y-4">
                  <h2 className="font-display text-3xl font-normal">Welcome back</h2>

                  <div className="space-y-1.5">
                    <label className="block text-xs text-brand-muted">
                      Email or WhatsApp number
                    </label>
                    <input
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="you@example.com or +234..."
                      className="w-full min-h-[46px] border border-brand-border px-3.5 text-sm focus:outline-none focus:border-brand-ink"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs text-brand-muted">Password</label>
                    <input
                      required
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full min-h-[46px] border border-brand-border px-3.5 text-sm focus:outline-none focus:border-brand-ink"
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={keepSignedIn}
                        onChange={(e) => setKeepSignedIn(e.target.checked)}
                        className="w-4 h-4 accent-brand-ink"
                      />
                      <span>Keep me signed in</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setNotice(null);
                        setTab("forgot");
                      }}
                      className="underline text-brand-muted hover:text-brand-ink"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] bg-brand-ink text-brand-onInk text-[11px] tracking-caps uppercase font-medium hover:opacity-90 disabled:opacity-50"
                  >
                    {submitting ? "Signing in..." : "Sign In"}
                  </button>

                  <p className="text-center text-xs text-brand-muted pt-4">
                    Just here to buy?{" "}
                    <Link href="/shop" className="underline text-brand-ink">
                      Continue as a guest
                    </Link>
                  </p>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-4">
                  <div>
                    <h2 className="font-display text-3xl font-normal">Create your account</h2>
                    <p className="text-xs text-brand-muted mt-1">
                      Track orders, save pieces and get restock alerts.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs text-brand-muted">First name</label>
                      <input
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="w-full min-h-[44px] border border-brand-border px-3 text-sm focus:outline-none focus:border-brand-ink"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs text-brand-muted">Last name</label>
                      <input
                        required
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="w-full min-h-[44px] border border-brand-border px-3 text-sm focus:outline-none focus:border-brand-ink"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-brand-muted">WhatsApp number</label>
                    <div className="flex gap-2">
                      <select
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className="w-28 min-h-[44px] border border-brand-border px-2.5 text-xs bg-brand-canvas"
                      >
                        <option value="+234">NG +234</option>
                        <option value="+44">UK +44</option>
                        <option value="+1">US +1</option>
                      </select>
                      <input
                        value={phoneLocal}
                        onChange={(e) => setPhoneLocal(e.target.value)}
                        placeholder="801 234 5678"
                        className="flex-1 min-h-[44px] border border-brand-border px-3 text-sm focus:outline-none focus:border-brand-ink"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-brand-muted">Email</label>
                    <input
                      required
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-[44px] border border-brand-border px-3 text-sm focus:outline-none focus:border-brand-ink"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-brand-muted">Password</label>
                    <input
                      required
                      minLength={8}
                      type="password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full min-h-[44px] border border-brand-border px-3 text-sm focus:outline-none focus:border-brand-ink"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] bg-brand-ink text-brand-onInk text-[11px] tracking-caps uppercase font-medium hover:opacity-90 disabled:opacity-50"
                  >
                    {submitting ? "Creating account..." : "Create Account"}
                  </button>
                </form>
              )}
            </div>
          </section>
        </main>
      )}
    </div>
  );
}
