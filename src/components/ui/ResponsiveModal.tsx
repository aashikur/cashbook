"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, X } from "lucide-react";

let activeScrollLocks = 0;

export function acquireBodyScrollLock() {
  if (typeof document === "undefined") return;
  activeScrollLocks += 1;
  if (activeScrollLocks === 1) {
    document.body.style.overflow = "hidden";
  }
}

export function releaseBodyScrollLock() {
  if (typeof document === "undefined") return;
  activeScrollLocks = Math.max(0, activeScrollLocks - 1);
  if (activeScrollLocks === 0) {
    document.body.style.overflow = "";
  }
}

export interface ResponsiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  titleClassName?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  iconClassName?: string;
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClassName?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

/**
 * Unified mobile-first modal shell:
 * - Portals to document.body at z-50 (prevents AppHeader/BottomNav stacking leaks)
 * - Full-screen native view on mobile (< 640px) with sticky header & scrollable body
 * - Centered elevated dialog on desktop (sm:+)
 * - Syncs with browser history so Android Back & edge-swipe gestures close the modal
 */
export default function ResponsiveModal({
  isOpen,
  onClose,
  title,
  titleClassName = "text-txt-main",
  subtitle,
  icon,
  iconClassName = "bg-primary-light text-primary border border-primary-border",
  headerExtra,
  footer,
  maxWidthClassName = "sm:max-w-md",
  bodyClassName = "px-4 sm:px-6 py-5",
  children,
}: ResponsiveModalProps) {
  const [mounted, setMounted] = useState(false);
  const modalId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    acquireBodyScrollLock();

    let closedByPopState = false;

    // Push a lightweight history entry so Android Back / edge-swipe closes the modal
    if (window.history.state?.responsiveModalId !== modalId) {
      window.history.pushState(
        { ...(window.history.state || {}), responsiveModalId: modalId },
        ""
      );
    }

    function handlePopState() {
      if (window.history.state?.responsiveModalId !== modalId) {
        closedByPopState = true;
        onCloseRef.current();
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onCloseRef.current();
    }

    window.addEventListener("popstate", handlePopState);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      document.removeEventListener("keydown", handleKeyDown);
      releaseBodyScrollLock();

      // Clean up the pushed history entry if closed via X / Back button / Save
      if (!closedByPopState && window.history.state?.responsiveModalId === modalId) {
        window.history.back();
      }
    };
  }, [isOpen, modalId]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center p-0 sm:p-4 bg-surface sm:bg-slate-900/50 sm:backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full h-dvh sm:h-auto sm:max-h-[88vh] ${maxWidthClassName} bg-surface sm:border sm:border-border-default rounded-none sm:rounded-3xl sm:shadow-2xl flex flex-col overflow-hidden animate-in fade-in sm:zoom-in-95 duration-150`}
      >
        {/* Sticky Top Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 min-h-[56px] py-3 border-b border-border-subtle bg-surface">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {/* Mobile Back Arrow */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="sm:hidden relative w-10 h-10 -ml-2 rounded-full text-txt-secondary hover:text-txt-main hover:bg-subtle active:scale-95 flex items-center justify-center transition-all cursor-pointer touch-manipulation shrink-0 before:absolute before:-inset-1 before:content-['']"
            >
              <ArrowLeft size={20} />
            </button>

            {icon && (
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconClassName}`}
              >
                {icon}
              </div>
            )}

            <div className="min-w-0 flex-1">
              {title && (
                <h2 className={`text-base font-bold tracking-tight truncate ${titleClassName}`}>
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-xs text-txt-secondary truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {headerExtra}
            {/* Right-side Close X (accessible on both mobile and desktop) */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex relative w-10 h-10 -mr-2 rounded-full text-txt-muted hover:text-txt-main hover:bg-subtle active:scale-95 items-center justify-center transition-all cursor-pointer touch-manipulation before:absolute before:-inset-1 before:content-['']"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className={`flex-1 overflow-y-auto overscroll-contain ${bodyClassName}`}>
          {children}
        </div>

        {/* Optional Sticky Footer */}
        {footer && (
          <div className="shrink-0 border-t border-border-subtle bg-surface px-4 sm:px-6 py-3.5 safe-area-pb">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
