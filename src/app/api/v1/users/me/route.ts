import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { account, user } from "@/db/schema";
import { getSessionContext } from "@/lib/auth-helpers";

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1, "Display name is required").max(80),
});

/**
 * GET /api/v1/users/me
 * Returns current user profile and linked auth providers (without sensitive tokens).
 */
export async function GET() {
  const authRes = await getSessionContext();
  if (!authRes.success) return authRes.response;

  const { userId } = authRes.context;

  const [dbUser, linkedAccounts] = await Promise.all([
    db.query.user.findFirst({
      where: eq(user.id, userId),
      columns: {
        id: true,
        email: true,
        name: true,
        image: true,
        emailVerified: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    db
      .select({ providerId: account.providerId })
      .from(account)
      .where(eq(account.userId, userId)),
  ]);

  if (!dbUser) {
    return NextResponse.json(
      { success: false, error: "User not found." },
      { status: 404 }
    );
  }

  const providers = Array.from(new Set(linkedAccounts.map((a) => a.providerId)));

  return NextResponse.json({
    success: true,
    data: {
      id: dbUser.id,
      email: dbUser.email,
      displayName: dbUser.name,
      avatarUrl: dbUser.image,
      emailVerified: dbUser.emailVerified,
      providers,
      hasPassword: providers.includes("credential"),
      createdAt: dbUser.createdAt,
      updatedAt: dbUser.updatedAt,
    },
  });
}

/**
 * PATCH /api/v1/users/me
 * Updates the current user's display name.
 */
export async function PATCH(request: NextRequest) {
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

  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "Invalid input." },
      { status: 400 }
    );
  }

  const [updated] = await db
    .update(user)
    .set({
      name: parsed.data.displayName,
      updatedAt: new Date(),
    })
    .where(eq(user.id, authRes.context.userId))
    .returning({
      id: user.id,
      email: user.email,
      displayName: user.name,
      updatedAt: user.updatedAt,
    });

  // Trigger header read if needed for cache consistency
  await headers();

  return NextResponse.json({ success: true, data: updated });
}
