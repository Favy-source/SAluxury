"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { UserPlus, Trash2, Copy, Check, UserX } from "lucide-react";
import { brandConfig } from "@saluxury/brand-config";
import { queryKeys, useAdminStaff, useApiHealth } from "@saluxury/api-client";
import { AdminShell } from "@/components/admin-shell";
import { apiClient } from "@/lib/api";
import { useAdminAuth } from "@/lib/auth";

function SettingsContent() {
  const queryClient = useQueryClient();
  const { user } = useAdminAuth();
  const isOwner = user?.role === "OWNER";
  const { data: health } = useApiHealth(apiClient);
  const { data: staffData } = useAdminStaff(apiClient, isOwner);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"STAFF" | "OWNER">("STAFF");
  const [inviting, setInviting] = useState(false);
  const [latestInvite, setLatestInvite] = useState<{ email: string; token: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLatestInvite(null);
    setInviting(true);
    try {
      const created = await apiClient.inviteStaff({ email: inviteEmail.trim(), role: inviteRole });
      if (created.token) {
        setLatestInvite({ email: created.email, token: created.token });
      }
      setInviteEmail("");
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminStaff });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send invitation.");
    } finally {
      setInviting(false);
    }
  }

  async function handleRevoke(id: string) {
    setError(null);
    try {
      await apiClient.revokeStaffInvitation(id);
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminStaff });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke invitation.");
    }
  }

  async function handleDeactivateStaff(id: string) {
    setError(null);
    try {
      await apiClient.deactivateStaff(id);
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminStaff });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not deactivate staff account.");
    }
  }

  function copyToken(token: string) {
    void navigator.clipboard?.writeText(token);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  return (
    <div className="space-y-8">
      <header className="border-b border-brand-border pb-5">
        <p className="text-xs text-brand-muted mb-1">System, Team &amp; White-Label</p>
        <h1 className="text-2xl sm:text-3xl font-medium">Settings</h1>
      </header>

      {/* Team & Staff Invitations (OWNER only) */}
      <section className="bg-brand-canvas border border-brand-border p-6 space-y-5">
        <div>
          <h2 className="text-sm font-medium">Team &amp; Staff Invitations</h2>
          <p className="text-xs text-brand-muted mt-0.5">
            {isOwner
              ? "Invite merchandisers or fulfilment managers to upload products and dispatch orders."
              : "Team and invitation management is restricted to store owners."}
          </p>
        </div>

        {error && (
          <div className="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">
            {error}
          </div>
        )}

        {latestInvite && (
          <div className="border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="font-medium">
                Invitation created for {latestInvite.email} (shown once — copy now if sharing manually):
              </p>
              <p className="font-mono break-all">{latestInvite.token}</p>
            </div>
            <button
              type="button"
              onClick={() => copyToken(latestInvite.token)}
              className="px-3 py-2 border border-emerald-700 bg-white text-emerald-900 inline-flex items-center gap-1.5 shrink-0"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? "Copied" : "Copy code"}
            </button>
          </div>
        )}

        {isOwner && (
          <>
            <form onSubmit={handleInvite} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="staff@saluxury.com"
                className="sm:col-span-6 min-h-[42px] border border-brand-border px-3 text-sm"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as "STAFF" | "OWNER")}
                className="sm:col-span-3 min-h-[42px] border border-brand-border px-3 text-xs bg-brand-canvas"
              >
                <option value="STAFF">Staff (Catalog &amp; Orders)</option>
                <option value="OWNER">Owner (Full Access)</option>
              </select>
              <button
                type="submit"
                disabled={inviting}
                className="sm:col-span-3 min-h-[42px] bg-brand-ink text-brand-onInk text-xs font-medium inline-flex items-center justify-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {inviting ? "Sending..." : "Invite staff"}
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 text-xs">
              <div className="space-y-2">
                <p className="text-[10px] tracking-editorial uppercase text-brand-muted">
                  Active Team ({staffData?.staff.length ?? 0})
                </p>
                <div className="divide-y divide-brand-border border border-brand-border">
                  {(staffData?.staff ?? []).map((member) => (
                    <div key={member.id} className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{member.fullName}</p>
                        <p className="text-brand-muted truncate">{member.email}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 text-[10px] uppercase tracking-caps border border-brand-border bg-brand-surface">
                          {member.role}
                        </span>
                        {member.id !== user?.id && (
                          <button
                            type="button"
                            onClick={() => handleDeactivateStaff(member.id)}
                            className="p-1.5 border border-brand-border text-red-700 hover:bg-red-50"
                            title="Deactivate & revoke sessions"
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[10px] tracking-editorial uppercase text-brand-muted">
                  Pending Invitations ({staffData?.invitations.length ?? 0})
                </p>
                {(staffData?.invitations.length ?? 0) === 0 ? (
                  <p className="text-brand-muted border border-brand-border p-4">
                    No pending invitations.
                  </p>
                ) : (
                  <div className="divide-y divide-brand-border border border-brand-border">
                    {(staffData?.invitations ?? []).map((inv) => (
                      <div key={inv.id} className="p-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium truncate">{inv.email}</p>
                          <p className="text-[11px] text-brand-muted">
                            Role: {inv.role} · Expires{" "}
                            {new Date(inv.expiresAt).toLocaleDateString()}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRevoke(inv.id)}
                          className="p-2 border border-brand-border text-red-700 hover:bg-red-50 shrink-0"
                          title="Revoke invitation"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="bg-brand-canvas border border-brand-border p-6 space-y-3 text-xs">
          <h2 className="text-sm font-medium">Active Brand Kit</h2>
          <div className="flex justify-between py-2 border-b border-brand-border/60">
            <span className="text-brand-muted">Store Slug</span>
            <span className="font-mono">{brandConfig.storeSlug}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-brand-border/60">
            <span className="text-brand-muted">Brand Name</span>
            <span>{brandConfig.name}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-brand-border/60">
            <span className="text-brand-muted">Primary Currency</span>
            <span>{brandConfig.commerce.defaultCurrency}</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-brand-muted">Mobile Package</span>
            <span className="font-mono">{brandConfig.mobile.androidPackage}</span>
          </div>
        </section>

        <section className="bg-brand-canvas border border-brand-border p-6 space-y-3 text-xs">
          <h2 className="text-sm font-medium">Cloud Infrastructure</h2>
          <div className="flex justify-between py-2 border-b border-brand-border/60">
            <span className="text-brand-muted">API Service</span>
            <span className="font-medium">{health ? "Connected" : "Checking..."}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-brand-border/60">
            <span className="text-brand-muted">Cloud PostgreSQL</span>
            <span className="font-medium capitalize">{health?.database ?? "checking"}</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-brand-muted">Transactional Email</span>
            <span className="text-brand-muted">Resend API ready</span>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AdminShell>
      <SettingsContent />
    </AdminShell>
  );
}
