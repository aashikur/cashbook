"use client";

import React, { useState, useEffect } from "react";
import { useAppStore } from "@/store/app-store";
import { localDb } from "@/lib/local-db";
import { useRouter } from "next/navigation";
import { Building2, Trash2 } from "lucide-react";
import { confirmDialog } from "@/store/confirm-store";
import ResponsiveModal from "@/components/ui/ResponsiveModal";

export default function EditOrgModal() {
  const router = useRouter();
  const {
    isEditOrgOpen,
    setEditOrgOpen,
    editingOrg,
    activeOrg,
    updateOrgInStore,
    removeOrgFromStore,
  } = useAppStore();

  const orgToEdit = editingOrg || activeOrg;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (orgToEdit) {
      setName(orgToEdit.name);
      setCurrency(orgToEdit.currency || "USD");
      setError("");
      // Fetch fresh details including description
      fetch(`/api/v1/orgs/${orgToEdit.id}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (res?.data) {
            setDescription(res.data.description || "");
            if (res.data.currency) setCurrency(res.data.currency);
          }
        })
        .catch(() => {});
    }
  }, [orgToEdit]);

  if (!isEditOrgOpen || !orgToEdit) return null;

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!orgToEdit || !name.trim()) return;

    setLoading(true);
    setError("");

    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        currency: currency.toUpperCase(),
      };

      const res = await fetch(`/api/v1/orgs/${orgToEdit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update business");
        return;
      }

      updateOrgInStore({
        id: orgToEdit.id,
        name: data.data.name,
        currency: data.data.currency,
      });

      setEditOrgOpen(false);
    } catch {
      setError("Network error while updating business");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    if (!orgToEdit) return;

    const confirmed = await confirmDialog({
      title: "Delete Business?",
      description: `Are you sure you want to permanently delete "${orgToEdit.name}"?\n\nThis will remove all associated ledger books, transaction logs, and attachments for this business.`,
      confirmText: "Delete Business",
      cancelText: "Keep Business",
      variant: "danger",
      icon: "trash",
      confirmInputMatch: orgToEdit.name,
      confirmInputPlaceholder: `Type "${orgToEdit.name}"`,
    });
    if (!confirmed) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/v1/orgs/${orgToEdit.id}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to delete business");
        return;
      }

      // 1. Purge Dexie cache for this org
      await localDb.expenses.where("orgId").equals(orgToEdit.id).delete();
      await localDb.dailyLogs.where("orgId").equals(orgToEdit.id).delete();

      // 2. Remove from global store and pick next active org
      removeOrgFromStore(orgToEdit.id);

      setEditOrgOpen(false);
      router.push("/dashboard");
    } catch {
      setError("Network error while deleting business");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ResponsiveModal
      isOpen={isEditOrgOpen && Boolean(orgToEdit)}
      onClose={() => setEditOrgOpen(false)}
      title="Business Settings"
      subtitle="Edit name, default currency or delete business"
      icon={<Building2 size={18} />}
    >
      {error && (
        <div className="mb-4 bg-cash-out-light border border-cash-out-border text-cash-out text-xs px-3 py-2.5 rounded-xl">
          {error}
        </div>
      )}

      <form onSubmit={handleUpdate} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-txt-secondary">
            Business Name *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. My Finances, Alpha Ltd"
            className="bg-subtle border border-border-default rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-txt-main focus:outline-none focus:border-primary focus:bg-surface transition-colors"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-txt-secondary">
            Default Currency
          </label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="bg-subtle border border-border-default rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-txt-main font-medium focus:outline-none focus:border-primary cursor-pointer"
          >
            <option value="USD">USD ($) - US Dollar</option>
            <option value="BDT">BDT (৳) - Bangladeshi Taka</option>
            <option value="EUR">EUR (€) - Euro</option>
            <option value="GBP">GBP (£) - British Pound</option>
            <option value="INR">INR (₹) - Indian Rupee</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-txt-secondary">
            Description (Optional)
          </label>
          <textarea
            rows={2}
            placeholder="Brief description of this business"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="bg-subtle border border-border-default rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-txt-main placeholder:text-txt-muted focus:outline-none focus:border-primary focus:bg-surface transition-colors resize-none"
          />
        </div>

        <div className="flex flex-col gap-2 pt-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-primary hover:bg-primary-hover active:scale-[0.98] text-sm font-semibold text-white shadow-sm shadow-primary/20 transition-all disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Saving Changes..." : "Save Business Changes"}
          </button>

          {orgToEdit.role === "admin" && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={loading}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold text-cash-out hover:bg-cash-out-light border border-transparent hover:border-cash-out-border transition-colors cursor-pointer"
            >
              <Trash2 size={14} />
              <span>Delete Business Permanently</span>
            </button>
          )}
        </div>
      </form>
    </ResponsiveModal>
  );
}
