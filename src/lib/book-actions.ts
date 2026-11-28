import { localDb } from "@/lib/local-db";
import { enqueueSyncItem } from "@/lib/sync-service";
import { alertDialog, confirmDialog } from "@/store/confirm-store";

export interface BookLifecycleTarget {
  id: string;
  title: string;
  logCount: number;
  isArchived?: boolean;
}

/**
 * Shared confirmation + optimistic Dexie + server sync for archiving/restoring a book.
 */
export async function archiveBookAction(
  orgId: string,
  book: BookLifecycleTarget,
  onSuccess?: () => void
): Promise<boolean> {
  const newArchived = !book.isArchived;

  const confirmed = await confirmDialog({
    title: newArchived ? "Archive Book?" : "Restore Book?",
    description: newArchived
      ? `Archive "${book.title}"? It will be moved to Archived Books and excluded from your active balance, while keeping all transactions safe.`
      : `Restore "${book.title}" to your active books list?`,
    confirmText: newArchived ? "Archive Book" : "Restore Book",
    cancelText: "Cancel",
    variant: newArchived ? "warning" : "info",
    icon: "archive",
  });
  if (!confirmed) return false;

  const now = new Date().toISOString();
  await localDb.expenses.update(book.id, {
    isArchived: newArchived,
    updatedAt: now,
  });

  if (navigator.onLine) {
    try {
      const res = await fetch(`/api/v1/orgs/${orgId}/expenses/${book.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isArchived: newArchived }),
      });
      if (!res.ok) {
        await enqueueSyncItem({
          entityType: "expense",
          entityId: book.id,
          operation: "UPDATE",
          orgId,
          payload: { isArchived: newArchived },
        });
      }
    } catch {
      await enqueueSyncItem({
        entityType: "expense",
        entityId: book.id,
        operation: "UPDATE",
        orgId,
        payload: { isArchived: newArchived },
      });
    }
  } else {
    await enqueueSyncItem({
      entityType: "expense",
      entityId: book.id,
      operation: "UPDATE",
      orgId,
      payload: { isArchived: newArchived },
    });
  }

  onSuccess?.();
  return true;
}

/**
 * Shared confirmation + optimistic Dexie + server sync for deleting an empty book.
 * Books with existing logs must be archived first to protect history.
 */
export async function deleteBookAction(
  orgId: string,
  book: BookLifecycleTarget,
  onSuccess?: () => void
): Promise<boolean> {
  if (book.logCount > 0) {
    await alertDialog(
      "Cannot Delete Active Book",
      `"${book.title}" has ${book.logCount} transactions. Archive it first to move it out of your active books (you can permanently delete it from Archived Books if needed).`,
      "warning"
    );
    return false;
  }

  const confirmed = await confirmDialog({
    title: "Delete Book?",
    description: `Are you sure you want to permanently delete "${book.title}"? This action cannot be undone.`,
    confirmText: "Delete Book",
    cancelText: "Keep Book",
    variant: "danger",
    icon: "trash",
  });
  if (!confirmed) return false;

  await localDb.expenses.delete(book.id);

  if (navigator.onLine) {
    try {
      const res = await fetch(`/api/v1/orgs/${orgId}/expenses/${book.id}`, {
        method: "DELETE",
      });
      if (!res.ok && res.status !== 404) {
        await enqueueSyncItem({
          entityType: "expense",
          entityId: book.id,
          operation: "DELETE",
          orgId,
          payload: {},
        });
      }
    } catch {
      await enqueueSyncItem({
        entityType: "expense",
        entityId: book.id,
        operation: "DELETE",
        orgId,
        payload: {},
      });
    }
  } else {
    await enqueueSyncItem({
      entityType: "expense",
      entityId: book.id,
      operation: "DELETE",
      orgId,
      payload: {},
    });
  }

  onSuccess?.();
  return true;
}
