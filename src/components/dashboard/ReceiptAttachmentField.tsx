"use client";

import React, { useRef } from "react";
import { Camera, Trash2 } from "lucide-react";

interface ReceiptAttachmentFieldProps {
  previewUrl: string | null;
  isCompressing: boolean;
  statusLabel?: string;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemove: () => void;
}

/**
 * Shared receipt photo attachment control for Create and Edit log modals.
 */
export default function ReceiptAttachmentField({
  previewUrl,
  isCompressing,
  statusLabel = "Receipt attached",
  onFileSelect,
  onRemove,
}: ReceiptAttachmentFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-bold uppercase tracking-wider text-txt-secondary">
        Receipt Photo <span className="normal-case font-normal text-txt-muted">(Optional)</span>
      </label>
      {previewUrl ? (
        <div className="relative flex items-center gap-3 p-2.5 bg-subtle border border-border-default rounded-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="Receipt preview"
            className="w-12 h-12 rounded-lg object-cover border border-border-default shrink-0"
          />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-txt-main truncate">
              {statusLabel}
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
            >
              Replace photo
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              if (fileInputRef.current) fileInputRef.current.value = "";
              onRemove();
            }}
            title="Remove receipt photo"
            className="p-2 rounded-lg text-cash-out hover:bg-cash-out-light transition-colors cursor-pointer"
          >
            <Trash2 size={16} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isCompressing}
          className="flex items-center justify-center gap-2 py-2.5 px-3 bg-subtle hover:bg-canvas border border-dashed border-border-default rounded-xl text-xs font-semibold text-txt-secondary transition-colors cursor-pointer disabled:opacity-50"
        >
          <Camera size={15} />
          <span>{isCompressing ? "Compressing..." : "Attach Receipt Photo"}</span>
        </button>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={onFileSelect}
        className="hidden"
      />
    </div>
  );
}
