import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { dailyLogs, expenses } from "@/db/schema";
import { requireOrgMember } from "@/lib/auth-helpers";
import { and, eq, isNull, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

type RouteProps = {
  params: Promise<{ orgId: string }>;
};

// GET /api/v1/orgs/:orgId/reports/summary?year=2026&month=11
export async function GET(req: NextRequest, { params }: RouteProps) {
  const { orgId } = await params;
  const authRes = await requireOrgMember(orgId);
  if (!authRes.success) return authRes.response;

  const { searchParams } = new URL(req.url);
  const year = parseInt(searchParams.get("year") || `${new Date().getFullYear()}`, 10);
  const monthParam = searchParams.get("month");
  const month = monthParam ? parseInt(monthParam, 10) : null;
  const validMonth = month && month >= 1 && month <= 12 ? month : null;

  const sumInSql = sql<number>`coalesce(sum(case when ${dailyLogs.type} = 'in' then ${dailyLogs.amountPaisa} else 0 end), 0)::int`;
  const sumOutSql = sql<number>`coalesce(sum(case when ${dailyLogs.type} != 'in' then ${dailyLogs.amountPaisa} else 0 end), 0)::int`;
  const countSql = sql<number>`count(${dailyLogs.id})::int`;

  const baseConditions = [
    eq(dailyLogs.orgId, orgId),
    eq(dailyLogs.fiscalYear, year),
    isNull(dailyLogs.deletedAt),
    eq(expenses.isArchived, false),
    isNull(expenses.deletedAt),
  ];

  const scopedConditions = validMonth
    ? [...baseConditions, eq(dailyLogs.fiscalMonth, validMonth)]
    : baseConditions;

  const [monthlyRaw, bookRaw, categoryRaw] = await Promise.all([
    // 1. Monthly cash flow for the selected fiscal year
    db
      .select({
        fiscalYear: dailyLogs.fiscalYear,
        fiscalMonth: dailyLogs.fiscalMonth,
        totalInPaisa: sumInSql,
        totalOutPaisa: sumOutSql,
        logCount: countSql,
      })
      .from(dailyLogs)
      .innerJoin(expenses, eq(dailyLogs.expenseId, expenses.id))
      .where(and(...baseConditions))
      .groupBy(dailyLogs.fiscalYear, dailyLogs.fiscalMonth)
      .orderBy(dailyLogs.fiscalMonth),

    // 2. Per-book breakdown (filtered by year & optional month)
    db
      .select({
        expenseId: dailyLogs.expenseId,
        expenseTitle: expenses.title,
        totalInPaisa: sumInSql,
        totalOutPaisa: sumOutSql,
        logCount: countSql,
      })
      .from(dailyLogs)
      .innerJoin(expenses, eq(dailyLogs.expenseId, expenses.id))
      .where(and(...scopedConditions))
      .groupBy(dailyLogs.expenseId, expenses.title)
      .orderBy(sql`sum(${dailyLogs.amountPaisa}) desc`),

    // 3. Per-category breakdown (filtered by year & optional month)
    db
      .select({
        category: sql<string>`coalesce(nullif(trim(${dailyLogs.category}), ''), 'General')`,
        totalInPaisa: sumInSql,
        totalOutPaisa: sumOutSql,
        logCount: countSql,
      })
      .from(dailyLogs)
      .innerJoin(expenses, eq(dailyLogs.expenseId, expenses.id))
      .where(and(...scopedConditions))
      .groupBy(sql`coalesce(nullif(trim(${dailyLogs.category}), ''), 'General')`)
      .orderBy(sql`sum(${dailyLogs.amountPaisa}) desc`),
  ]);

  const monthlyBreakdown = monthlyRaw.map((m) => ({
    ...m,
    netBalancePaisa: m.totalInPaisa - m.totalOutPaisa,
  }));

  const bookBreakdown = bookRaw.map((b) => ({
    ...b,
    netBalancePaisa: b.totalInPaisa - b.totalOutPaisa,
  }));

  const categoryBreakdown = categoryRaw.map((c) => ({
    ...c,
    netBalancePaisa: c.totalInPaisa - c.totalOutPaisa,
  }));

  const totalInPaisa = bookBreakdown.reduce((acc, b) => acc + b.totalInPaisa, 0);
  const totalOutPaisa = bookBreakdown.reduce((acc, b) => acc + b.totalOutPaisa, 0);
  const netBalancePaisa = totalInPaisa - totalOutPaisa;

  return NextResponse.json({
    success: true,
    data: {
      year,
      month: validMonth,
      totalInPaisa,
      totalOutPaisa,
      netBalancePaisa,
      monthlyBreakdown,
      bookBreakdown,
      categoryBreakdown,
    },
  });
}
