import React, { useMemo, useState } from 'react';
import { Bookmark, Search, X } from 'lucide-react';
import type { AudiobookSection } from '../types/audiobook';
import {
  formatPersianTime,
  normalizePersianSearch,
  toPersianDigits,
} from '../utils/persian';

interface TableOfContentsProps {
  sections: AudiobookSection[];
  activeSectionId: string;
  bookmarks: Set<string>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectSection: (section: AudiobookSection) => void;
  onCloseMobile?: () => void;
  isMobileDrawer?: boolean;
}

export const TableOfContents: React.FC<TableOfContentsProps> = ({
  sections,
  activeSectionId,
  bookmarks,
  searchQuery,
  onSearchChange,
  onSelectSection,
  onCloseMobile,
  isMobileDrawer = false,
}) => {
  const [filterTab, setFilterTab] = useState<'all' | 'bookmarks'>('all');

  const sectionIndex = useMemo(
    () =>
      sections.map((sec) => {
        const preview = sec.words
          .filter((w) => !w.isHeading)
          .slice(0, 12)
          .map((w) => w.text)
          .join(' ');
        const fullNormalized = normalizePersianSearch(
          `${sec.label} ${sec.heading ?? ''} ${sec.words.map((w) => w.text).join(' ')}`
        );
        return { sec, preview, fullNormalized };
      }),
    [sections]
  );

  const filtered = useMemo(() => {
    const normQ = normalizePersianSearch(searchQuery);
    return sectionIndex.filter(({ sec, fullNormalized }) => {
      if (filterTab === 'bookmarks' && !bookmarks.has(sec.id)) {
        return false;
      }
      if (!normQ) return true;
      return fullNormalized.includes(normQ);
    });
  }, [sectionIndex, filterTab, bookmarks, searchQuery]);

  return (
    <div className="flex h-full flex-col bg-[var(--reader-surface)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--reader-border)] px-4 py-3.5">
        <div>
          <h2 className="text-sm font-bold text-[var(--reader-text)]">
            فهرست مواد
          </h2>
          <p className="mt-0.5 text-[11px] text-[var(--reader-text-muted)] persian-nums">
            {toPersianDigits(filtered.length)} از {toPersianDigits(sections.length)} بخش
          </p>
        </div>

        {isMobileDrawer && onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="بستن فهرست"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Search & Filter Controls */}
      <div className="space-y-2.5 border-b border-[var(--reader-border)] p-3.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--reader-text-muted)]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="جستجو در مواد و متن..."
            className="h-11 w-full rounded-xl border border-[var(--reader-border)] bg-[var(--reader-bg)] pr-9 pl-9 text-xs text-[var(--reader-text)] placeholder:text-[var(--reader-text-muted)]/75 focus:border-[var(--reader-accent)] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="پاک کردن جستجو"
              className="absolute top-1/2 left-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Interactive Segmented Tabs */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--reader-surface-subtle)] p-1">
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={`h-9 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              filterTab === 'all'
                ? 'bg-[var(--reader-surface)] text-[var(--reader-text)] shadow-xs'
                : 'text-[var(--reader-text-muted)] hover:text-[var(--reader-text)]'
            }`}
          >
            همه مواد ({toPersianDigits(sections.length)})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('bookmarks')}
            className={`h-9 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              filterTab === 'bookmarks'
                ? 'bg-[var(--reader-surface)] text-[var(--reader-text)] shadow-xs'
                : 'text-[var(--reader-text-muted)] hover:text-[var(--reader-text)]'
            }`}
          >
            نشان‌شده‌ها ({toPersianDigits(bookmarks.size)})
          </button>
        </div>
      </div>

      {/* Scrollable Article List */}
      <div className="ios-scroll flex-1 overflow-y-auto px-2 py-2 pb-28 lg:pb-24">
        {filtered.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-[var(--reader-text-muted)]">
            {filterTab === 'bookmarks' && bookmarks.size === 0
              ? 'هنوز ماده‌ای نشان‌گذاری نشده است.'
              : 'موردی مطابق با جستجوی شما یافت نشد.'}
          </div>
        ) : (
          <ul className="space-y-0.5">
            {filtered.map(({ sec, preview }) => {
              const isActive = sec.id === activeSectionId;
              const isBookmarked = bookmarks.has(sec.id);

              return (
                <li key={sec.id}>
                  {sec.heading && !searchQuery && filterTab === 'all' && (
                    <div className="mt-3 mb-1 px-3 text-[11px] font-semibold text-[var(--reader-accent)] first:mt-1">
                      {sec.heading}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSection(sec);
                      if (isMobileDrawer && onCloseMobile) {
                        onCloseMobile();
                      }
                    }}
                    className={`flex min-h-[54px] w-full flex-col justify-center rounded-xl px-3 py-2 text-right transition-colors ${
                      isActive
                        ? 'bg-[var(--reader-accent-soft)] text-[var(--reader-accent)]'
                        : 'text-[var(--reader-text)] hover:bg-[var(--reader-surface-subtle)]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-semibold">
                        <span>{sec.label}</span>
                        {isBookmarked && (
                          <Bookmark className="h-3 w-3 fill-amber-500 text-amber-500" />
                        )}
                      </span>
                      <span className="text-[11px] text-[var(--reader-text-muted)] persian-nums">
                        {formatPersianTime(sec.startTime)}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[11.5px] text-[var(--reader-text-muted)]">
                      {preview}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
