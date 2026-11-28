"use client";

import React, { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { localDb, LocalExpense } from "@/lib/local-db";
import { confirmDialog } from "@/store/confirm-store";
import ResponsiveModal from "@/components/ui/ResponsiveModal";
import { Archive, BookOpen, RotateCcw, Trash2 } from "lucide-react";

interface ArchivedBooksModalProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  canManage: boolean;
  onChanged?: () => void;
}

export default function ArchivedBooksModal({
  isOpen,
  onClose,
  orgId,
  canManage,
  onChanged,
}: ArchivedBooksModalProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Reactive local Dexie query for archived books
  const archivedBooks = useLiveQuery(
    async () => {
      if (!orgId) return [];
      return await localDb.expenses
        .where("orgId")
        .equals(orgId)
        .and((e) => Boolean(e.isArchived) && !e.deletedAt)
        .reverse()
        .sortBy("updatedAt");
    },
    [orgId]
  );

  // Background refresh from server (?includeArchived=true) when opened
  useEffect(() => {
    if (!isOpen || !orgId) return;
    setError("");

    fetch(`/api/v1/orgs/${orgId}/expenses?includeArchived=true`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(async (json) => {
        if (!json?.success || !Array.isArray(json.data)) return;
        for (const item of json.data) {
          await localDb.expenses.put({
            id: item.id,
            orgId: item.orgId,
            title: item.title,
            category: item.category || "General",
            totalSpent: Number(item.totalSpent) || 0,
            logCount: item.logCount || 0,
            isArchived: Boolean(item.isArchived),
            createdBy: item.createdBy || "user",
            createdByName: item.createdByName || undefined,
            updatedByName: item.updatedByName || undefined,
            createdAt: item.createdAt,
            updatedAt: item.updatedAt,
            deletedAt: item.deletedAt || null,
            syncStatus: "synced",
          });
        }
      })
      .catch(() => {
        // Keep cached Dexie list if offline
      });
  }, [isOpen, orgId]);

  async function handleRestore(book: LocalExpense) {
    setError("");
    setBusyId(book.id);
    try {
      await localDb.expenses.update(book.id, {
        isArchived: false,
        updatedAt: new Date().toISOString(),
      });

      const res = await fetch(`/api/v1/orgs/${orgId}/expenses/${book.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isArchived: false }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to restore book");
      }

      onChanged?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to restore book");
    } finally {
      setBusyId(null);
    }
  }

  async function handlePermanentDelete(book: LocalExpense) {
    const hasLogs = book.logCount > 0;
    const confirmed = await confirmDialog({
      title: "Delete Book Permanently?",
      description: hasLogs
        ? `"${book.title}" contains ${book.logCount} transactions. Deleting it permanently will remove this book and all its transactions from your business.`
        : `Are you sure you want to permanently delete "${book.title}"? This action cannot be undone.`,
      confirmText: "Delete Forever",
      cancelText: "Keep Archived",
      variant: "danger",
      icon: "trash",
    });
    if (!confirmed) return;

    setError("");
    setBusyId(book.id);
    try {
      const res = await fetch(
        `/api/v1/orgs/${orgId}/expenses/${book.id}?force=true`,
        { method: "DELETE" }
      );
      if (!res.ok && res.status !== 404) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to delete book");
      }

      // Clean both book and its logs from local Dexie cache
      await localDb.dailyLogs.where("expenseId").equals(book.id).delete();
      await localDb.expenses.delete(book.id);

      onChanged?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete book");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title="Archived Books"
      subtitle="Restore books or permanently delete them"
      icon={<Archive size={18} />}
      iconClassName="bg-amber-50 text-amber-600 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800"
      bodyClassName="px-0 py-0"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 rounded-xl bg-primary hover:bg-primary-hover active:scale-[0.98] text-sm font-semibold text-white transition-all shadow-sm cursor-pointer"
        >
          Done
        </button>
      }
    >
      {error && (
        <div className="mx-4 sm:mx-6 mt-4 bg-cash-out-light border border-cash-out-border text-cash-out text-xs px-3 py-2.5 rounded-xl">
          {error}
        </div>
      )}

      {!archivedBooks || archivedBooks.length === 0 ? (
        <div className="px-6 py-14 text-center flex flex-col items-center gap-2.5">
          <div className="w-12 h-12 rounded-2xl bg-subtle text-txt-muted flex items-center justify-center">
            <Archive size={22} />
          </div>
          <p className="text-sm font-semibold text-txt-main">No archived books</p>
          <p className="text-xs text-txt-secondary max-w-xs">
            Books you archive are safely stored here and excluded from your active balance and reports.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border-subtle border-b border-border-subtle">
          {archivedBooks.map((book) => {
            const isBusy = busyId === book.id;
            return (
              <div
                key={book.id}
                className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-xl bg-subtle text-txt-secondary flex items-center justify-center shrink-0">
                    <BookOpen size={17} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-semibold text-txt-main truncate">
                      {book.title}
                    </h4>
                    <p className="text-xs text-txt-muted truncate">
                      {book.category || "General"} • {book.logCount}{" "}
                      {book.logCount === 1 ? "entry" : "entries"}
                    </p>
                  </div>
                </div>

                {canManage && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRestore(book)}
                      className="inline-flex items-center gap-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-primary-light hover:bg-blue-100 text-primary text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      title="Restore Book"
                    >
                      <RotateCcw size={13} />
                      <span>Restore</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handlePermanentDelete(book)}
                      className="relative w-10 h-10 rounded-xl text-txt-muted hover:text-cash-out hover:bg-cash-out-light flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 before:absolute before:-inset-1 before:content-['']"
                      title="Delete Permanently"
                      aria-label={`Delete ${book.title} permanently`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </ResponsiveModal>
  );
}
