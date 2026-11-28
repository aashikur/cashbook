"use client";

import React, { useState } from "react";
import { useAppStore } from "@/store/app-store";
import { localDb } from "@/lib/local-db";
import { enqueueSyncItem } from "@/lib/sync-service";
import ResponsiveModal from "@/components/ui/ResponsiveModal";
import { BookOpen } from "lucide-react";

interface CreateExpenseModalProps {
  onCreated?: () => void;
}

export default function CreateExpenseModal({ onCreated }: CreateExpenseModalProps) {
  const { activeOrg, isAddExpenseOpen, setAddExpenseOpen } = useAppStore();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!isAddExpenseOpen || !activeOrg) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !activeOrg) return;

    setLoading(true);
    setError("");

    const expenseId = crypto.randomUUID();
    const now = new Date().toISOString();

    const payload = {
      id: expenseId,
      title: title.trim(),
      category: category.trim() || undefined,
    };

    // 1. Optimistically write to local Dexie database for instant UI response
    await localDb.expenses.put({
      id: expenseId,
      orgId: activeOrg.id,
      title: payload.title,
      category: payload.category,
      totalSpent: 0,
      logCount: 0,
      isArchived: false,
      createdBy: "current_user",
      createdAt: now,
      updatedAt: now,
      syncStatus: navigator.onLine ? "synced" : "pending",
    });

    // 2. If online, sync to server; if offline, enqueue in syncQueue
    if (navigator.onLine) {
      try {
        const res = await fetch(`/api/v1/orgs/${activeOrg.id}/expenses`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": expenseId,
          },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          await enqueueSyncItem({
            entityType: "expense",
            entityId: expenseId,
            operation: "CREATE",
            orgId: activeOrg.id,
            payload,
          });
        }
      } catch {
        await enqueueSyncItem({
          entityType: "expense",
          entityId: expenseId,
          operation: "CREATE",
          orgId: activeOrg.id,
          payload,
        });
      }
    } else {
      await enqueueSyncItem({
        entityType: "expense",
        entityId: expenseId,
        operation: "CREATE",
        orgId: activeOrg.id,
        payload,
      });
    }

    setLoading(false);
    setAddExpenseOpen(false);
    setTitle("");
    setCategory("");
    onCreated?.();
  }

  return (
    <ResponsiveModal
      isOpen={isAddExpenseOpen && Boolean(activeOrg)}
      onClose={() => setAddExpenseOpen(false)}
      title="Add New Book"
      subtitle="Create a ledger book (e.g. January expenses, Groceries, Rent)"
      icon={<BookOpen size={18} />}
    >
      {error && (
        <div className="mb-4 bg-cash-out-light border border-cash-out-border text-cash-out text-xs px-3 py-2.5 rounded-xl">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-txt-secondary">
            Book Name *
          </label>
          <input
            type="text"
            required
            autoFocus
            placeholder="e.g. January expenses, Freelance, Savings"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="bg-subtle border border-border-default rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-txt-main placeholder:text-txt-muted focus:outline-none focus:border-primary focus:bg-surface transition-colors"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-txt-secondary">
            Category (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. Personal, Business, Household"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="bg-subtle border border-border-default rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-txt-main placeholder:text-txt-muted focus:outline-none focus:border-primary focus:bg-surface transition-colors"
          />
        </div>

        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setAddExpenseOpen(false)}
            className="flex-1 min-h-[44px] py-2.5 rounded-xl border border-border-default text-sm font-semibold text-txt-secondary hover:bg-subtle active:scale-[0.98] transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-primary hover:bg-primary-hover active:scale-[0.98] text-sm font-semibold text-white shadow-sm shadow-primary/20 transition-all disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Creating..." : "Save Book"}
          </button>
        </div>
      </form>
    </ResponsiveModal>
  );
}
