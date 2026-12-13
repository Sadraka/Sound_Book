import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  FileAudio,
  FileJson,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { GlossaryEntry } from '../data/legalGlossary';
import type { FontSizeKey, ReaderTheme } from '../types/audiobook';
import {
  formatSyncOffset,
  normalizePersianSearch,
  toPersianDigits,
} from '../utils/persian';

export type SettingsTab = 'reading' | 'glossary';

interface SettingsSheetProps {
  isOpen: boolean;
  initialTab?: SettingsTab;
  editingTermInitial?: string | null;
  theme: ReaderTheme;
  fontSize: FontSizeKey;
  syncOffsetMs: number;
  isUsingFallback: boolean;
  customSourceLabel: string | null;
  glossary: GlossaryEntry[];
  onClose: () => void;
  onThemeChange: (theme: ReaderTheme) => void;
  onFontSizeChange: (size: FontSizeKey) => void;
  onSyncOffsetChange: (ms: number) => void;
  onUploadAudio: (file: File) => void;
  onUploadAlignment: (file: File) => void;
  onResetToDefault: () => void;
  onSaveGlossaryEntry: (term: string, definition: string) => void;
  onDeleteGlossaryEntry: (term: string) => void;
  onResetGlossaryDefaults: () => void;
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
  initialTab = 'reading',
  editingTermInitial = null,
  theme,
  fontSize,
  syncOffsetMs,
  isUsingFallback,
  customSourceLabel,
  glossary,
  onClose,
  onThemeChange,
  onFontSizeChange,
  onSyncOffsetChange,
  onUploadAudio,
  onUploadAlignment,
  onResetToDefault,
  onSaveGlossaryEntry,
  onDeleteGlossaryEntry,
  onResetGlossaryDefaults,
}) => {
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [termInput, setTermInput] = useState('');
  const [definitionInput, setDefinitionInput] = useState('');
  const [glossaryFilter, setGlossaryFilter] = useState('');
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    if (editingTermInitial) {
      const existing = glossary.find((g) => g.term === editingTermInitial);
      setTermInput(editingTermInitial);
      setDefinitionInput(existing?.definition ?? '');
    }
  }, [isOpen, initialTab, editingTermInitial, glossary]);

  const filteredGlossary = useMemo(() => {
    const q = normalizePersianSearch(glossaryFilter);
    if (!q) return glossary;
    return glossary.filter(
      (item) =>
        normalizePersianSearch(item.term).includes(q) ||
        normalizePersianSearch(item.definition).includes(q)
    );
  }, [glossary, glossaryFilter]);

  if (!isOpen) return null;

  const handleGlossarySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTerm = termInput.trim();
    const cleanDef = definitionInput.trim();
    if (!cleanTerm || !cleanDef) return;
    onSaveGlossaryEntry(cleanTerm, cleanDef);
    setSavedFeedback(`تعریف «${cleanTerm}» ذخیره شد و در متن فعال است.`);
    setTermInput('');
    setDefinitionInput('');
    window.setTimeout(() => setSavedFeedback(null), 3200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="تنظیمات مطالعه و مدیریت واژه‌نامه"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl border border-[var(--reader-border)] bg-[var(--reader-surface)] shadow-2xl sm:rounded-3xl"
      >
        {/* Mobile Grab Handle */}
        <div className="pt-2.5 sm:hidden">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-[var(--reader-border)]" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-center justify-between border-b border-[var(--reader-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[var(--reader-accent)]" />
            <h2 className="text-sm font-bold text-[var(--reader-text)]">
              ابزارها و تنظیمات
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن تنظیمات"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Segmented Tabs */}
        <div className="border-b border-[var(--reader-border)] px-5 py-3">
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[var(--reader-surface-subtle)] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('reading')}
              className={`h-10 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'reading'
                  ? 'bg-[var(--reader-surface)] text-[var(--reader-text)] shadow-xs'
                  : 'text-[var(--reader-text-muted)] hover:text-[var(--reader-text)]'
              }`}
            >
              تنظیمات خوانش و صوت
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('glossary')}
              className={`h-10 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap persian-nums ${
                activeTab === 'glossary'
                  ? 'bg-[var(--reader-surface)] text-[var(--reader-text)] shadow-xs'
                  : 'text-[var(--reader-text-muted)] hover:text-[var(--reader-text)]'
              }`}
            >
              مدیریت واژه‌نامه ({toPersianDigits(glossary.length)})
            </button>
          </div>
        </div>

        {/* Scrollable Tab Content */}
        <div className="ios-scroll flex-1 overflow-y-auto px-5 py-5 pb-safe">
          {activeTab === 'reading' ? (
            <div className="space-y-6">
              {/* Reading Theme */}
              <section>
                <h3 className="mb-2.5 text-xs font-semibold text-[var(--reader-text-muted)]">
                  حالت نمایش صفحه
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
                  اندازه قلم متن
                </h3>
                <div className="grid grid-cols-4 gap-2 rounded-2xl bg-[var(--reader-surface-subtle)] p-1.5">
                  {FONT_SIZE_OPTIONS.map((opt, idx) => {
                    const selected = fontSize === opt.key;
                    const sampleSize = [
                      'text-xs',
                      'text-sm',
                      'text-base',
                      'text-lg',
                    ][idx];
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

              {/* Millisecond Sync Offset Calibration */}
              <section className="rounded-2xl border border-[var(--reader-border)] bg-[var(--reader-bg)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--reader-text)]">
                      تنظیم دقیق همگام‌سازی صوت
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[var(--reader-text-muted)]">
                      برای جبران تاخیر هدفون بلوتوث یا سلیقه شخصی
                    </p>
                  </div>
                  {syncOffsetMs !== 0 && (
                    <button
                      type="button"
                      onClick={() => onSyncOffsetChange(0)}
                      className="flex h-9 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[var(--reader-accent)] hover:bg-[var(--reader-accent-soft)] whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>بازنشانی</span>
                    </button>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-3" dir="ltr">
                  <button
                    type="button"
                    onClick={() =>
                      onSyncOffsetChange(Math.max(-500, syncOffsetMs - 25))
                    }
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--reader-border)] bg-[var(--reader-surface)] text-sm font-bold text-[var(--reader-text)] hover:bg-[var(--reader-surface-subtle)]"
                    aria-label="کاهش ۲۵ میلی‌ثانیه"
                  >
                    −
                  </button>

                  <input
                    type="range"
                    min={-500}
                    max={500}
                    step={25}
                    value={syncOffsetMs}
                    onChange={(e) => onSyncOffsetChange(Number(e.target.value))}
                    aria-label="میزان جابه‌جایی همگام‌سازی بر حسب میلی‌ثانیه"
                    className="sync-slider h-8 flex-1"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      onSyncOffsetChange(Math.min(500, syncOffsetMs + 25))
                    }
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--reader-border)] bg-[var(--reader-surface)] text-sm font-bold text-[var(--reader-text)] hover:bg-[var(--reader-surface-subtle)]"
                    aria-label="افزایش ۲۵ میلی‌ثانیه"
                  >
                    +
                  </button>
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--reader-text-muted)] persian-nums">
                  <span>زودتر ({toPersianDigits('-۵۰۰')})</span>
                  <span className="font-semibold text-[var(--reader-accent)]">
                    {formatSyncOffset(syncOffsetMs)}
                  </span>
                  <span>دیرتر ({toPersianDigits('+۵۰۰')})</span>
                </div>
              </section>

              {/* Local Custom Audio & Alignment Loader */}
              <section className="border-t border-[var(--reader-border)] pt-4">
                <h3 className="text-xs font-semibold text-[var(--reader-text-muted)]">
                  بارگذاری فایل دلخواه (اختیاری)
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--reader-text-muted)]">
                  می‌توانید فایل صوتی (MP3/M4A) یا فایل همگام‌سازی JSON خود را
                  برای آزمایش محلی بارگذاری کنید.
                </p>

                {(customSourceLabel || isUsingFallback) && (
                  <p className="mt-2 text-[11px] font-medium text-[var(--reader-accent)]">
                    {customSourceLabel
                      ? `منبع فعلی: ${customSourceLabel}`
                      : 'حالت نمونه داخلی فعال است.'}
                  </p>
                )}

                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => audioInputRef.current?.click()}
                    className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--reader-border)] bg-[var(--reader-bg)] px-3 text-xs font-medium text-[var(--reader-text)] hover:bg-[var(--reader-surface-subtle)] whitespace-nowrap"
                  >
                    <FileAudio className="h-4 w-4 text-[var(--reader-accent)]" />
                    <span>فایل صوتی</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => jsonInputRef.current?.click()}
                    className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--reader-border)] bg-[var(--reader-bg)] px-3 text-xs font-medium text-[var(--reader-text)] hover:bg-[var(--reader-surface-subtle)] whitespace-nowrap"
                  >
                    <FileJson className="h-4 w-4 text-[var(--reader-accent)]" />
                    <span>فایل alignment</span>
                  </button>
                </div>

                {customSourceLabel && (
                  <button
                    type="button"
                    onClick={onResetToDefault}
                    className="mt-2.5 flex h-10 w-full items-center justify-center rounded-xl text-xs font-medium text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
                  >
                    بازگشت به نسخه اصلی قانون مدنی
                  </button>
                )}

                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadAudio(file);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={jsonInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadAlignment(file);
                    e.target.value = '';
                  }}
                />
              </section>
            </div>
          ) : (
            /* Glossary Editor Tab */
            <div className="space-y-5">
              <form
                onSubmit={handleGlossarySubmit}
                className="space-y-3 rounded-2xl border border-[var(--reader-border)] bg-[var(--reader-bg)] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[var(--reader-text)]">
                    افزودن یا ویرایش واژه در واژه‌نامه
                  </h3>
                  {termInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setTermInput('');
                        setDefinitionInput('');
                      }}
                      className="text-[11px] text-[var(--reader-text-muted)] hover:text-[var(--reader-text)]"
                    >
                      پاک کردن فرم
                    </button>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="glossary-term-input"
                    className="mb-1 block text-[11px] font-medium text-[var(--reader-text-muted)]"
                  >
                    واژه یا اصطلاح (تک‌کلمه یا دوکلمه‌ای)
                  </label>
                  <input
                    id="glossary-term-input"
                    type="text"
                    value={termInput}
                    onChange={(e) => setTermInput(e.target.value)}
                    placeholder="مثلاً: حق انتفاع یا تملک"
                    className="h-11 w-full rounded-xl border border-[var(--reader-border)] bg-[var(--reader-surface)] px-3 text-xs text-[var(--reader-text)] placeholder:text-[var(--reader-text-muted)]/60 focus:border-[var(--reader-accent)] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="glossary-def-input"
                    className="mb-1 block text-[11px] font-medium text-[var(--reader-text-muted)]"
                  >
                    توضیح ساده حقوقی
                  </label>
                  <textarea
                    id="glossary-def-input"
                    rows={3}
                    value={definitionInput}
                    onChange={(e) => setDefinitionInput(e.target.value)}
                    placeholder="معنی روان و قابل فهم این اصطلاح را بنویسید..."
                    className="w-full resize-none rounded-xl border border-[var(--reader-border)] bg-[var(--reader-surface)] p-3 text-xs leading-relaxed text-[var(--reader-text)] placeholder:text-[var(--reader-text-muted)]/60 focus:border-[var(--reader-accent)] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!termInput.trim() || !definitionInput.trim()}
                  className="flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--reader-accent)] px-4 text-xs font-semibold text-white transition-opacity hover:brightness-110 disabled:opacity-40 dark:text-slate-950"
                >
                  <Plus className="h-4 w-4" />
                  <span>ذخیره در واژه‌نامه</span>
                </button>

                {savedFeedback && (
                  <p className="text-center text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    {savedFeedback}
                  </p>
                )}
              </form>

              {/* Filter & Manage Existing Entries */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--reader-text-muted)]" />
                    <input
                      type="search"
                      value={glossaryFilter}
                      onChange={(e) => setGlossaryFilter(e.target.value)}
                      placeholder="جستجو در واژه‌نامه..."
                      className="h-10 w-full rounded-xl border border-[var(--reader-border)] bg-[var(--reader-bg)] pr-9 pl-3 text-xs text-[var(--reader-text)] placeholder:text-[var(--reader-text-muted)]/65 focus:border-[var(--reader-accent)] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={onResetGlossaryDefaults}
                    title="بازگردانی واژه‌نامه پیش‌فرض"
                    className="flex h-10 shrink-0 items-center gap-1 rounded-xl border border-[var(--reader-border)] px-2.5 text-[11px] font-medium text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)] whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>پیش‌فرض</span>
                  </button>
                </div>

                <ul className="divide-y divide-[var(--reader-border)] rounded-2xl border border-[var(--reader-border)] bg-[var(--reader-bg)]">
                  {filteredGlossary.length === 0 ? (
                    <li className="px-4 py-6 text-center text-xs text-[var(--reader-text-muted)]">
                      واژه‌ای یافت نشد.
                    </li>
                  ) : (
                    filteredGlossary.map((item) => (
                      <li
                        key={item.term}
                        className="flex items-start justify-between gap-3 px-3.5 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[var(--reader-text)]">
                              {item.term}
                            </span>
                            {item.isCustom && (
                              <span className="text-[10px] font-medium text-[var(--reader-accent)]">
                                · ویرایش‌شده
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--reader-text-muted)]">
                            {item.definition}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setTermInput(item.term);
                              setDefinitionInput(item.definition);
                            }}
                            aria-label={`ویرایش ${item.term}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-accent)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteGlossaryEntry(item.term)}
                            aria-label={`حذف ${item.term}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--reader-text-muted)] hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
