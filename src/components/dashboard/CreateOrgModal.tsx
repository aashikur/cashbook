"use client";

import React, { useState } from "react";
import { useAppStore } from "@/store/app-store";
import ResponsiveModal from "@/components/ui/ResponsiveModal";
import { Building2 } from "lucide-react";

export default function CreateOrgModal() {
  const { isOrgSwitcherOpen, setOrgSwitcherOpen, setActiveOrg, addOrg } = useAppStore();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("BDT");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!isOrgSwitcherOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/v1/orgs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          currency: currency.toUpperCase(),
        }),
      });

      const data = await res.json();
      if (res.status === 401) {
        setError("Your session has expired. Please sign in again.");
        window.location.href = "/sign-in";
        return;
      }
      if (!res.ok) {
        setError(data.error || "Failed to create organization");
        return;
      }

      const newOrg = {
        id: data.data.id,
        name: data.data.name,
        currency: data.data.currency,
        role: "admin" as const,
      };

      addOrg(newOrg);
      setActiveOrg(newOrg);

      setOrgSwitcherOpen(false);
      setName("");
      setDescription("");
    } catch {
      setError("Network error while creating organization");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ResponsiveModal
      isOpen={isOrgSwitcherOpen}
      onClose={() => setOrgSwitcherOpen(false)}
      title="Create Business"
      subtitle="Personal or company ledger business"
      icon={<Building2 size={18} />}
    >
      {error && (
        <div className="mb-4 bg-cash-out-light border border-cash-out-border text-cash-out text-xs px-3 py-2.5 rounded-xl">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-txt-secondary">
            Business Name *
          </label>
          <input
            type="text"
            required
            autoFocus
            placeholder="e.g. My Finances, Alpha Ltd"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="bg-subtle border border-border-default rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-txt-main placeholder:text-txt-muted focus:outline-none focus:border-primary focus:bg-surface transition-colors"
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

        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setOrgSwitcherOpen(false)}
            className="flex-1 min-h-[44px] py-2.5 rounded-xl border border-border-default text-sm font-semibold text-txt-secondary hover:bg-subtle active:scale-[0.98] transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-primary hover:bg-primary-hover active:scale-[0.98] text-sm font-semibold text-white shadow-sm shadow-primary/20 transition-all disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Creating..." : "Save Business"}
          </button>
        </div>
      </form>
    </ResponsiveModal>
  );
}
