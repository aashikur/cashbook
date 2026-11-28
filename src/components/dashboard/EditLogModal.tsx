"use client";

import React, { useState, useEffect } from "react";
import { localDb } from "@/lib/local-db";
import { enqueueSyncItem } from "@/lib/sync-service";
import { useAppStore } from "@/store/app-store";
import CategoryPillSelector from "./CategoryPillSelector";
import DateTimeInlineBar from "./DateTimeInlineBar";
import ResponsiveModal from "@/components/ui/ResponsiveModal";
import {
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";

interface EditLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdated?: () => void;
  orgId: string;
  expenseId: string;
  log: {
    id: string;
    amountPaisa: number;
    type?: "in" | "out";
    category?: string;
    note: string;
    logDate: string;
    attachments?: Array<{ key: string; url: string; mimeType: string }>;
  } | null;
}

export default function EditLogModal({
  isOpen,
  onClose,
  onUpdated,
  orgId,
  expenseId,
  log,
}: EditLogModalProps) {
  const { activeOrg } = useAppStore();

  const [type, setType] = useState<"in" | "out">("out");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("General");
  const [note, setNote] = useState("");
  const [logDate, setLogDate] = useState("");
  const [logTime, setLogTime] = useState("12:00");
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Populate data when log changes
  useEffect(() => {
    if (!log) return;
    const isActuallyIn =
      log.type === "in" ||
      log.note.startsWith("[IN]") ||
      log.note.toLowerCase().includes("income") ||
      log.note.toLowerCase().includes("cash in");

    setType(isActuallyIn ? "in" : "out");
    setAmount((log.amountPaisa / 100).toFixed(2));
    setCategory(log.category || "General");
    setNote(log.note.replace(/^\[IN\]\s*/, ""));
    setLogDate(log.logDate || new Date().toISOString().slice(0, 10));
    const now = new Date();
    setLogTime(`${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`);
    setError("");
  }, [log]);

  // Load custom categories from Dexie
  useEffect(() => {
    if (!orgId) return;
    localDb.dailyLogs
      .where("orgId")
      .equals(orgId)
      .toArray()
      .then((logs) => {
        const unique = Array.from(
          new Set(logs.map((l) => l.category).filter(Boolean) as string[])
        );
        setCustomCategories(unique);
      })
      .catch(() => {});
  }, [orgId]);

  if (!isOpen || !log) return null;

  const currencySymbol = activeOrg?.currency === "BDT" ? "৳" : "$";
  const isIn = type === "in";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!log) return;
    if (activeOrg?.role !== "admin") {
      setError("Forbidden: Only business editors can modify transactions");
      return;
    }

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Please enter a valid positive amount");
      return;
    }

    setLoading(true);
    setError("");

    const newAmountPaisa = Math.round(parsedAmount * 100);
    const oldSigned =
      log.type === "in" ? log.amountPaisa : -log.amountPaisa;
    const newSigned = type === "in" ? newAmountPaisa : -newAmountPaisa;
    const deltaSigned = newSigned - oldSigned;
    const now = new Date().toISOString();

    const patchPayload = {
      type,
      category: category || "General",
      amountPaisa: newAmountPaisa,
      note: note.trim(),
      logDate,
    };

    try {
      // 1. Optimistic update local Dexie database
      await localDb.dailyLogs.update(log.id, {
        ...patchPayload,
        updatedAt: now,
      });

      // Update parent expense total if signed amount changed
      if (deltaSigned !== 0) {
        const exp = await localDb.expenses.get(expenseId);
        if (exp) {
          await localDb.expenses.update(expenseId, {
            totalSpent: exp.totalSpent + deltaSigned,
            updatedAt: now,
          });
        }
      }

      // 2. Network request with offline queue fallback
      if (navigator.onLine) {
        try {
          const res = await fetch(`/api/v1/orgs/${orgId}/logs/${log.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patchPayload),
          });

          if (!res.ok) {
            await enqueueSyncItem({
              entityType: "daily_log",
              entityId: log.id,
              operation: "UPDATE",
              orgId,
              payload: patchPayload,
            });
          }
        } catch {
          await enqueueSyncItem({
            entityType: "daily_log",
            entityId: log.id,
            operation: "UPDATE",
            orgId,
            payload: patchPayload,
          });
        }
      } else {
        await enqueueSyncItem({
          entityType: "daily_log",
          entityId: log.id,
          operation: "UPDATE",
          orgId,
          payload: patchPayload,
        });
      }

      setLoading(false);
      onClose();
      onUpdated?.();
    } catch (err) {
      console.error("Error editing log:", err);
      setError("Failed to save changes");
      setLoading(false);
    }
  }

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={isIn ? "Edit Cash In Entry" : "Edit Cash Out Entry"}
      titleClassName={isIn ? "text-cash-in" : "text-cash-out"}
      footer={
        <button
          type="submit"
          form="edit-log-form"
          disabled={loading}
          className={`w-full min-h-[46px] py-3 rounded-xl font-bold text-sm text-white shadow-sm active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 ${
            isIn
              ? "bg-cash-in hover:bg-cash-in-hover shadow-cash-in/25"
              : "bg-cash-out hover:bg-cash-out-hover shadow-cash-out/25"
          }`}
        >
          {loading ? "Saving Changes..." : "Save Changes"}
        </button>
      }
    >
      {/* Cash In vs Cash Out Selector Pills */}
      <div className="flex bg-subtle p-1 rounded-2xl mb-4">
        <button
          type="button"
          onClick={() => setType("in")}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            isIn
              ? "bg-cash-in text-white shadow-sm"
              : "text-txt-secondary hover:text-txt-main"
          }`}
        >
          <ArrowDownLeft size={14} />
          <span>Cash In</span>
        </button>
        <button
          type="button"
          onClick={() => setType("out")}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            !isIn
              ? "bg-cash-out text-white shadow-sm"
              : "text-txt-secondary hover:text-txt-main"
          }`}
        >
          <ArrowUpRight size={14} />
          <span>Cash Out</span>
        </button>
      </div>

      {error && (
        <div className="mb-4 bg-cash-out-light border border-cash-out-border text-cash-out text-xs px-3 py-2.5 rounded-xl">
          {error}
        </div>
      )}

      <form id="edit-log-form" onSubmit={handleSubmit} autoComplete="off" className="flex flex-col gap-4">
        {/* Compact Date (left) & Time (right) Row */}
        <DateTimeInlineBar
          logDate={logDate}
          onDateChange={setLogDate}
          logTime={logTime}
          onTimeChange={setLogTime}
        />

        {/* Amount input */}
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-bold uppercase tracking-wider text-txt-secondary">
            Amount
          </label>
          <div className="relative">
            <span
              className={`absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold pointer-events-none ${
                isIn ? "text-cash-in" : "text-cash-out"
              }`}
            >
              {currencySymbol}
            </span>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              required
              autoComplete="off"
              data-lpignore="true"
              data-form-type="other"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full bg-subtle border border-border-default rounded-xl px-3.5 pl-8 py-2.5 text-base font-bold text-txt-main focus:outline-none focus:bg-surface focus:border-primary transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
          </div>
        </div>

        {/* Category Pill Selector */}
        <CategoryPillSelector
          selectedCategory={category}
          onSelectCategory={setCategory}
          availableCustomCategories={customCategories}
          onAddCustomCategory={(newCat) => {
            setCustomCategories((prev) =>
              prev.includes(newCat) ? prev : [...prev, newCat]
            );
          }}
          orgId={orgId}
        />

        {/* Remarks (Optional) */}
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-bold uppercase tracking-wider text-txt-secondary">
            Remarks <span className="normal-case font-normal text-txt-muted">(Optional)</span>
          </label>
          <input
            type="text"
            autoComplete="off"
            data-lpignore="true"
            placeholder="e.g. Supermarket, Dinner (Optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="bg-subtle border border-border-default rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-txt-main focus:outline-none focus:bg-surface focus:border-primary transition-colors"
          />
        </div>
      </form>
    </ResponsiveModal>
  );
}
