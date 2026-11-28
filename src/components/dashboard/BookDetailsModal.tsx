"use client";

import React from "react";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import ResponsiveModal from "@/components/ui/ResponsiveModal";
import {
  BookOpen,
  Calendar,
  Clock,
  Edit2,
  Layers,
  Tag,
  User,
} from "lucide-react";

interface BookDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  expense: {
    id: string;
    title: string;
    category?: string;
    totalSpent: number | string;
    logCount: number;
    isArchived: boolean;
    createdAt?: string;
    updatedAt?: string;
    createdByName?: string;
    updatedByName?: string;
  } | null;
  currency?: string;
  totalInPaisa?: number;
  totalOutPaisa?: number;
  netBalancePaisa?: number;
  onEdit?: () => void;
  canEdit?: boolean;
}

export default function BookDetailsModal({
  isOpen,
  onClose,
  expense,
  currency = "BDT",
  totalInPaisa = 0,
  totalOutPaisa = 0,
  netBalancePaisa = 0,
  onEdit,
  canEdit = true,
}: BookDetailsModalProps) {
  if (!isOpen || !expense) return null;

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title="Book Ledger Information"
      icon={<BookOpen size={16} />}
      bodyClassName="px-0 py-4"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-txt-secondary hover:text-txt-main hover:bg-subtle transition-colors cursor-pointer"
          >
            Close
          </button>

          {canEdit && onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit();
              }}
              className="flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold bg-primary hover:bg-primary-hover active:scale-95 text-white transition-all shadow-xs cursor-pointer"
            >
              <Edit2 size={14} />
              <span>Edit Details</span>
            </button>
          )}
        </div>
      }
    >
      {/* Book Header Card */}
      <div className="mx-4 sm:mx-6 p-4 rounded-2xl bg-gradient-to-br from-blue-600 via-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/15">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px] font-semibold text-white/80 uppercase tracking-wider">
            Current Net Balance
          </span>
          <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-bold text-white">
            {expense.isArchived ? "Archived" : "Active Ledger"}
          </span>
        </div>
        <div className="text-2xl sm:text-3xl font-black tracking-tight my-1">
          {netBalancePaisa < 0 ? "-" : ""}
          {formatCurrency(Math.abs(netBalancePaisa) / 100, currency)}
        </div>
        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-white/20 text-xs text-white/90 font-medium">
          <span>Income: {formatCurrency(totalInPaisa / 100, currency)}</span>
          <span className="text-white/40">|</span>
          <span>Expense: {formatCurrency(totalOutPaisa / 100, currency)}</span>
        </div>
      </div>

      {/* Book Details (Flat Divided Rows) */}
      <div className="pt-5">
        <div className="px-4 sm:px-6 pb-1.5 text-[11px] font-bold text-txt-muted uppercase tracking-wider">
          Ledger Details
        </div>
        <div className="divide-y divide-border-subtle border-y border-border-subtle text-xs">
          <div className="flex items-center justify-between px-4 sm:px-6 py-3">
            <span className="text-txt-secondary flex items-center gap-2">
              <BookOpen size={14} className="text-txt-muted" />
              <span>Book Title</span>
            </span>
            <span className="font-bold text-txt-main">{expense.title}</span>
          </div>

          <div className="flex items-center justify-between px-4 sm:px-6 py-3">
            <span className="text-txt-secondary flex items-center gap-2">
              <Tag size={14} className="text-txt-muted" />
              <span>Category</span>
            </span>
            <span className="font-semibold text-txt-main">
              {expense.category || "General"}
            </span>
          </div>

          <div className="flex items-center justify-between px-4 sm:px-6 py-3">
            <span className="text-txt-secondary flex items-center gap-2">
              <Layers size={14} className="text-txt-muted" />
              <span>Total Recorded Logs</span>
            </span>
            <span className="font-bold text-txt-main">
              {expense.logCount} entries
            </span>
          </div>
        </div>
      </div>

      {/* Audit Trail & Ownership Details */}
      <div className="pt-5 pb-2">
        <div className="px-4 sm:px-6 pb-1.5 text-[11px] font-bold text-txt-muted uppercase tracking-wider flex items-center gap-1.5">
          <Clock size={12} className="text-primary" />
          <span>Creation & Modification Audit</span>
        </div>
        <div className="divide-y divide-border-subtle border-y border-border-subtle text-xs">
          <div className="flex items-center justify-between px-4 sm:px-6 py-3">
            <span className="text-txt-muted flex items-center gap-2">
              <User size={13} />
              <span>Created By</span>
            </span>
            <span className="font-semibold text-txt-main">
              {expense.createdByName || "Team Admin"}
            </span>
          </div>

          <div className="flex items-center justify-between px-4 sm:px-6 py-3">
            <span className="text-txt-muted flex items-center gap-2">
              <Calendar size={13} />
              <span>Opened On</span>
            </span>
            <span className="font-medium text-txt-secondary">
              {formatDateTime(expense.createdAt)}
            </span>
          </div>

          <div className="flex items-center justify-between px-4 sm:px-6 py-3">
            <span className="text-txt-muted">Last Activity By</span>
            <span className="font-semibold text-txt-main">
              {expense.updatedByName || expense.createdByName || "Team Admin"}
            </span>
          </div>

          <div className="flex items-center justify-between px-4 sm:px-6 py-3">
            <span className="text-txt-muted">Last Activity On</span>
            <span className="font-medium text-txt-secondary">
              {formatDateTime(expense.updatedAt)}
            </span>
          </div>
        </div>
      </div>
    </ResponsiveModal>
  );
}
