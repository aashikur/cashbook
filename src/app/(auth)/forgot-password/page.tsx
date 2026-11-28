"use client";

import React, { useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail, Wallet } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { error: resetError } = await authClient.requestPasswordReset({
        email,
        redirectTo: "/reset-password",
      });
      if (resetError) {
        setError(resetError.message ?? "Could not send reset email.");
      } else {
        setSent(true);
      }
    } catch {
      setError("Could not send reset email. Please try again.");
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
          Reset password
        </h1>
        <p className="text-xs sm:text-sm text-txt-secondary mt-1">
          Enter your account email and we&apos;ll send a reset link
        </p>
      </div>

      {sent ? (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl p-4 text-xs sm:text-sm flex flex-col items-center text-center gap-2 mb-6">
          <CheckCircle2 size={24} className="text-emerald-600" />
          <p className="font-semibold">Check your email</p>
          <p className="text-emerald-700">
            If an account exists for <span className="font-semibold">{email}</span>, a password reset link has been sent.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <div className="bg-cash-out-light border border-cash-out-border text-cash-out text-xs px-3.5 py-2.5 rounded-xl">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-txt-main">Email address</label>
            <div className="relative">
              <Mail
                size={16}
                className="text-txt-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-subtle border border-border-default rounded-2xl pl-10 pr-4 py-2.5 sm:py-3 text-sm text-txt-main placeholder:text-txt-muted focus:outline-none focus:bg-surface focus:border-primary transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 sm:py-3.5 rounded-full font-bold text-sm bg-primary hover:bg-primary-hover text-white shadow-md shadow-primary/20 transition-all disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2 mt-2"
          >
            <span>{loading ? "Sending…" : "Send Reset Link"}</span>
            <ArrowRight size={16} />
          </button>
        </form>
      )}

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
