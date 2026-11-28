/**
 * Better Auth server configuration.
 * Docs ref: §2.1 Authentication — Email/Password + Google OAuth
 */
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { Resend } from "resend";
import { db } from "@/db";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  baseURL:
    process.env.BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined),
  secret: process.env.BETTER_AUTH_SECRET || "default_local_dev_secret_32_characters_long_min",
  trustedOrigins: [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://192.168.1.105:3000",
    "http://192.168.*.*:3000",
    "http://10.*.*.*:3000",
    "https://cashbook.ashikbuilds.app",
    ...(process.env.NEXT_PUBLIC_APP_URL ? [process.env.NEXT_PUBLIC_APP_URL] : []),
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ...(process.env.BETTER_AUTH_TRUSTED_ORIGINS
      ? process.env.BETTER_AUTH_TRUSTED_ORIGINS.split(",").map((s) => s.trim())
      : []),
  ].filter(Boolean),
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false, // Default false until Resend domain is verified
    async sendResetPassword({ user, url }) {
      const apiKey = process.env.RESEND_API_KEY;
      if (!apiKey) {
        console.info(`[Auth] Password reset link for ${user.email}: ${url}`);
        return;
      }
      const resend = new Resend(apiKey);
      const from = process.env.EMAIL_FROM || "CashBook <onboarding@resend.dev>";
      await resend.emails.send({
        from,
        to: user.email,
        subject: "Reset your CashBook password",
        html: `<p>Hi ${user.name || "there"},</p><p>Click the link below to reset your CashBook password:</p><p><a href="${url}">Reset Password</a></p><p>If you didn't request this, you can safely ignore this email.</p>`,
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }) {
      const apiKey = process.env.RESEND_API_KEY;
      if (!apiKey) {
        console.info(`[Auth] Email verification link for ${user.email}: ${url}`);
        return;
      }
      const resend = new Resend(apiKey);
      const from = process.env.EMAIL_FROM || "CashBook <onboarding@resend.dev>";
      await resend.emails.send({
        from,
        to: user.email,
        subject: "Welcome to CashBook — Verify your email",
        html: `<p>Hi ${user.name || "there"},</p><p>You have created an account on <strong>CashBook</strong>.</p><p>Click the link below to verify your email address:</p><p><a href="${url}">Verify Email</a></p><p>If you didn't create this account, you can safely ignore this email.</p>`,
      });
    },
  },

  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "mock-client-id",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "mock-client-secret",
    },
  },

  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
      requireLocalEmailVerified: false,
    },
  },

  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
export type User = typeof auth.$Infer.Session.user;
