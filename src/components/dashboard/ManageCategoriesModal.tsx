"use client";

import React, { useState } from "react";
import { localDb } from "@/lib/local-db";
import { enqueueSyncItem } from "@/lib/sync-service";
import { DEFAULT_CATEGORIES, getCategoryIcon } from "@/lib/categories";
import {
  Check,
  Edit2,
  Plus,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import { confirmDialog } from "@/store/confirm-store";
import ResponsiveModal from "@/components/ui/ResponsiveModal";

export interface CustomCategoryItem {
  id: string;
  name: string;
  icon?: string;
}

interface ManageCategoriesModalProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  customCategories: CustomCategoryItem[];
  onCategoriesChanged?: () => void;
}

export default function ManageCategoriesModal({
  isOpen,
  onClose,
  orgId,
  customCategories,
  onCategoriesChanged,
}: ManageCategoriesModalProps) {
  const [newCatName, setNewCatName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;

    if (
      DEFAULT_CATEGORIES.some(
        (c) => c.label.toLowerCase() === trimmed.toLowerCase()
      ) ||
      customCategories.some(
        (c) => c.name.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setError("Category already exists");
      return;
    }

    setLoading(true);
    setError("");
    const newId = crypto.randomUUID();
    const now = new Date().toISOString();

    try {
      // 1. Optimistic Dexie write
      await localDb.categories.put({
        id: newId,
        orgId,
        name: trimmed,
        icon: "Tag",
        createdAt: now,
        updatedAt: now,
      });

      // 2. Server write (or enqueue offline sync)
      if (navigator.onLine) {
        try {
          const res = await fetch(`/api/v1/orgs/${orgId}/categories`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: newId, name: trimmed }),
          });
          if (!res.ok && res.status !== 409) {
            await enqueueSyncItem({
              entityType: "category",
              entityId: newId,
              operation: "CREATE",
              orgId,
              payload: { name: trimmed, icon: "Tag" },
            });
          }
        } catch {
          await enqueueSyncItem({
            entityType: "category",
            entityId: newId,
            operation: "CREATE",
            orgId,
            payload: { name: trimmed, icon: "Tag" },
          });
        }
      } else {
        await enqueueSyncItem({
          entityType: "category",
          entityId: newId,
          operation: "CREATE",
          orgId,
          payload: { name: trimmed, icon: "Tag" },
        });
      }

      setNewCatName("");
      onCategoriesChanged?.();
    } catch {
      setError("Failed to create category");
    } finally {
      setLoading(false);
    }
  }

  async function handleRename(cat: CustomCategoryItem) {
    const trimmed = editingName.trim();
    if (!trimmed || trimmed === cat.name) {
      setEditingId(null);
      return;
    }

    setLoading(true);
    setError("");
    const now = new Date().toISOString();

    try {
      // 1. Optimistic Dexie update
      await localDb.categories.update(cat.id, {
        name: trimmed,
        updatedAt: now,
      });

      // Update existing local logs
      const matchingLogs = await localDb.dailyLogs
        .where("orgId")
        .equals(orgId)
        .and((l) => l.category === cat.name)
        .toArray();

      for (const log of matchingLogs) {
        await localDb.dailyLogs.update(log.id, {
          category: trimmed,
          updatedAt: now,
        });
      }

      // 2. Server update (or enqueue offline sync)
      if (navigator.onLine) {
        try {
          const res = await fetch(`/api/v1/orgs/${orgId}/categories/${cat.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: trimmed }),
          });
          if (!res.ok) {
            await enqueueSyncItem({
              entityType: "category",
              entityId: cat.id,
              operation: "UPDATE",
              orgId,
              payload: { name: trimmed },
            });
          }
        } catch {
          await enqueueSyncItem({
            entityType: "category",
            entityId: cat.id,
            operation: "UPDATE",
            orgId,
            payload: { name: trimmed },
          });
        }
      } else {
        await enqueueSyncItem({
          entityType: "category",
          entityId: cat.id,
          operation: "UPDATE",
          orgId,
          payload: { name: trimmed },
        });
      }

      setEditingId(null);
      onCategoriesChanged?.();
    } catch {
      setError("Failed to rename category");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(cat: CustomCategoryItem) {
    const confirmed = await confirmDialog({
      title: "Delete Category?",
      description: `Delete category "${cat.name}"?\n\nAny past transactions under this category will safely be reassigned to "General".`,
      confirmText: "Delete Category",
      cancelText: "Keep",
      variant: "danger",
      icon: "trash",
    });
    if (!confirmed) return;

    setLoading(true);
    setError("");
    const now = new Date().toISOString();

    try {
      // 1. Optimistic local update
      await localDb.categories.delete(cat.id);

      const matchingLogs = await localDb.dailyLogs
        .where("orgId")
        .equals(orgId)
        .and((l) => l.category === cat.name)
        .toArray();

      for (const log of matchingLogs) {
        await localDb.dailyLogs.update(log.id, {
          category: "General",
          updatedAt: now,
        });
      }

      // 2. Server delete (or enqueue offline sync)
      if (navigator.onLine) {
        try {
          const res = await fetch(`/api/v1/orgs/${orgId}/categories/${cat.id}`, {
            method: "DELETE",
          });
          if (!res.ok && res.status !== 404) {
            await enqueueSyncItem({
              entityType: "category",
              entityId: cat.id,
              operation: "DELETE",
              orgId,
              payload: {},
            });
          }
        } catch {
          await enqueueSyncItem({
            entityType: "category",
            entityId: cat.id,
            operation: "DELETE",
            orgId,
            payload: {},
          });
        }
      } else {
        await enqueueSyncItem({
          entityType: "category",
          entityId: cat.id,
          operation: "DELETE",
          orgId,
          payload: {},
        });
      }

      onCategoriesChanged?.();
    } catch {
      setError("Failed to delete category");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title="Manage Categories"
      subtitle="Add custom tags or edit existing categories"
      icon={<Tags size={18} />}
      iconClassName="bg-amber-50 text-amber-600 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800"
      bodyClassName="px-0 py-4"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 rounded-xl bg-primary hover:bg-primary-hover active:scale-[0.98] text-sm font-semibold text-white shadow-sm shadow-primary/20 transition-all cursor-pointer"
        >
          Done
        </button>
      }
    >
      <div className="px-4 sm:px-6 pb-4">
        {error && (
          <div className="mb-3 bg-cash-out-light border border-cash-out-border text-cash-out text-xs px-3 py-2.5 rounded-xl">
            {error}
          </div>
        )}

        {/* Add new category form */}
        <form onSubmit={handleCreate} className="flex gap-2">
          <input
            type="text"
            required
            placeholder="New category name..."
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            className="flex-1 bg-subtle border border-border-default rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-txt-main placeholder:text-txt-muted focus:outline-none focus:border-primary focus:bg-surface transition-colors"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-primary hover:bg-primary-hover active:scale-95 text-sm font-semibold text-white shadow-xs transition-all disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Plus size={16} />
            <span>Add</span>
          </button>
        </form>
      </div>

      {/* Core System Defaults */}
      <div className="pt-2">
        <div className="px-4 sm:px-6 pb-2 text-[11px] font-bold text-txt-muted uppercase tracking-wider">
          Core System Defaults (5)
        </div>
        <div className="divide-y divide-border-subtle border-y border-border-subtle">
          {DEFAULT_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <div
                key={cat.id}
                className="flex items-center justify-between px-4 sm:px-6 py-3 text-sm"
              >
                <div className="flex items-center gap-3">
                  <Icon size={16} className="text-txt-muted shrink-0" />
                  <span className="font-medium text-txt-main">{cat.label}</span>
                </div>
                <span className="text-[11px] text-txt-muted font-medium">
                  Default
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Custom Categories */}
      <div className="pt-5">
        <div className="px-4 sm:px-6 pb-2 text-[11px] font-bold text-txt-muted uppercase tracking-wider">
          Custom Business Categories ({customCategories.length})
        </div>

        {customCategories.length === 0 ? (
          <div className="px-4 sm:px-6 py-6 text-center text-xs text-txt-muted border-y border-border-subtle">
            No custom categories yet. Type above to add one.
          </div>
        ) : (
          <div className="divide-y divide-border-subtle border-y border-border-subtle">
            {customCategories.map((cat) => {
              const Icon = getCategoryIcon(cat.name);
              const isEditing = editingId === cat.id;

              return (
                <div
                  key={cat.id}
                  className="flex items-center justify-between px-4 sm:px-6 py-2.5 text-sm"
                >
                  {isEditing ? (
                    <div className="flex items-center gap-2 flex-1">
                      <input
                        type="text"
                        autoFocus
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleRename(cat);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        className="flex-1 bg-subtle border border-primary rounded-lg px-2.5 py-1.5 text-base sm:text-sm text-txt-main focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRename(cat)}
                        className="relative p-2 rounded-lg text-cash-in hover:bg-cash-in-light cursor-pointer before:absolute before:-inset-1 before:content-['']"
                        title="Save"
                      >
                        <Check size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="relative p-2 rounded-lg text-txt-muted hover:bg-subtle cursor-pointer before:absolute before:-inset-1 before:content-['']"
                        title="Cancel"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-3 min-w-0 pr-2">
                        <Icon size={16} className="text-primary shrink-0" />
                        <span className="font-medium text-txt-main truncate">
                          {cat.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(cat.id);
                            setEditingName(cat.name);
                          }}
                          className="relative p-2 rounded-lg text-txt-muted hover:text-primary hover:bg-primary-light transition-colors cursor-pointer before:absolute before:-inset-1 before:content-['']"
                          title="Rename Category"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(cat)}
                          className="relative p-2 rounded-lg text-txt-muted hover:text-cash-out hover:bg-cash-out-light transition-colors cursor-pointer before:absolute before:-inset-1 before:content-['']"
                          title="Delete Category"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ResponsiveModal>
  );
}
