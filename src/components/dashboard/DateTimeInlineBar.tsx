"use client";

import React, { useRef } from "react";
import { Calendar, ChevronDown, Clock } from "lucide-react";

interface DateTimeInlineBarProps {
  logDate: string;
  onDateChange: (value: string) => void;
  logTime: string;
  onTimeChange: (value: string) => void;
}

function formatDateLabel(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return y && m && d ? `${d}/${m}/${y}` : ymd;
}

function formatTimeLabel(hm: string): string {
  const [hh, mm] = hm.split(":").map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return hm;
  const period = hh >= 12 ? "pm" : "am";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${String(h12).padStart(2, "0")}:${String(mm).padStart(2, "0")} ${period}`;
}

function openNativePicker(input: HTMLInputElement | null) {
  if (!input) return;
  try {
    if (typeof input.showPicker === "function") {
      input.showPicker();
      return;
    }
  } catch {
    // Fallback for browsers that restrict showPicker()
  }
  input.focus();
  input.click();
}

/**
 * Compact inline Date (left) & Time (right) selector bar.
 * Triggers native date/time pickers reliably across mobile and desktop browsers.
 */
export default function DateTimeInlineBar({
  logDate,
  onDateChange,
  logTime,
  onTimeChange,
}: DateTimeInlineBarProps) {
  const dateRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex items-center justify-between gap-2">
      {/* Left: Editable Date */}
      <button
        type="button"
        onClick={() => openNativePicker(dateRef.current)}
        className="relative inline-flex items-center gap-1.5 py-2 px-2.5 -ml-2.5 rounded-xl hover:bg-subtle active:scale-95 text-xs font-semibold text-txt-main transition-all cursor-pointer touch-manipulation"
      >
        <Calendar size={14} className="text-txt-secondary shrink-0" />
        <span>{formatDateLabel(logDate)}</span>
        <ChevronDown size={13} className="text-txt-muted shrink-0" />
        <input
          ref={dateRef}
          type="date"
          required
          aria-label="Entry Date"
          value={logDate}
          onChange={(e) => onDateChange(e.target.value)}
          onClick={(e) => {
            e.stopPropagation();
            openNativePicker(dateRef.current);
          }}
          className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
        />
      </button>

      {/* Right: Editable Time */}
      <button
        type="button"
        onClick={() => openNativePicker(timeRef.current)}
        className="relative inline-flex items-center gap-1.5 py-2 px-2.5 -mr-2.5 rounded-xl hover:bg-subtle active:scale-95 text-xs font-semibold text-txt-main transition-all cursor-pointer touch-manipulation"
      >
        <Clock size={14} className="text-txt-secondary shrink-0" />
        <span>{formatTimeLabel(logTime)}</span>
        <ChevronDown size={13} className="text-txt-muted shrink-0" />
        <input
          ref={timeRef}
          type="time"
          required
          aria-label="Entry Time"
          value={logTime}
          onChange={(e) => onTimeChange(e.target.value)}
          onClick={(e) => {
            e.stopPropagation();
            openNativePicker(timeRef.current);
          }}
          className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
        />
      </button>
    </div>
  );
}
