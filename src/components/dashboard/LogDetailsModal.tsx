"use client";

import React from "react";
import { LocalDailyLog } from "@/lib/local-db";
import { formatCleanAmount, formatCurrency, formatDateTime } from "@/lib/utils";
import { getCategoryIcon } from "@/lib/categories";
import ResponsiveModal from "@/components/ui/ResponsiveModal";
import {
  Calendar,
  Clock,
  CloudOff,
  Edit2,
  FileText,
  Image as ImageIcon,
  Tag,
  Trash2,
  TrendingDown,
  TrendingUp,
  User,
} from "lucide-react";

interface LogDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  log: LocalDailyLog | null;
  currency?: string;
  onEdit?: () => void;
  onDelete?: () => void;
  canEdit?: boolean;
}

export default function LogDetailsModal({
  isOpen,
  onClose,
  log,
  currency = "BDT",
  onEdit,
  onDelete,
  canEdit = true,
}: LogDetailsModalProps) {
  if (!isOpen || !log) return null;

  const isIncome =
    log.type === "in" ||
    (log.type !== "out" &&
      (log.note.startsWith("[IN]") ||
        log.note.toLowerCase().includes("income") ||
        log.note.toLowerCase().includes("cash in")));

  const cleanAmount = formatCleanAmount(log.amountPaisa / 100);
  const displayNote =
    log.note.replace(/^\[IN\]\s*/, "").trim() || log.category || "Transaction";
  const CategoryIcon = getCategoryIcon(log.category);
  const hasReceipt = log.attachments && log.attachments.length > 0;
  const isEdited =
    Boolean(log.updatedBy) &&
    Boolean(
      log.createdAt &&
        log.updatedAt &&
        Math.abs(new Date(log.updatedAt).getTime() - new Date(log.createdAt).getTime()) > 2000
    );
  const isOfflinePending =
    log.syncStatus === "pending" || log.syncStatus === "syncing";
  const isSyncFailed = log.syncStatus === "failed";

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title="Transaction Details"
      icon={<FileText size={16} />}
      bodyClassName="px-0 py-4"
      footer={
        canEdit && (onDelete || onEdit) ? (
          <div className="flex items-center justify-end gap-2">
            {onDelete && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDelete();
                }}
                className="flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-cash-out hover:bg-cash-out-light border border-transparent hover:border-cash-out-border transition-all cursor-pointer"
              >
                <Trash2 size={14} />
                <span>Delete</span>
              </button>
            )}

            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit();
                }}
                className="flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold bg-primary hover:bg-primary-hover active:scale-95 text-white transition-all shadow-xs cursor-pointer"
              >
                <Edit2 size={14} />
                <span>Edit Log</span>
              </button>
            )}
          </div>
        ) : undefined
      }
    >
      {/* Amount Hero Card */}
      <div
        className={`mx-4 sm:mx-6 p-4 rounded-2xl border flex items-center justify-between ${
          isIncome
            ? "bg-cash-in-light border-cash-in-border"
            : "bg-cash-out-light border-cash-out-border"
        }`}
      >
        <div className="flex flex-col">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-txt-secondary">
            {isIncome ? "Income (Cash In)" : "Expense (Cash Out)"}
          </span>
          <span
            className={`text-2xl font-black tracking-tight ${
              isIncome ? "text-cash-in" : "text-cash-out"
            }`}
          >
            {isIncome ? `+${cleanAmount}` : `-${cleanAmount}`}{" "}
            <span className="text-sm font-semibold opacity-80">{currency}</span>
          </span>
        </div>
        <div
          className={`p-2.5 rounded-2xl ${
            isIncome
              ? "bg-cash-in text-white shadow-sm shadow-cash-in/30"
              : "bg-cash-out text-white shadow-sm shadow-cash-out/30"
          }`}
        >
          {isIncome ? (
            <TrendingUp size={22} className="stroke-[2.5]" />
          ) : (
            <TrendingDown size={22} className="stroke-[2.5]" />
          )}
        </div>
      </div>

      {/* Transaction Details (Flat Divided Rows) */}
      <div className="pt-5">
        <div className="px-4 sm:px-6 pb-1.5 text-[11px] font-bold text-txt-muted uppercase tracking-wider">
          Entry Details
        </div>
        <div className="divide-y divide-border-subtle border-y border-border-subtle text-xs">
          <div className="px-4 sm:px-6 py-3 flex flex-col gap-1">
            <span className="text-[11px] font-medium text-txt-muted">
              Note & Description
            </span>
            <p className="text-sm font-semibold text-txt-main break-words">
              {displayNote}
            </p>
          </div>

          <div className="flex items-center justify-between px-4 sm:px-6 py-3">
            <span className="text-txt-secondary flex items-center gap-2">
              <Tag size={14} className="text-txt-muted" />
              <span>Category</span>
            </span>
            <div className="flex items-center gap-1.5 font-semibold text-txt-main">
              <CategoryIcon size={14} className="text-primary" />
              <span>{log.category || "General"}</span>
            </div>
          </div>

          <div className="flex items-center justify-between px-4 sm:px-6 py-3">
            <span className="text-txt-secondary flex items-center gap-2">
              <Calendar size={14} className="text-txt-muted" />
              <span>Ledger Date</span>
            </span>
            <span className="font-semibold text-txt-main">{log.logDate}</span>
          </div>

          {(isOfflinePending || isSyncFailed) && (
            <div className="flex items-center justify-between px-4 sm:px-6 py-3">
              <span className="text-txt-secondary flex items-center gap-2">
                <CloudOff size={14} className={isSyncFailed ? "text-cash-out" : "text-amber-600"} />
                <span>Sync Status</span>
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                  isSyncFailed
                    ? "bg-cash-out-light text-cash-out border-cash-out-border"
                    : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
                }`}
              >
                <CloudOff size={11} />
                <span>{isSyncFailed ? "Sync Failed" : "Saved Offline (Pending Sync)"}</span>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Audit Trail Section */}
      <div className="pt-5 pb-2">
        <div className="px-4 sm:px-6 pb-1.5 text-[11px] font-bold text-txt-muted uppercase tracking-wider flex items-center gap-1.5">
          <Clock size={12} className="text-primary" />
          <span>Audit Trail & Attribution</span>
        </div>
        <div className="divide-y divide-border-subtle border-y border-border-subtle text-xs">
          <div className="flex items-center justify-between px-4 sm:px-6 py-3">
            <span className="text-txt-muted flex items-center gap-2">
              <User size={13} />
              <span>Created By</span>
            </span>
            <span className="font-semibold text-txt-main">
              {log.loggedByName || "Team Member"}
            </span>
          </div>

          <div className="flex items-center justify-between px-4 sm:px-6 py-3">
            <span className="text-txt-muted">Created At</span>
            <span className="font-medium text-txt-secondary">
              {formatDateTime(log.createdAt)}
            </span>
          </div>

          {isEdited && (
            <>
              <div className="flex items-center justify-between px-4 sm:px-6 py-3">
                <span className="text-amber-700 dark:text-amber-400 font-medium">
                  Last Edited By
                </span>
                <span className="font-semibold text-txt-main">
                  {log.updatedByName || log.loggedByName || "Team Member"}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 sm:px-6 py-3">
                <span className="text-txt-muted">Last Modified</span>
                <span className="font-medium text-txt-secondary">
                  {formatDateTime(log.updatedAt)}
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Receipt Attachment preview */}
      {hasReceipt && (
        <div className="px-4 sm:px-6 pt-4 pb-2 flex flex-col gap-2">
          <span className="text-[11px] font-bold text-txt-muted uppercase tracking-wider flex items-center gap-1.5">
            <ImageIcon size={13} className="text-primary" />
            <span>Receipt Attachment</span>
          </span>
          <div className="relative rounded-2xl border border-border-default overflow-hidden bg-slate-950 flex items-center justify-center p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={log.attachments![0].url}
              alt="Receipt"
              className="max-h-56 w-auto object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </ResponsiveModal>
  );
}
