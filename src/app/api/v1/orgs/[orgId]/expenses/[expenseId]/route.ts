import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { dailyLogs, expenses } from "@/db/schema";
import { requireOrgMember } from "@/lib/auth-helpers";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

const updateExpenseSchema = z.object({
  title: z.string().min(1).max(100).optional(),
  category: z.string().max(50).optional(),
  isArchived: z.boolean().optional(),
});

type RouteProps = {
  params: Promise<{ orgId: string; expenseId: string }>;
};

// GET /api/v1/orgs/:orgId/expenses/:expenseId
export async function GET(_req: NextRequest, { params }: RouteProps) {
  const { orgId, expenseId } = await params;
  const authRes = await requireOrgMember(orgId);
  if (!authRes.success) return authRes.response;

  const expense = await db.query.expenses.findFirst({
    where: and(
      eq(expenses.id, expenseId),
      eq(expenses.orgId, orgId),
      isNull(expenses.deletedAt)
    ),
    with: {
      createdByUser: {
        columns: { id: true, name: true, email: true },
      },
      updatedByUser: {
        columns: { id: true, name: true, email: true },
      },
    },
  });

  if (!expense) {
    return NextResponse.json(
      { success: false, error: "Expense ledger not found" },
      { status: 404 }
    );
  }

  const enriched = {
    ...expense,
    createdByName: expense.createdByUser?.name || expense.createdByUser?.email || null,
    updatedByName: expense.updatedByUser?.name || expense.updatedByUser?.email || null,
  };

  return NextResponse.json({ success: true, data: enriched });
}

// PATCH /api/v1/orgs/:orgId/expenses/:expenseId (Admin only)
export async function PATCH(req: NextRequest, { params }: RouteProps) {
  const { orgId, expenseId } = await params;
  const authRes = await requireOrgMember(orgId, "admin");
  if (!authRes.success) return authRes.response;

  try {
    const body = await req.json();
    const validated = updateExpenseSchema.parse(body);

    const [updated] = await db
      .update(expenses)
      .set({
        ...validated,
        updatedBy: authRes.context.userId,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(expenses.id, expenseId),
          eq(expenses.orgId, orgId),
          isNull(expenses.deletedAt)
        )
      )
      .returning();

    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Expense ledger not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: err.issues[0].message },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: "Failed to update expense ledger" },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/orgs/:orgId/expenses/:expenseId (Admin only)
// Docs ref §3.4: Soft-deletes empty books, or cascade soft-deletes archived books when ?force=true
export async function DELETE(req: NextRequest, { params }: RouteProps) {
  const { orgId, expenseId } = await params;
  const authRes = await requireOrgMember(orgId, "admin");
  if (!authRes.success) return authRes.response;

  const force = new URL(req.url).searchParams.get("force") === "true";

  const expense = await db.query.expenses.findFirst({
    where: and(eq(expenses.id, expenseId), eq(expenses.orgId, orgId)),
  });

  // Idempotent: If record is already deleted or missing, return success
  if (!expense || expense.deletedAt) {
    return NextResponse.json({
      success: true,
      message: "Expense ledger already deleted",
    });
  }

  if (expense.logCount > 0 && !(force && expense.isArchived)) {
    return NextResponse.json(
      {
        success: false,
        error:
          "Cannot delete an active book with existing logs. Archive it first to preserve history or delete from Archived Books.",
      },
      { status: 400 }
    );
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    if (expense.logCount > 0) {
      await tx
        .update(dailyLogs)
        .set({
          deletedAt: now,
          updatedAt: now,
          updatedBy: authRes.context.userId,
        })
        .where(
          and(
            eq(dailyLogs.orgId, orgId),
            eq(dailyLogs.expenseId, expenseId),
            isNull(dailyLogs.deletedAt)
          )
        );
    }

    await tx
      .update(expenses)
      .set({
        deletedAt: now,
        updatedAt: now,
        updatedBy: authRes.context.userId,
      })
      .where(and(eq(expenses.id, expenseId), eq(expenses.orgId, orgId)));
  });

  return NextResponse.json({
    success: true,
    message: "Expense ledger deleted successfully",
  });
}
