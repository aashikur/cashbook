"use client";

import React, { useState, useEffect } from "react";
import { localDb } from "@/lib/local-db";
import { enqueueSyncItem } from "@/lib/sync-service";
import ResponsiveModal from "@/components/ui/ResponsiveModal";
import { BookOpen } from "lucide-react";

interface EditExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdated?: (updated: { title: string; category?: string }) => void;
  orgId: string;
  expense: {
    id: string;
    title: string;
    category?: string;
    logCount: number;
    isArchived: boolean;
  } | null;
}

export default function EditExpenseModal({
  isOpen,
  onClose,
  onUpdated,
  orgId,
  expense,
}: EditExpenseModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("General");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (expense) {
      setTitle(expense.title);
      setCategory(expense.category || "General");
      setError("");
    }
  }, [expense]);

  if (!isOpen || !expense) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!expense) return;
    if (!title.trim()) {
      setError("Please enter a book title");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const payload = {
        title: title.trim(),
        category: category.trim() || "General",
      };

      // 1. Optimistic Dexie update
      await localDb.expenses.update(expense.id, {
        ...payload,
        updatedAt: new Date().toISOString(),
      });

      // 2. Server PATCH with offline queue fallback
      if (navigator.onLine) {
        try {
          const res = await fetch(`/api/v1/orgs/${orgId}/expenses/${expense.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

          if (!res.ok) {
            await enqueueSyncItem({
              entityType: "expense",
              entityId: expense.id,
              operation: "UPDATE",
              orgId,
              payload,
            });
          }
        } catch {
          await enqueueSyncItem({
            entityType: "expense",
            entityId: expense.id,
            operation: "UPDATE",
            orgId,
            payload,
          });
        }
      } else {
        await enqueueSyncItem({
          entityType: "expense",
          entityId: expense.id,
          operation: "UPDATE",
          orgId,
          payload,
        });
      }

      setLoading(false);
      onUpdated?.(payload);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update book");
      setLoading(false);
    }
  }

  return (
    <ResponsiveModal
      isOpen={isOpen && Boolean(expense)}
      onClose={onClose}
      title="Edit Book"
      icon={<BookOpen size={16} />}
      footer={
        <button
          type="submit"
          form="edit-expense-form"
          disabled={loading}
          className="w-full min-h-[46px] py-3 rounded-xl font-bold text-sm text-white bg-primary hover:bg-primary-hover shadow-sm shadow-primary/20 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
        >
          {loading ? "Saving Changes..." : "Save Book Details"}
        </button>
      }
    >
      {error && (
        <div className="mb-4 bg-cash-out-light border border-cash-out-border text-cash-out text-xs px-3 py-2.5 rounded-xl">
          {error}
        </div>
      )}

      <form id="edit-expense-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-txt-secondary">
            Book / Ledger Name
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Daily Personal, Office Expenses"
            className="bg-subtle border border-border-default rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-txt-main focus:outline-none focus:bg-surface focus:border-primary transition-colors"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-txt-secondary">
            Category
          </label>
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g. Operations, Personal, Project"
            className="bg-subtle border border-border-default rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-txt-main focus:outline-none focus:bg-surface focus:border-primary transition-colors"
          />
        </div>
      </form>
    </ResponsiveModal>
  );
}
