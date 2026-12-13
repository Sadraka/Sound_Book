import React from 'react';
import { BookOpen, HelpCircle, Moon, Sun, X } from 'lucide-react';
import type { FontSizeKey, ReaderTheme } from '../types/audiobook';

interface SettingsSheetProps {
  isOpen: boolean;
  theme: ReaderTheme;
  fontSize: FontSizeKey;
  onClose: () => void;
  onThemeChange: (theme: ReaderTheme) => void;
  onFontSizeChange: (size: FontSizeKey) => void;
  onOpenGuide: () => void;
}

const FONT_SIZE_OPTIONS: { key: FontSizeKey; label: string; sample: string }[] = [
  { key: 'sm', label: 'کوچک', sample: 'آ' },
  { key: 'md', label: 'متوسط', sample: 'آ' },
  { key: 'lg', label: 'بزرگ', sample: 'آ' },
  { key: 'xl', label: 'درشت', sample: 'آ' },
];

const THEME_OPTIONS: {
  key: ReaderTheme;
  label: string;
  swatchClass: string;
  icon: React.ReactNode;
}[] = [
  {
    key: 'light',
    label: 'روز',
    swatchClass: 'bg-[#FAF9F6] text-stone-900 border-stone-300',
    icon: <Sun className="h-4 w-4" />,
  },
  {
    key: 'sepia',
    label: 'کاغذی',
    swatchClass: 'bg-[#F5EFE4] text-stone-900 border-amber-300/70',
    icon: <BookOpen className="h-4 w-4" />,
  },
  {
    key: 'dark',
    label: 'شب',
    swatchClass: 'bg-[#161920] text-stone-100 border-stone-700',
    icon: <Moon className="h-4 w-4" />,
  },
];

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  isOpen,
  theme,
  fontSize,
  onClose,
  onThemeChange,
  onFontSizeChange,
  onOpenGuide,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="تنظیمات نمایش"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl border border-[var(--reader-border)] bg-[var(--reader-surface)] shadow-2xl sm:rounded-3xl"
      >
        <div className="pt-2.5 sm:hidden">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-[var(--reader-border)]" />
        </div>

        <div className="flex items-center justify-between border-b border-[var(--reader-border)] px-5 py-3.5">
          <h2 className="text-sm font-bold text-[var(--reader-text)]">
            تنظیمات نمایش
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن تنظیمات"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 px-5 py-5 pb-safe">
          {/* Reading Theme */}
          <section>
            <h3 className="mb-2.5 text-xs font-semibold text-[var(--reader-text-muted)]">
              حالت صفحه
            </h3>
            <div className="grid grid-cols-3 gap-2.5">
              {THEME_OPTIONS.map((opt) => {
                const selected = theme === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => onThemeChange(opt.key)}
                    aria-pressed={selected}
                    className={`flex h-12 items-center justify-center gap-2 rounded-2xl border text-xs font-semibold transition-all ${
                      opt.swatchClass
                    } ${
                      selected
                        ? 'ring-2 ring-[var(--reader-accent)] ring-offset-2 ring-offset-[var(--reader-surface)]'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Font Size */}
          <section>
            <h3 className="mb-2.5 text-xs font-semibold text-[var(--reader-text-muted)]">
              اندازه قلم
            </h3>
            <div className="grid grid-cols-4 gap-2 rounded-2xl bg-[var(--reader-surface-subtle)] p-1.5">
              {FONT_SIZE_OPTIONS.map((opt, idx) => {
                const selected = fontSize === opt.key;
                const sampleSize = ['text-xs', 'text-sm', 'text-base', 'text-lg'][idx];
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => onFontSizeChange(opt.key)}
                    aria-pressed={selected}
                    className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl transition-colors ${
                      selected
                        ? 'bg-[var(--reader-surface)] text-[var(--reader-accent)] shadow-xs'
                        : 'text-[var(--reader-text-muted)] hover:text-[var(--reader-text)]'
                    }`}
                  >
                    <span className={`font-bold leading-none ${sampleSize}`}>
                      {opt.sample}
                    </span>
                    <span className="mt-1 text-[10px] font-medium">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="border-t border-[var(--reader-border)] pt-3">
            <button
              type="button"
              onClick={onOpenGuide}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-medium text-[var(--reader-text-muted)] transition-colors hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
            >
              <HelpCircle className="h-4 w-4" />
              <span>مشاهده راهنمای شروع</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
