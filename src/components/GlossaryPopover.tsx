import React from 'react';
import { BookOpen, Pencil, Play, X } from 'lucide-react';
import type { GlossaryEntry } from '../data/legalGlossary';
import { formatPersianTime } from '../utils/persian';

interface GlossaryPopoverProps {
  entry: GlossaryEntry | null;
  sectionLabel: string;
  wordStartTime: number;
  onClose: () => void;
  onPlayFromWord: () => void;
  onEditTerm: (term: string) => void;
}

export const GlossaryPopover: React.FC<GlossaryPopoverProps> = ({
  entry,
  sectionLabel,
  wordStartTime,
  onClose,
  onPlayFromWord,
  onEditTerm,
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
        {/* Mobile Drag Handle */}
        <div className="pt-2.5 sm:hidden">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-[var(--reader-border)]" />
        </div>

        <div className="px-5 pt-4 pb-5 pb-safe">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--reader-text-muted)] persian-nums">
                <BookOpen className="h-3.5 w-3.5 text-[var(--reader-accent)]" />
                <span>واژه‌نامه حقوقی</span>
                <span aria-hidden="true">·</span>
                <span>{sectionLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{formatPersianTime(wordStartTime)}</span>
              </p>
              <h3 className="mt-1.5 text-xl font-bold text-[var(--reader-text)]">
                {entry.term}
              </h3>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="بستن واژه‌نامه"
              className="-ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Plain Persian Definition */}
          <p className="mt-3.5 border-t border-[var(--reader-border)] pt-3.5 text-[15px] leading-[2] text-[var(--reader-text)]">
            {entry.definition}
          </p>

          {/* Actions Row */}
          <div className="mt-5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={onPlayFromWord}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--reader-accent)] px-4 text-sm font-semibold text-white shadow-sm transition-transform hover:brightness-110 active:scale-[0.98] dark:text-slate-950"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>پخش از این کلمه</span>
            </button>

            <button
              type="button"
              onClick={() => onEditTerm(entry.term)}
              aria-label={`ویرایش تعریف ${entry.term}`}
              title="ویرایش تعریف در واژه‌نامه"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--reader-border)] bg-[var(--reader-bg)] text-[var(--reader-text-muted)] transition-colors hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
            >
              <Pencil className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
