import React from 'react';
import { Play, X } from 'lucide-react';
import type { GlossaryEntry } from '../data/legalGlossary';

interface GlossaryPopoverProps {
  entry: GlossaryEntry | null;
  onClose: () => void;
  onPlayFromWord: () => void;
}

export const GlossaryPopover: React.FC<GlossaryPopoverProps> = ({
  entry,
  onClose,
  onPlayFromWord,
}) => {
  if (!entry) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`معنی اصطلاح ${entry.term}`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl border border-[var(--reader-border)] bg-[var(--reader-surface)] shadow-2xl sm:rounded-3xl"
      >
        <div className="pt-2.5 sm:hidden">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-[var(--reader-border)]" />
        </div>

        <div className="px-5 pt-4 pb-5 pb-safe">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-[var(--reader-text)]">
              {entry.term}
            </h3>

            <button
              type="button"
              onClick={onClose}
              aria-label="بستن"
              className="-ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <p className="mt-3 border-t border-[var(--reader-border)] pt-3.5 text-[15px] leading-[2] text-[var(--reader-text)]">
            {entry.definition}
          </p>

          <button
            type="button"
            onClick={onPlayFromWord}
            className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--reader-accent)] px-4 text-sm font-semibold text-white transition-transform hover:brightness-110 active:scale-[0.98] dark:text-slate-950"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>پخش از این کلمه</span>
          </button>
        </div>
      </div>
    </div>
  );
};
