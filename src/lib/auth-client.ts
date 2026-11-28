import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL:
    typeof window !== "undefined"
      ? window.location.origin
      : (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
});

export const {
  signIn,
  signUp,
  signOut,
  useSession,
  getSession,
} = authClient;

/**
 * Validates a redirect callbackUrl to prevent open-redirect vulnerabilities.
 * Only allows internal relative paths starting with a single "/".
 */
export function getSafeCallbackUrl(raw: string | null, fallback = "/dashboard"): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return fallback;
  }
  return raw;
}

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  account_not_linked: "This email is already registered with another sign-in method.",
  access_denied: "Google sign-in was cancelled.",
  unable_to_create_user: "Could not create your account. Please try again.",
  state_mismatch: "Sign-in session expired. Please try again.",
};

/**
 * Maps Better Auth OAuth error query codes to user-friendly messages.
 */
export function getOAuthErrorMessage(code: string | null): string | null {
  if (!code) return null;
  return OAUTH_ERROR_MESSAGES[code] ?? "Google sign-in failed. Please try again.";
}
