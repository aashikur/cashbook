"use client";

import React, { useEffect, useState } from "react";
import { authClient, useSession } from "@/lib/auth-client";
import { useAppStore } from "@/store/app-store";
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

  if (!isOpen) return null;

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-150"
        onClick={onClose}
      />

      {/* Modal Card */}
      <div className="bg-surface border border-border-default w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-6 shadow-xl relative animate-in zoom-in-95 duration-150 flex flex-col gap-4 z-10">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400 flex items-center justify-center">
              <User size={16} />
            </div>
            <h3 className="text-base font-bold text-txt-main">Your Profile</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl text-txt-muted hover:text-txt-main hover:bg-subtle flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`text-xs px-3.5 py-2.5 rounded-xl border ${
              feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300"
                : "bg-cash-out-light border-cash-out-border text-cash-out"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* User Card with Initials Badge */}
        <div className="flex items-center gap-4 p-4 rounded-2xl bg-subtle/50 border border-border-subtle">
          <div className="w-14 h-14 rounded-2xl bg-primary text-white font-extrabold text-lg flex items-center justify-center shadow-md shrink-0">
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
                  className="w-full bg-surface border border-border-default rounded-lg px-2.5 py-1 text-xs font-semibold text-txt-main focus:outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={savingName}
                  className="p-1.5 rounded-lg bg-primary text-white hover:bg-primary-hover cursor-pointer disabled:opacity-50"
                  title="Save name"
                >
                  <Check size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingName(false);
                    setDisplayName(user?.name || "");
                  }}
                  className="p-1.5 rounded-lg bg-subtle text-txt-secondary hover:text-txt-main cursor-pointer"
                  title="Cancel"
                >
                  <X size={14} />
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-1.5">
                <h4 className="text-sm font-bold text-txt-main truncate">{name}</h4>
                <button
                  type="button"
                  onClick={() => setIsEditingName(true)}
                  className="relative p-1 rounded-md text-txt-muted hover:text-primary transition-colors cursor-pointer before:content-[''] before:absolute before:-inset-2"
                  title="Edit display name"
                >
                  <Pencil size={12} />
                </button>
              </div>
            )}
            <p className="text-xs text-txt-secondary truncate mt-0.5">{email}</p>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border ${
                  memberRole === "admin"
                    ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800"
                    : "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800"
                }`}
              >
                {memberRole === "admin" ? "Admin (Full Access)" : "Viewer (Read Only)"}
              </span>
              {providers.includes("google") && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-subtle border border-border-default text-txt-secondary">
                  Google
                </span>
              )}
              {providers.includes("credential") && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-subtle border border-border-default text-txt-secondary">
                  Password
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Info Rows */}
        <div className="flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between p-3 rounded-xl bg-subtle/30 border border-border-subtle/60">
            <div className="flex items-center gap-2 text-txt-secondary">
              <Mail size={14} className="text-txt-muted" />
              <span>Email Address</span>
            </div>
            <span className="font-semibold text-txt-main truncate max-w-[200px]">{email}</span>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-subtle/30 border border-border-subtle/60">
            <div className="flex items-center gap-2 text-txt-secondary">
              <Shield size={14} className="text-txt-muted" />
              <span>Business Role</span>
            </div>
            <span className="font-semibold text-txt-main capitalize">{memberRole}</span>
          </div>

          {user?.createdAt && (
            <div className="flex items-center justify-between p-3 rounded-xl bg-subtle/30 border border-border-subtle/60">
              <div className="flex items-center gap-2 text-txt-secondary">
                <Calendar size={14} className="text-txt-muted" />
                <span>Account Member Since</span>
              </div>
              <span className="font-semibold text-txt-main">
                {formatDate(user.createdAt.toString()).split(",")[0] || "Recently"}
              </span>
            </div>
          )}
        </div>

        {/* Password Management (Set Password for Google-only users / Change Password for credential users) */}
        {hasPassword !== null && (
          <div className="border border-border-subtle rounded-xl p-3 bg-subtle/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs">
                <KeyRound size={14} className="text-txt-muted" />
                <span className="font-semibold text-txt-main">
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
              <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-2.5 mt-3 pt-3 border-t border-border-subtle">
                {hasPassword && (
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    placeholder="Current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full bg-surface border border-border-default rounded-xl px-3 py-2 text-xs text-txt-main placeholder:text-txt-muted focus:outline-none focus:border-primary"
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
                  className="w-full bg-surface border border-border-default rounded-xl px-3 py-2 text-xs text-txt-main placeholder:text-txt-muted focus:outline-none focus:border-primary"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-surface border border-border-default rounded-xl px-3 py-2 text-xs text-txt-main placeholder:text-txt-muted focus:outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="w-full py-2 rounded-xl bg-primary hover:bg-primary-hover text-xs font-semibold text-white transition-all cursor-pointer disabled:opacity-50"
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
        )}

        {/* Done Button */}
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary-hover active:scale-95 text-xs font-semibold text-white transition-all shadow-sm cursor-pointer touch-manipulation"
        >
          Done
        </button>
      </div>
    </div>
  );
}
