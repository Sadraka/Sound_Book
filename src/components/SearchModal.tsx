import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { AudiobookSection } from '../types/audiobook';
import {
  normalizePersianSearch,
  toPersianDigits,
} from '../utils/persian';

interface SearchModalProps {
  isOpen: boolean;
  sections: AudiobookSection[];
  initialQuery?: string;
  onClose: () => void;
  onSelectResult: (
    section: AudiobookSection,
    matchedWordId: number,
    query: string
  ) => void;
}

interface MatchSpan {
  startWordIdx: number;
  endWordIdx: number;
  wordId: number;
}

interface ArticleSearchResult {
  section: AudiobookSection;
  matches: MatchSpan[];
}

const EDGE_PUNCTUATION_RE =
  /^[\s.,،؛:؟?!«»"'"()[\]{}\-–—…]+|[\s.,،؛:؟?!«»"'"()[\]{}\-–—…]+$/g;

function normalizeTokenForCompact(text: string): string {
  return normalizePersianSearch(text.replace(EDGE_PUNCTUATION_RE, '')).replace(
    /\s+/g,
    ''
  );
}

function findMatchesInSection(
  section: AudiobookSection,
  compactQuery: string
): MatchSpan[] {
  if (!compactQuery) return [];

  const charToWordIdx: number[] = [];
  const wordStartCharIdx: number[] = [];
  let stream = '';

  for (let wi = 0; wi < section.words.length; wi++) {
    wordStartCharIdx[wi] = stream.length;
    const token = normalizeTokenForCompact(section.words[wi].text);
    if (!token) continue;
    for (let c = 0; c < token.length; c++) {
      charToWordIdx.push(wi);
    }
    stream += token;
  }

  if (!stream) return [];

  const matches: MatchSpan[] = [];
  let searchFrom = 0;

  while (searchFrom <= stream.length - compactQuery.length) {
    const pos = stream.indexOf(compactQuery, searchFrom);
    if (pos === -1) break;

    const endPos = pos + compactQuery.length - 1;
    const startWordIdx = charToWordIdx[pos];
    const endWordIdx = charToWordIdx[endPos];

    const isSingleWord = startWordIdx === endWordIdx;
    const startsAtWordBoundary = pos === wordStartCharIdx[startWordIdx];

    if (isSingleWord || startsAtWordBoundary) {
      const targetWord = section.words[startWordIdx];
      if (targetWord) {
        const last = matches[matches.length - 1];
        if (!last || last.startWordIdx !== startWordIdx) {
          matches.push({
            startWordIdx,
            endWordIdx,
            wordId: targetWord.id,
          });
        }
      }
      searchFrom = endPos + 1;
    } else {
      searchFrom = pos + 1;
    }
  }

  return matches;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  sections,
  initialQuery = '',
  onClose,
  onSelectResult,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState(initialQuery);

  useEffect(() => {
    if (!isOpen) return;
    setQuery(initialQuery);
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 40);
    return () => window.clearTimeout(id);
  }, [isOpen, initialQuery]);

  const compactQuery = useMemo(
    () => normalizePersianSearch(query).replace(/\s+/g, ''),
    [query]
  );

  const results = useMemo(() => {
    if (!compactQuery) return [] as ArticleSearchResult[];

    const found: ArticleSearchResult[] = [];
    for (const section of sections) {
      const matches = findMatchesInSection(section, compactQuery);
      if (matches.length > 0) {
        found.push({ section, matches });
        continue;
      }

      const labelCompact = normalizePersianSearch(
        `${section.label} ${section.heading ?? ''}`
      ).replace(/\s+/g, '');
      if (labelCompact.includes(compactQuery) && section.words[0]) {
        found.push({
          section,
          matches: [
            {
              startWordIdx: 0,
              endWordIdx: Math.min(1, section.words.length - 1),
              wordId: section.words[0].id,
            },
          ],
        });
      }
    }
    return found;
  }, [sections, compactQuery]);

  if (!isOpen) return null;

  const renderSnippet = (section: AudiobookSection, match: MatchSpan) => {
    const words = section.words;
    const windowStart = Math.max(0, match.startWordIdx - 5);
    const windowEnd = Math.min(words.length - 1, match.endWordIdx + 9);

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
      <p className="text-[13px] leading-[2] text-[var(--reader-text)]">
        {windowStart > 0 && <span className="text-[var(--reader-text-muted)]">… </span>}
        {beforeText && <span>{beforeText} </span>}
        <mark className="rounded bg-amber-300/55 px-1 py-0.5 font-semibold text-stone-950 dark:bg-amber-400/35 dark:text-amber-100">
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-start sm:p-4 sm:pt-16"
      role="dialog"
      aria-modal="true"
      aria-label="جست‌وجو در متن"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[84vh] w-full max-w-xl flex-col rounded-t-3xl border border-[var(--reader-border)] bg-[var(--reader-surface)] shadow-2xl sm:max-h-[75vh] sm:rounded-3xl"
      >
        <div className="pt-2.5 sm:hidden">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-[var(--reader-border)]" />
        </div>

        <div className="border-b border-[var(--reader-border)] px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[var(--reader-text-muted)]" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جست‌وجو در مواد..."
                aria-label="جست‌وجو در متن"
                className="h-11 w-full rounded-2xl border border-[var(--reader-border)] bg-[var(--reader-bg)] pr-10 pl-10 text-sm text-[var(--reader-text)] placeholder:text-[var(--reader-text-muted)]/70 focus:border-[var(--reader-accent)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="پاک کردن"
                  className="absolute top-1/2 left-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="بستن"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {compactQuery && (
          <div className="ios-scroll flex-1 overflow-y-auto px-4 py-3 pb-safe sm:px-5">
            {results.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--reader-text-muted)]">
                موردی یافت نشد.
              </div>
            ) : (
              <ul className="divide-y divide-[var(--reader-border)]">
                {results.map(({ section, matches }) => {
                  const primaryMatch = matches[0];
                  return (
                    <li key={section.id}>
                      <button
                        type="button"
                        onClick={() =>
                          onSelectResult(section, primaryMatch.wordId, query.trim())
                        }
                        className="block w-full py-3 text-right transition-colors hover:opacity-80"
                      >
                        <div className="mb-1 flex items-center gap-2 text-xs persian-nums">
                          <span className="font-bold text-[var(--reader-accent)]">
                            {section.label}
                          </span>
                          {matches.length > 1 && (
                            <span className="text-[11px] text-[var(--reader-text-muted)]">
                              · {toPersianDigits(matches.length)} مورد
                            </span>
                          )}
                        </div>
                        {renderSnippet(section, primaryMatch)}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
