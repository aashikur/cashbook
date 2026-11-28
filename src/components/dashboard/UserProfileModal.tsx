"use client";

import React, { useEffect, useState } from "react";
import { authClient, useSession } from "@/lib/auth-client";
import { useAppStore } from "@/store/app-store";
import ResponsiveModal from "@/components/ui/ResponsiveModal";
import { Calendar, Check, KeyRound, Mail, Pencil, Shield, User, X } from "lucide-react";
import { formatDate } from "@/lib/utils";

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function UserProfileModal({ isOpen, onClose }: UserProfileModalProps) {
  const { data: session, refetch } = useSession();
  const { activeOrg } = useAppStore();

  const [displayName, setDisplayName] = useState("");
  const [isEditingName, setIsEditingName] = useState(false);
  const [savingName, setSavingName] = useState(false);

  const [providers, setProviders] = useState<string[]>([]);
  const [hasPassword, setHasPassword] = useState<boolean | null>(null);
  const [emailVerified, setEmailVerified] = useState<boolean>(true);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const VERIFY_COOLDOWN_KEY = "cashbook_verify_email_until";

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    setShowPasswordForm(false);
    setIsEditingName(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setDisplayName(session?.user?.name || "");

    let cancelled = false;
    fetch("/api/v1/users/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.success && json.data) {
          setProviders(json.data.providers || []);
          setHasPassword(Boolean(json.data.hasPassword));
          setEmailVerified(Boolean(json.data.emailVerified));
          if (json.data.displayName) setDisplayName(json.data.displayName);
        }
      })
      .catch(() => {
        // Fallback to session values if offline
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, session?.user?.name]);

  // 2-minute frontend rate-limit countdown for Verify Email
  useEffect(() => {
    if (!isOpen) return;
    const syncCooldown = () => {
      const raw = localStorage.getItem(VERIFY_COOLDOWN_KEY);
      const until = raw ? parseInt(raw, 10) : 0;
      const remaining = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setCooldownSeconds(remaining);
    };
    syncCooldown();
    const timer = setInterval(syncCooldown, 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  const user = session?.user;
  const name = displayName || user?.name || "User";
  const email = user?.email || "No email available";

  const initials =
    name
      .split(" ")
      .filter(Boolean)
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U";

  const memberRole = activeOrg?.role || "viewer";

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) return;
    setFeedback(null);
    setSavingName(true);
    try {
      const res = await fetch("/api/v1/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: displayName.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ type: "error", text: json.error || "Could not update name." });
      } else {
        setIsEditingName(false);
        setFeedback({ type: "success", text: "Display name updated." });
        await refetch();
      }
    } catch {
      setFeedback({ type: "error", text: "Network error while updating name." });
    } finally {
      setSavingName(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (newPassword.length < 8) {
      setFeedback({ type: "error", text: "Password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: "error", text: "Passwords do not match." });
      return;
    }

    setSavingPassword(true);
    try {
      if (hasPassword) {
        const { error } = await authClient.changePassword({
          currentPassword,
          newPassword,
        });
        if (error) {
          setFeedback({ type: "error", text: error.message || "Could not change password." });
          return;
        }
        setFeedback({ type: "success", text: "Password changed successfully." });
      } else {
        const res = await fetch("/api/v1/users/me/set-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newPassword }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setFeedback({ type: "error", text: json.error || "Could not set password." });
          return;
        }
        setHasPassword(true);
        setProviders((prev) => (prev.includes("credential") ? prev : [...prev, "credential"]));
        setFeedback({
          type: "success",
          text: "Password set! You can now sign in with email & password too.",
        });
      }

      setShowPasswordForm(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      setFeedback({ type: "error", text: "Network error while updating password." });
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSendVerification() {
    if (!email || email === "No email available" || cooldownSeconds > 0) return;
    setFeedback(null);
    setSendingVerification(true);
    try {
      const { error } = await authClient.sendVerificationEmail({
        email,
        callbackURL: "/dashboard",
      });
      if (error) {
        setFeedback({ type: "error", text: error.message || "Could not send verification email." });
      } else {
        const until = Date.now() + 120_000;
        localStorage.setItem(VERIFY_COOLDOWN_KEY, String(until));
        setCooldownSeconds(120);
        setFeedback({ type: "success", text: "Verification email sent! Check your inbox." });
      }
    } catch {
      setFeedback({ type: "error", text: "Network error while sending verification email." });
    } finally {
      setSendingVerification(false);
    }
  }

  const cooldownLabel = `${Math.floor(cooldownSeconds / 60)}:${String(
    cooldownSeconds % 60
  ).padStart(2, "0")}`;

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title="Your Profile"
      icon={<User size={18} />}
      iconClassName="bg-primary-light text-primary border border-primary-border"
      bodyClassName="px-0 py-0"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 rounded-xl bg-primary hover:bg-primary-hover active:scale-[0.98] text-sm font-semibold text-white transition-all shadow-sm cursor-pointer touch-manipulation"
        >
          Done
        </button>
      }
    >
      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`mx-4 sm:mx-6 mt-4 text-xs font-medium px-3.5 py-2.5 rounded-xl border ${
            feedback.type === "success"
              ? "bg-cash-in-light border-cash-in-border text-cash-in"
              : "bg-cash-out-light border-cash-out-border text-cash-out"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Flat Identity Header */}
      <div className="flex items-center gap-4 px-4 sm:px-6 py-5 border-b border-border-subtle">
        <div className="w-14 h-14 rounded-2xl bg-primary text-white font-extrabold text-lg flex items-center justify-center shadow-sm shrink-0">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          {isEditingName ? (
            <form onSubmit={handleSaveName} className="flex items-center gap-1.5">
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={80}
                required
                autoFocus
                className="w-full bg-subtle border border-border-default rounded-lg px-2.5 py-1.5 text-base sm:text-sm font-semibold text-txt-main focus:outline-none focus:border-primary focus:bg-surface"
              />
              <button
                type="submit"
                disabled={savingName}
                className="p-2 rounded-lg bg-primary text-white hover:bg-primary-hover cursor-pointer disabled:opacity-50"
                title="Save name"
              >
                <Check size={15} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditingName(false);
                  setDisplayName(user?.name || "");
                }}
                className="p-2 rounded-lg bg-subtle text-txt-secondary hover:text-txt-main cursor-pointer"
                title="Cancel"
              >
                <X size={15} />
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-1.5">
              <h4 className="text-base font-bold text-txt-main truncate">{name}</h4>
              <button
                type="button"
                onClick={() => setIsEditingName(true)}
                className="relative p-1.5 rounded-md text-txt-muted hover:text-primary transition-colors cursor-pointer before:content-[''] before:absolute before:-inset-2"
                title="Edit display name"
              >
                <Pencil size={13} />
              </button>
            </div>
          )}
          <p className="text-xs text-txt-secondary truncate mt-0.5">{email}</p>
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border ${
                memberRole === "admin"
                  ? "bg-primary-light text-primary border-primary-border"
                  : "bg-subtle text-txt-secondary border-border-default"
              }`}
            >
              {memberRole === "admin" ? "Admin (Full Access)" : "Viewer (Read Only)"}
            </span>
            {providers.includes("google") && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-subtle text-txt-secondary">
                Google
              </span>
            )}
            {providers.includes("credential") && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-subtle text-txt-secondary">
                Password
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Account Details Section (Flat Divided Rows) */}
      <div className="pt-4">
        <div className="px-4 sm:px-6 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-txt-muted">
          Account Details
        </div>
        <div className="divide-y divide-border-subtle border-y border-border-subtle text-sm">
          <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3.5">
            <div className="flex items-center gap-2.5 text-txt-secondary shrink-0">
              <Mail size={15} className="text-txt-muted shrink-0" />
              <span>Email</span>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-txt-main truncate max-w-[160px] sm:max-w-[190px]">
                {email}
              </span>
              {emailVerified ? (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cash-in-light text-cash-in border border-cash-in-border shrink-0">
                  Verified
                </span>
              ) : (
                <button
                  type="button"
                  disabled={sendingVerification || cooldownSeconds > 0}
                  onClick={handleSendVerification}
                  className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed tabular-nums"
                >
                  {sendingVerification
                    ? "Sending…"
                    : cooldownSeconds > 0
                    ? `Resend ${cooldownLabel}`
                    : "Verify"}
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between px-4 sm:px-6 py-3.5">
            <div className="flex items-center gap-2.5 text-txt-secondary">
              <Shield size={15} className="text-txt-muted shrink-0" />
              <span>Business Role</span>
            </div>
            <span className="font-semibold text-txt-main capitalize">{memberRole}</span>
          </div>

          {user?.createdAt && (
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5">
              <div className="flex items-center gap-2.5 text-txt-secondary">
                <Calendar size={15} className="text-txt-muted shrink-0" />
                <span>Member Since</span>
              </div>
              <span className="font-semibold text-txt-main">
                {formatDate(user.createdAt.toString()).split(",")[0] || "Recently"}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Security & Password Section */}
      {hasPassword !== null && (
        <div className="pt-5 pb-4">
          <div className="px-4 sm:px-6 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-txt-muted">
            Security
          </div>
          <div className="border-y border-border-subtle">
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5">
              <div className="flex items-center gap-2.5 text-sm">
                <KeyRound size={15} className="text-txt-muted shrink-0" />
                <span className="font-medium text-txt-main">
                  {hasPassword ? "Password" : "Email & Password Login"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setShowPasswordForm((prev) => !prev);
                }}
                className="relative text-xs font-semibold text-primary hover:underline cursor-pointer before:content-[''] before:absolute before:-inset-2"
              >
                {showPasswordForm ? "Cancel" : hasPassword ? "Change Password" : "Set Password"}
              </button>
            </div>

            {showPasswordForm && (
              <form
                onSubmit={handlePasswordSubmit}
                className="flex flex-col gap-3 px-4 sm:px-6 pb-4 pt-3 border-t border-border-subtle bg-subtle/20"
              >
                {hasPassword && (
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    placeholder="Current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full bg-surface border border-border-default rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-txt-main placeholder:text-txt-muted focus:outline-none focus:border-primary"
                  />
                )}
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="New password (min. 8 characters)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-surface border border-border-default rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-txt-main placeholder:text-txt-muted focus:outline-none focus:border-primary"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-surface border border-border-default rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-txt-main placeholder:text-txt-muted focus:outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="w-full min-h-[44px] py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-sm font-semibold text-white transition-all cursor-pointer disabled:opacity-50"
                >
                  {savingPassword
                    ? "Saving…"
                    : hasPassword
                    ? "Update Password"
                    : "Save Password"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </ResponsiveModal>
  );
}
