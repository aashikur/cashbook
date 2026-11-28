import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { account } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getSessionContext } from "@/lib/auth-helpers";

const setPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password is too long."),
});

/**
 * POST /api/v1/users/me/set-password
 * Allows OAuth-only users (e.g. Google) to set an initial email/password credential
 * on their existing user account without creating a duplicate user.
 */
export async function POST(request: NextRequest) {
  const authRes = await getSessionContext();
  if (!authRes.success) return authRes.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = setPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "Invalid password." },
      { status: 400 }
    );
  }

  // Reject if a credential account already exists (must use Change Password instead)
  const existingCredential = await db.query.account.findFirst({
    where: and(
      eq(account.userId, authRes.context.userId),
      eq(account.providerId, "credential")
    ),
    columns: { id: true },
  });

  if (existingCredential) {
    return NextResponse.json(
      {
        success: false,
        error: "Password is already set. Use Change Password instead.",
      },
      { status: 400 }
    );
  }

  try {
    const reqHeaders = await headers();
    await auth.api.setPassword({
      body: { newPassword: parsed.data.newPassword },
      headers: reqHeaders,
    });

    return NextResponse.json({
      success: true,
      message: "Password set successfully. You can now sign in with email and password.",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not set password.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
