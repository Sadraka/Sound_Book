import React, { useMemo, useState } from 'react';
import { Bookmark, X } from 'lucide-react';
import type { AudiobookSection } from '../types/audiobook';
import { toPersianDigits } from '../utils/persian';

interface TableOfContentsProps {
  sections: AudiobookSection[];
  activeSectionId: string;
  bookmarks: Set<string>;
  onSelectSection: (section: AudiobookSection) => void;
  onCloseMobile?: () => void;
  isMobileDrawer?: boolean;
}

export const TableOfContents: React.FC<TableOfContentsProps> = ({
  sections,
  activeSectionId,
  bookmarks,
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
          .slice(0, 10)
          .map((w) => w.text)
          .join(' ');
        return { sec, preview };
      }),
    [sections]
  );

  const filtered = useMemo(() => {
    if (filterTab === 'bookmarks') {
      return sectionIndex.filter(({ sec }) => bookmarks.has(sec.id));
    }
    return sectionIndex;
  }, [sectionIndex, filterTab, bookmarks]);

  return (
    <div className="flex h-full flex-col bg-[var(--reader-surface)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--reader-border)] px-4 py-3">
        <h2 className="text-sm font-bold text-[var(--reader-text)]">
          فهرست مواد
        </h2>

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

      {/* Filter Tabs (shown only when bookmarks exist or user is viewing bookmarks tab) */}
      {(bookmarks.size > 0 || filterTab === 'bookmarks') && (
        <div className="border-b border-[var(--reader-border)] p-3">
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
              همه
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('bookmarks')}
              className={`h-9 rounded-lg text-xs font-medium transition-colors whitespace-nowrap persian-nums ${
                filterTab === 'bookmarks'
                  ? 'bg-[var(--reader-surface)] text-[var(--reader-text)] shadow-xs'
                  : 'text-[var(--reader-text-muted)] hover:text-[var(--reader-text)]'
              }`}
            >
              نشان‌شده ({toPersianDigits(bookmarks.size)})
            </button>
          </div>
        </div>
      )}

      {/* Scrollable Article List */}
      <div className="ios-scroll flex-1 overflow-y-auto px-2 py-2 pb-28 lg:pb-24">
        {filtered.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-[var(--reader-text-muted)]">
            ماده‌ای نشان‌گذاری نشده است.
          </div>
        ) : (
          <ul className="space-y-0.5">
            {filtered.map(({ sec, preview }) => {
              const isActive = sec.id === activeSectionId;
              const isBookmarked = bookmarks.has(sec.id);

              return (
                <li key={sec.id}>
                  {sec.heading && filterTab === 'all' && (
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
                    className={`flex min-h-[50px] w-full flex-col justify-center rounded-xl px-3 py-2 text-right transition-colors ${
                      isActive
                        ? 'bg-[var(--reader-accent-soft)] text-[var(--reader-accent)]'
                        : 'text-[var(--reader-text)] hover:bg-[var(--reader-surface-subtle)]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{sec.label}</span>
                      {isBookmarked && (
                        <Bookmark className="h-3 w-3 shrink-0 fill-amber-500 text-amber-500" />
                      )}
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
