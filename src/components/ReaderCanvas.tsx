import React, { useMemo } from 'react';
import { Bookmark, Play } from 'lucide-react';
import type { GlossaryEntry } from '../data/legalGlossary';
import type { AlignmentData, FontSizeKey } from '../types/audiobook';
import {
  formatPersianTime,
  normalizePersianSearch,
  toPersianDigits,
} from '../utils/persian';

interface ReaderCanvasProps {
  data: AlignmentData;
  fontSize: FontSizeKey;
  bookmarks: Set<string>;
  searchQuery: string;
  durationSec: number;
  wordGlossaryMap: Map<number, GlossaryEntry>;
  containerRef: React.RefObject<HTMLDivElement | null>;
  onWordTap: (wordId: number) => void;
  onPlayWordDirect: (wordId: number) => void;
  onToggleBookmark: (sectionId: string) => void;
}

const FONT_SIZE_CLASSES: Record<FontSizeKey, string> = {
  sm: 'text-[15.5px] leading-[2.25] sm:text-[16.5px]',
  md: 'text-[17.5px] leading-[2.3] sm:text-[18.5px]',
  lg: 'text-[20px] leading-[2.35] sm:text-[21.5px]',
  xl: 'text-[23px] leading-[2.4] sm:text-[25px]',
};

