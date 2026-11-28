"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Wallet } from "lucide-react";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("token");
    const err = params.get("error");
    if (err) {
      setError("Reset link is invalid or has expired. Please request a new one.");
    }
    setToken(t);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!token) {
      setError("Missing reset token. Please request a new password reset link.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const { error: resetError } = await authClient.resetPassword({
        newPassword,
        token,
      });
      if (resetError) {
        setError(resetError.message ?? "Could not reset password. The link may have expired.");
      } else {
        router.push("/sign-in");
      }
    } catch {
      setError("Could not reset password. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8">
      <div className="flex items-center justify-center gap-2.5 mb-6">
        <div className="w-10 h-10 rounded-2xl bg-linear-to-tr from-blue-600 to-blue-500 text-white flex items-center justify-center shadow-md shadow-blue-500/25">
          <Wallet size={20} className="stroke-[2.2]" />
        </div>
        <span className="text-2xl font-bold tracking-tight text-txt-main">
          Cash<span className="text-primary">Book</span>
        </span>
      </div>

      <div className="text-center mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-txt-main tracking-tight">
          Set new password
        </h1>
        <p className="text-xs sm:text-sm text-txt-secondary mt-1">
          Choose a strong password for your CashBook account
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && (
          <div className="bg-cash-out-light border border-cash-out-border text-cash-out text-xs px-3.5 py-2.5 rounded-xl">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-txt-main">New Password</label>
          <div className="relative">
            <Lock
              size={16}
              className="text-txt-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min. 8 characters"
              className="w-full bg-subtle border border-border-default rounded-2xl pl-10 pr-10 py-2.5 sm:py-3 text-sm text-txt-main placeholder:text-txt-muted focus:outline-none focus:bg-surface focus:border-primary transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              tabIndex={-1}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-txt-muted hover:text-txt-main p-1 rounded-md transition-colors cursor-pointer"
              title={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-txt-main">Confirm Password</label>
          <div className="relative">
            <Lock
              size={16}
              className="text-txt-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="w-full bg-subtle border border-border-default rounded-2xl pl-10 pr-4 py-2.5 sm:py-3 text-sm text-txt-main placeholder:text-txt-muted focus:outline-none focus:bg-surface focus:border-primary transition-colors"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 sm:py-3.5 rounded-full font-bold text-sm bg-primary hover:bg-primary-hover text-white shadow-md shadow-primary/20 transition-all disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2 mt-2"
        >
          <span>{loading ? "Updating…" : "Update Password"}</span>
          <ArrowRight size={16} />
        </button>
      </form>

      <div className="text-center mt-6">
        <Link
          href="/sign-in"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-txt-secondary hover:text-primary transition-colors"
        >
          <ArrowLeft size={14} />
          <span>Back to Sign In</span>
        </Link>
      </div>
    </div>
  );
}
