import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { AudiobookSection } from '../types/audiobook';
import { toPersianDigits } from '../utils/persian';
import { searchAudiobook, type SearchMatch } from '../utils/search';

interface SearchModalProps {
  isOpen: boolean;
  sections: AudiobookSection[];
  initialQuery?: string;
  onClose: () => void;
  onSelectMatch: (match: SearchMatch, matchIndex: number, query: string) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  sections,
  initialQuery = '',
  onClose,
  onSelectMatch,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState(initialQuery);

  useEffect(() => {
    if (!isOpen) return;
    setQuery(initialQuery);
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 30);
    return () => window.clearTimeout(id);
  }, [isOpen, initialQuery]);

  const trimmedQuery = query.trim();

  const { matches } = useMemo(
    () => searchAudiobook(sections, trimmedQuery),
    [sections, trimmedQuery]
  );

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && matches.length > 0) {
      e.preventDefault();
      onSelectMatch(matches[0], 0, trimmedQuery);
    }
  };

  const renderSnippet = (match: SearchMatch) => {
    const words = match.section.words;
    const windowStart = Math.max(0, match.startWordIdx - 5);
    const windowEnd = Math.min(words.length - 1, match.endWordIdx + 8);

    const beforeText = words
      .slice(windowStart, match.startWordIdx)
      .map((w) => w.text)
      .join(' ');
    const matchedText = words
      .slice(match.startWordIdx, match.endWordIdx + 1)
      .map((w) => w.text)
      .join(' ');
    const afterText = words
      .slice(match.endWordIdx + 1, windowEnd + 1)
      .map((w) => w.text)
      .join(' ');

    return (
      <p className="text-[13px] leading-[1.95] text-[var(--reader-text)]">
        {windowStart > 0 && (
          <span className="text-[var(--reader-text-muted)]">… </span>
        )}
        {beforeText && <span>{beforeText} </span>}
        <mark className="rounded bg-amber-300/60 px-1 py-0.5 font-semibold text-stone-950 dark:bg-amber-400/35 dark:text-amber-100">
          {matchedText}
        </mark>
        {afterText && <span> {afterText}</span>}
        {windowEnd < words.length - 1 && (
          <span className="text-[var(--reader-text-muted)]"> …</span>
        )}
      </p>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-3 pt-4 backdrop-blur-[2px] sm:p-4 sm:pt-16"
      role="dialog"
      aria-modal="true"
      aria-label="جست‌وجو در متن"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[76vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--reader-border)] bg-[var(--reader-surface)] shadow-2xl"
      >
        <div className="border-b border-[var(--reader-border)] px-3.5 py-3 sm:px-4">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--reader-text-muted)]" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="جست‌وجو در متن مواد..."
                aria-label="جست‌وجو در متن"
                className="h-11 w-full rounded-xl border border-[var(--reader-border)] bg-[var(--reader-bg)] pr-9 pl-9 text-sm text-[var(--reader-text)] placeholder:text-[var(--reader-text-muted)]/70 focus:border-[var(--reader-accent)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="پاک کردن"
                  className="absolute top-1/2 left-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="بستن"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {trimmedQuery && (
            <p className="mt-2 px-1 text-[11px] text-[var(--reader-text-muted)] persian-nums">
              {matches.length > 0
                ? `${toPersianDigits(matches.length)} مورد یافت شد`
                : 'موردی یافت نشد'}
            </p>
          )}
        </div>

        {trimmedQuery && matches.length > 0 && (
          <div className="ios-scroll flex-1 overflow-y-auto px-3.5 py-1.5 sm:px-4">
            <ul className="divide-y divide-[var(--reader-border)]">
              {matches.map((match, idx) => (
                <li key={`${match.section.id}-${match.wordId}`}>
                  <button
                    type="button"
                    onClick={() => onSelectMatch(match, idx, trimmedQuery)}
                    className="block w-full py-3 text-right transition-colors hover:opacity-80"
                  >
                    <span className="mb-1 inline-block text-xs font-bold text-[var(--reader-accent)]">
                      {match.section.label}
                    </span>
                    {renderSnippet(match)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