export const ReaderCanvas = React.memo(function ReaderCanvas({
  data,
  fontSize,
  bookmarks,
  searchQuery,
  durationSec,
  wordGlossaryMap,
  containerRef,
  onWordTap,
  onPlayWordDirect,
  onToggleBookmark,
}: ReaderCanvasProps) {
  const normalizedQuery = useMemo(
    () => normalizePersianSearch(searchQuery),
    [searchQuery]
  );

  const queryTerms = useMemo(
    () => (normalizedQuery ? normalizedQuery.split(' ').filter(Boolean) : []),
    [normalizedQuery]
  );

  const compactQuery = useMemo(
    () => normalizedQuery.replace(/\s+/g, ''),
    [normalizedQuery]
  );

  const totalWordCount = useMemo(
    () => data.sections.reduce((acc, s) => acc + s.words.length, 0),
    [data.sections]
  );

  const handleDelegatedClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const wordEl = target.closest<HTMLElement>('[data-word-id]');
    if (!wordEl) return;

    const rawId = wordEl.dataset.wordId;
    if (!rawId) return;
    const wordId = Number(rawId);
    if (Number.isFinite(wordId)) {
      onWordTap(wordId);
    }
  };

  return (
    <div
      ref={containerRef}
      onClick={handleDelegatedClick}
      className="mx-auto w-full max-w-[46rem] px-4 pt-6 pb-40 sm:px-8 sm:pt-10 sm:pb-44"
    >
      {/* Editorial Document Masthead */}
      <header className="mb-8 border-b border-[var(--reader-border)] pb-7 sm:mb-10 sm:pb-8">
        <p className="mb-2 text-xs font-medium text-[var(--reader-text-muted)]">
          کتاب‌خوان صوتی همگام · مصوب ۱۳۱۴/۰۸/۰۸
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--reader-text)] sm:text-3xl [text-wrap:balance]">
          {data.title}
        </h1>
        {data.subtitle && (
          <p className="mt-2 text-sm text-[var(--reader-text-muted)] sm:text-[15px]">
            {data.subtitle}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--reader-text-muted)] persian-nums">
          <span>{toPersianDigits(data.sections.length)} بخش و ماده</span>
          <span aria-hidden="true">·</span>
          <span>{toPersianDigits(totalWordCount)} کلمه همگام‌شده</span>
          <span aria-hidden="true">·</span>
          <span>مدت {formatPersianTime(durationSec)}</span>
        </div>

        <p className="mt-3 text-xs text-[var(--reader-text-muted)]">
          برای شنیدن از هر نقطه، روی همان کلمه ضربه بزنید؛ واژه‌های دارای خط‌چین، تعریف حقوقی دارند.
        </p>
      </header>

      {/* Sections & Articles */}
      <div className="space-y-2">
        {data.sections.map((section) => {
          const isBookmarked = bookmarks.has(section.id);
          const firstWordId = section.words[0]?.id;

          return (
            <React.Fragment key={section.id}>
              {section.heading && (
                <div className="pt-8 pb-3 first:pt-0">
                  <div className="flex items-center gap-3">
                    <span className="h-px flex-1 bg-[var(--reader-border)]" />
                    <h2 className="text-center text-xs font-semibold text-[var(--reader-accent)] sm:text-[13px]">
                      {section.heading}
                    </h2>
                    <span className="h-px flex-1 bg-[var(--reader-border)]" />
                  </div>
                </div>
              )}

              <article
                id={section.id}
                data-section-id={section.id}
                className="scroll-mt-20 border-b border-[var(--reader-border)] py-5 transition-colors last:border-b-0 sm:py-6"
              >
                {/* Quiet Article Action & Metadata Row */}
                <div className="mb-2.5 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (firstWordId !== undefined) {
                        onPlayWordDirect(firstWordId);
                      }
                    }}
                    className="group -mr-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[var(--reader-text-muted)] transition-colors hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)]"
                    aria-label={`پخش از ابتدای ${section.label}`}
                  >
                    <Play className="h-3.5 w-3.5 fill-current opacity-70 transition-transform group-hover:scale-110" />
                    <span>{section.label}</span>
                    <span aria-hidden="true" className="opacity-50">
                      ·
                    </span>
                    <span className="persian-nums opacity-80">
                      {formatPersianTime(section.startTime)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleBookmark(section.id);
                    }}
                    aria-label={
                      isBookmarked
                        ? `حذف نشان ${section.label}`
                        : `نشان‌گذاری ${section.label}`
                    }
                    aria-pressed={isBookmarked}
                    className={`-ml-2 flex h-10 w-10 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)] ${
                      isBookmarked
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-[var(--reader-text-muted)] opacity-55 hover:bg-[var(--reader-surface-subtle)] hover:opacity-100'
                    }`}
                  >
                    <Bookmark
                      className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`}
                    />
                  </button>
                </div>

                {/* Flowing Word-by-Word Karaoke Paragraph */}
                <p
                  className={`${FONT_SIZE_CLASSES[fontSize]} text-justify text-[var(--reader-text)] [word-spacing:0.04em]`}
                >
                  {section.words.map((word) => {
                    const normWord = normalizePersianSearch(word.text);
                    const compactWord = normWord.replace(/\s+/g, '');
                    const isSearchMatch =
                      queryTerms.length > 0 &&
                      (queryTerms.some((term) => normWord.includes(term)) ||
                        (compactQuery.length >= 2 &&
                          compactWord.includes(compactQuery)));
                    const glossaryEntry = wordGlossaryMap.get(word.id);

                    const tokenClass = [
                      'word-token',
                      word.isHeading ? 'word-heading' : '',
                      glossaryEntry ? 'word-glossary' : '',
                      isSearchMatch ? 'word-search-match' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');

                    return (
                      <React.Fragment key={word.id}>
                        <span
                          data-word-id={word.id}
                          className={tokenClass}
                          role="button"
                          tabIndex={-1}
                          title={
                            glossaryEntry
                              ? `معنی «${glossaryEntry.term}»`
                              : undefined
                          }
                        >
                          {word.text}
                        </span>{' '}
                      </React.Fragment>
                    );
                  })}
                </p>
              </article>
            </React.Fragment>
          );
        })}
      </div>

      {/* Quiet Editorial End Colophon */}
      <footer className="mt-10 border-t border-[var(--reader-border)] pt-6 text-center text-xs text-[var(--reader-text-muted)]">
        پایان بخش صوتی مواد ۱ تا ۴۰ قانون مدنی ایران
      </footer>
    </div>
  );
});
