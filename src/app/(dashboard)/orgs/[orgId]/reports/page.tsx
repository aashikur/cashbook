"use client";

import React, { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import AppHeader from "@/components/layout/AppHeader";
import BottomNav from "@/components/layout/BottomNav";
import { useAppStore } from "@/store/app-store";
import { localDb } from "@/lib/local-db";
import { getCategoryIcon } from "@/lib/categories";
import { formatCurrency, isLogCashIn } from "@/lib/utils";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  ChevronRight,
  Download,
  Tag,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

type PageProps = {
  params: Promise<{ orgId: string }>;
};

interface MonthlySummary {
  fiscalYear: number;
  fiscalMonth: number;
  totalInPaisa: number;
  totalOutPaisa: number;
  netBalancePaisa: number;
  logCount: number;
}

interface BookSummary {
  expenseId: string;
  expenseTitle: string;
  totalInPaisa: number;
  totalOutPaisa: number;
  netBalancePaisa: number;
  logCount: number;
}

interface CategorySummary {
  category: string;
  totalInPaisa: number;
  totalOutPaisa: number;
  netBalancePaisa: number;
  logCount: number;
}

interface ServerReportData {
  year: number;
  month: number | null;
  totalInPaisa: number;
  totalOutPaisa: number;
  netBalancePaisa: number;
  monthlyBreakdown: MonthlySummary[];
  bookBreakdown: BookSummary[];
  categoryBreakdown: CategorySummary[];
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function OrgReportsPage({ params }: PageProps) {
  const { orgId } = use(params);
  const { activeOrg } = useAppStore();

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number | "all">("all");
  const [serverData, setServerData] = useState<ServerReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const currency = activeOrg?.currency || "BDT";

  // 1. Local-first Dexie queries for 0ms render & offline accuracy
  const activeBooks = useLiveQuery(
    async () =>
      localDb.expenses
        .where("orgId")
        .equals(orgId)
        .and((e) => !e.isArchived && !e.deletedAt)
        .toArray(),
    [orgId]
  );

  const localLogs = useLiveQuery(
    async () =>
      localDb.dailyLogs
        .where("orgId")
        .equals(orgId)
        .and((l) => !l.deletedAt && l.fiscalYear === selectedYear)
        .toArray(),
    [orgId, selectedYear]
  );

  // Compute local fallback report from Dexie
  const localReport = useMemo<ServerReportData | null>(() => {
    if (!activeBooks || !localLogs) return null;
    const bookMap = new Map(activeBooks.map((b) => [b.id, b]));
    const activeLogs = localLogs.filter((l) => bookMap.has(l.expenseId));

    const monthAgg = new Map<number, MonthlySummary>();
    const bookAgg = new Map<string, BookSummary>();
    const catAgg = new Map<string, CategorySummary>();

    let totalInPaisa = 0;
    let totalOutPaisa = 0;

    for (const log of activeLogs) {
      const cashIn = isLogCashIn(log);

      // Monthly breakdown always covers the full selectedYear
      const mEntry = monthAgg.get(log.fiscalMonth) || {
        fiscalYear: selectedYear,
        fiscalMonth: log.fiscalMonth,
        totalInPaisa: 0,
        totalOutPaisa: 0,
        netBalancePaisa: 0,
        logCount: 0,
      };
      if (cashIn) mEntry.totalInPaisa += log.amountPaisa;
      else mEntry.totalOutPaisa += log.amountPaisa;
      mEntry.netBalancePaisa = mEntry.totalInPaisa - mEntry.totalOutPaisa;
      mEntry.logCount += 1;
      monthAgg.set(log.fiscalMonth, mEntry);

      // Scoped by optional month filter
      if (selectedMonth !== "all" && log.fiscalMonth !== selectedMonth) continue;

      if (cashIn) totalInPaisa += log.amountPaisa;
      else totalOutPaisa += log.amountPaisa;

      const book = bookMap.get(log.expenseId);
      const bEntry = bookAgg.get(log.expenseId) || {
        expenseId: log.expenseId,
        expenseTitle: book?.title || "Untitled Book",
        totalInPaisa: 0,
        totalOutPaisa: 0,
        netBalancePaisa: 0,
        logCount: 0,
      };
      if (cashIn) bEntry.totalInPaisa += log.amountPaisa;
      else bEntry.totalOutPaisa += log.amountPaisa;
      bEntry.netBalancePaisa = bEntry.totalInPaisa - bEntry.totalOutPaisa;
      bEntry.logCount += 1;
      bookAgg.set(log.expenseId, bEntry);

      const catName = log.category?.trim() || "General";
      const cEntry = catAgg.get(catName) || {
        category: catName,
        totalInPaisa: 0,
        totalOutPaisa: 0,
        netBalancePaisa: 0,
        logCount: 0,
      };
      if (cashIn) cEntry.totalInPaisa += log.amountPaisa;
      else cEntry.totalOutPaisa += log.amountPaisa;
      cEntry.netBalancePaisa = cEntry.totalInPaisa - cEntry.totalOutPaisa;
      cEntry.logCount += 1;
      catAgg.set(catName, cEntry);
    }

    return {
      year: selectedYear,
      month: selectedMonth === "all" ? null : selectedMonth,
      totalInPaisa,
      totalOutPaisa,
      netBalancePaisa: totalInPaisa - totalOutPaisa,
      monthlyBreakdown: Array.from(monthAgg.values()).sort(
        (a, b) => a.fiscalMonth - b.fiscalMonth
      ),
      bookBreakdown: Array.from(bookAgg.values()).sort(
        (a, b) =>
          b.totalInPaisa + b.totalOutPaisa - (a.totalInPaisa + a.totalOutPaisa)
      ),
      categoryBreakdown: Array.from(catAgg.values()).sort(
        (a, b) =>
          b.totalInPaisa + b.totalOutPaisa - (a.totalInPaisa + a.totalOutPaisa)
      ),
    };
  }, [activeBooks, localLogs, selectedYear, selectedMonth]);

  // 2. Background server fetch (authoritative across 15-year PostgreSQL history)
  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const monthQuery = selectedMonth === "all" ? "" : `&month=${selectedMonth}`;
      const res = await fetch(
        `/api/v1/orgs/${orgId}/reports/summary?year=${selectedYear}${monthQuery}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const { data } = await res.json();
        setServerData(data);
      }
    } catch {
      // Offline: rely on localReport
    } finally {
      setLoading(false);
    }
  }, [orgId, selectedYear, selectedMonth]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  // Use authoritative server data when it matches the selected filter, otherwise 0ms localReport
  const report =
    serverData &&
    serverData.year === selectedYear &&
    serverData.month === (selectedMonth === "all" ? null : selectedMonth)
      ? serverData
      : localReport;

  const totalInPaisa = report?.totalInPaisa ?? 0;
  const totalOutPaisa = report?.totalOutPaisa ?? 0;
  const netBalancePaisa = report?.netBalancePaisa ?? 0;
  const monthlyData = report?.monthlyBreakdown ?? [];
  const bookData = report?.bookBreakdown ?? [];
  const categoryData = report?.categoryBreakdown ?? [];

  const maxMonthlyVolume = useMemo(
    () =>
      monthlyData.reduce(
        (max, m) => Math.max(max, m.totalInPaisa, m.totalOutPaisa),
        0
      ),
    [monthlyData]
  );

  function exportCSV() {
    const rows: string[][] = [
      ["Section", "Name", "Cash In", "Cash Out", "Net Balance", "Entries"],
      ...monthlyData.map((m) => [
        "Monthly",
        `${MONTH_NAMES[m.fiscalMonth - 1]} ${m.fiscalYear}`,
        (m.totalInPaisa / 100).toFixed(2),
        (m.totalOutPaisa / 100).toFixed(2),
        (m.netBalancePaisa / 100).toFixed(2),
        String(m.logCount),
      ]),
      ...bookData.map((b) => [
        "Book",
        b.expenseTitle,
        (b.totalInPaisa / 100).toFixed(2),
        (b.totalOutPaisa / 100).toFixed(2),
        (b.netBalancePaisa / 100).toFixed(2),
        String(b.logCount),
      ]),
      ...categoryData.map((c) => [
        "Category",
        c.category,
        (c.totalInPaisa / 100).toFixed(2),
        (c.totalOutPaisa / 100).toFixed(2),
        (c.netBalancePaisa / 100).toFixed(2),
        String(c.logCount),
      ]),
    ];

    const csv = rows
      .map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const suffix =
      selectedMonth === "all"
        ? `${selectedYear}`
        : `${selectedYear}_${String(selectedMonth).padStart(2, "0")}`;
    a.download = `cashbook_summary_${suffix}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const yearOptions = Array.from({ length: 15 }, (_, i) => currentYear - i);

  return (
    <div className="min-h-screen flex flex-col bg-canvas pb-24">
      <AppHeader />

      <main className="max-w-xl mx-auto w-full px-0 sm:px-4 pt-4 flex flex-col gap-5 flex-1">
        {/* Top Toolbar */}
        <div className="px-4 sm:px-0 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/dashboard"
              className="relative w-10 h-10 -ml-1.5 rounded-full bg-surface border border-border-default flex items-center justify-center text-txt-secondary hover:text-txt-main hover:bg-subtle active:scale-95 transition-all shrink-0 touch-manipulation before:absolute before:-inset-1 before:content-['']"
              title="Back to Books"
              aria-label="Back to Books"
            >
              <ArrowLeft size={18} />
            </Link>
            <h1 className="text-base sm:text-lg font-bold text-txt-main tracking-tight truncate">
              Cash Flow &amp; Reports
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <select
              aria-label="Select Month"
              value={selectedMonth}
              onChange={(e) => {
                const v = e.target.value;
                setSelectedMonth(v === "all" ? "all" : parseInt(v, 10));
              }}
              className="bg-surface border border-border-default rounded-xl px-2.5 py-2 text-base sm:text-xs font-semibold text-txt-main focus:outline-none focus:border-primary cursor-pointer"
            >
              <option value="all">All Year</option>
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m.slice(0, 3)}
                </option>
              ))}
            </select>

            <select
              aria-label="Select Fiscal Year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
              className="bg-surface border border-border-default rounded-xl px-2.5 py-2 text-base sm:text-xs font-semibold text-txt-main focus:outline-none focus:border-primary cursor-pointer"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={exportCSV}
              className="relative w-10 h-10 rounded-xl border border-border-default bg-surface hover:bg-subtle text-txt-secondary hover:text-txt-main active:scale-95 flex items-center justify-center transition-all cursor-pointer touch-manipulation before:absolute before:-inset-1 before:content-['']"
              title="Export CSV Report"
              aria-label="Export CSV Report"
            >
              <Download size={16} />
            </button>
          </div>
        </div>

        {/* 3-Metric Cash Flow Summary Card */}
        <section className="mx-4 sm:mx-0 bg-surface border border-border-default rounded-2xl p-4 shadow-xs flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-txt-muted">
              {selectedMonth === "all"
                ? `${selectedYear} Net Cash Flow`
                : `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear} Net Flow`}
            </span>
            {loading && !report && (
              <span className="text-[10px] text-txt-muted">Syncing…</span>
            )}
          </div>

          <div
            className={`text-2xl sm:text-3xl font-black tracking-tight tabular-nums ${
              netBalancePaisa < 0
                ? "text-cash-out"
                : netBalancePaisa > 0
                ? "text-cash-in"
                : "text-txt-main"
            }`}
          >
            {netBalancePaisa < 0 ? "-" : netBalancePaisa > 0 ? "+" : ""}
            {formatCurrency(Math.abs(netBalancePaisa) / 100, currency)}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-border-subtle">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-cash-in-light text-cash-in flex items-center justify-center shrink-0">
                <TrendingUp size={16} />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-semibold text-txt-muted uppercase block">
                  Total In
                </span>
                <span className="text-sm font-bold text-cash-in tabular-nums truncate block">
                  +{formatCurrency(totalInPaisa / 100, currency)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-cash-out-light text-cash-out flex items-center justify-center shrink-0">
                <TrendingDown size={16} />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-semibold text-txt-muted uppercase block">
                  Total Out
                </span>
                <span className="text-sm font-bold text-cash-out tabular-nums truncate block">
                  -{formatCurrency(totalOutPaisa / 100, currency)}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Monthly Cash Flow (only shown when viewing full year) */}
        {selectedMonth === "all" && (
          <section className="flex flex-col gap-2">
            <h2 className="px-4 sm:px-1 text-[11px] font-bold uppercase tracking-wider text-txt-muted flex items-center gap-1.5">
              <BarChart3 size={13} className="text-primary" />
              <span>Monthly Cash Flow</span>
            </h2>

            {monthlyData.length === 0 ? (
              <div className="bg-surface border-y sm:border border-border-default rounded-none sm:rounded-2xl p-8 text-center text-xs text-txt-muted">
                No transactions recorded in {selectedYear}.
              </div>
            ) : (
              <div className="bg-surface border-y sm:border border-border-default rounded-none sm:rounded-2xl divide-y divide-border-subtle overflow-hidden">
                {monthlyData.map((row) => {
                  const inPct =
                    maxMonthlyVolume > 0
                      ? (row.totalInPaisa / maxMonthlyVolume) * 100
                      : 0;
                  const outPct =
                    maxMonthlyVolume > 0
                      ? (row.totalOutPaisa / maxMonthlyVolume) * 100
                      : 0;

                  return (
                    <button
                      key={row.fiscalMonth}
                      type="button"
                      onClick={() => setSelectedMonth(row.fiscalMonth)}
                      className="w-full text-left px-4 py-3 hover:bg-subtle/40 transition-colors cursor-pointer flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-txt-main">
                          {MONTH_NAMES[row.fiscalMonth - 1]}
                          <span className="text-txt-muted font-normal ml-1.5">
                            ({row.logCount})
                          </span>
                        </span>
                        <span
                          className={`font-bold tabular-nums ${
                            row.netBalancePaisa >= 0 ? "text-cash-in" : "text-cash-out"
                          }`}
                        >
                          {row.netBalancePaisa >= 0 ? "+" : "-"}
                          {formatCurrency(Math.abs(row.netBalancePaisa) / 100, currency)}
                        </span>
                      </div>

                      <div className="flex flex-col gap-1">
                        {row.totalInPaisa > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full bg-subtle overflow-hidden">
                              <div
                                className="h-full bg-cash-in rounded-full"
                                style={{ width: `${Math.max(2, inPct)}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-medium text-cash-in tabular-nums w-20 text-right">
                              +{formatCurrency(row.totalInPaisa / 100, currency)}
                            </span>
                          </div>
                        )}
                        {row.totalOutPaisa > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full bg-subtle overflow-hidden">
                              <div
                                className="h-full bg-cash-out rounded-full"
                                style={{ width: `${Math.max(2, outPct)}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-medium text-cash-out tabular-nums w-20 text-right">
                              -{formatCurrency(row.totalOutPaisa / 100, currency)}
                            </span>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* By Book Breakdown (Flat Divided List, Clickable to Open Book) */}
        <section className="flex flex-col gap-2">
          <h2 className="px-4 sm:px-1 text-[11px] font-bold uppercase tracking-wider text-txt-muted flex items-center gap-1.5">
            <BookOpen size={13} className="text-primary" />
            <span>Breakdown by Book</span>
          </h2>

          {bookData.length === 0 ? (
            <div className="bg-surface border-y sm:border border-border-default rounded-none sm:rounded-2xl p-6 text-center text-xs text-txt-muted">
              No book activity for this period.
            </div>
          ) : (
            <div className="bg-surface border-y sm:border border-border-default rounded-none sm:rounded-2xl divide-y divide-border-subtle overflow-hidden">
              {bookData.map((item) => (
                <Link
                  key={item.expenseId}
                  href={`/orgs/${orgId}/expenses/${item.expenseId}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-subtle/40 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-semibold text-txt-main block truncate">
                      {item.expenseTitle}
                    </span>
                    <span className="text-[11px] text-txt-muted">
                      {item.logCount} {item.logCount === 1 ? "entry" : "entries"} •{" "}
                      <span className="text-cash-in">
                        +{formatCurrency(item.totalInPaisa / 100, currency)}
                      </span>{" "}
                      /{" "}
                      <span className="text-cash-out">
                        -{formatCurrency(item.totalOutPaisa / 100, currency)}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        item.netBalancePaisa >= 0 ? "text-cash-in" : "text-cash-out"
                      }`}
                    >
                      {item.netBalancePaisa >= 0 ? "+" : "-"}
                      {formatCurrency(Math.abs(item.netBalancePaisa) / 100, currency)}
                    </span>
                    <ChevronRight size={15} className="text-txt-muted" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* By Category Breakdown (True log.category grouping) */}
        <section className="flex flex-col gap-2 pb-2">
          <h2 className="px-4 sm:px-1 text-[11px] font-bold uppercase tracking-wider text-txt-muted flex items-center gap-1.5">
            <Tag size={13} className="text-primary" />
            <span>Breakdown by Category</span>
          </h2>

          {categoryData.length === 0 ? (
            <div className="bg-surface border-y sm:border border-border-default rounded-none sm:rounded-2xl p-6 text-center text-xs text-txt-muted">
              No categorized entries for this period.
            </div>
          ) : (
            <div className="bg-surface border-y sm:border border-border-default rounded-none sm:rounded-2xl divide-y divide-border-subtle overflow-hidden">
              {categoryData.map((cat) => {
                const Icon = getCategoryIcon(cat.category);
                return (
                  <div
                    key={cat.category}
                    className="flex items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-8 h-8 rounded-xl bg-subtle text-primary flex items-center justify-center shrink-0">
                        <Icon size={15} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-sm font-semibold text-txt-main block truncate">
                          {cat.category}
                        </span>
                        <span className="text-[11px] text-txt-muted">
                          {cat.logCount} {cat.logCount === 1 ? "entry" : "entries"}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`text-sm font-bold tabular-nums block ${
                          cat.netBalancePaisa >= 0 ? "text-cash-in" : "text-cash-out"
                        }`}
                      >
                        {cat.netBalancePaisa >= 0 ? "+" : "-"}
                        {formatCurrency(Math.abs(cat.netBalancePaisa) / 100, currency)}
                      </span>
                      <span className="text-[10px] text-txt-muted tabular-nums">
                        In {formatCurrency(cat.totalInPaisa / 100, currency)} • Out{" "}
                        {formatCurrency(cat.totalOutPaisa / 100, currency)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
      <BottomNav />
    </div>
  );
}
