import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpLeft, Play, Search, X } from 'lucide-react';
import type { AudiobookSection } from '../types/audiobook';
import {
  formatPersianTime,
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
  startTime: number;
}

interface ArticleSearchResult {
  section: AudiobookSection;
  matches: MatchSpan[];
}

const SUGGESTED_QUERIES = [
  'غیرمنقول',
  'حق انتفاع',
  'تملک',
  'مباحات',
  'قانون',
  'خلع ید',
];

const EDGE_PUNCTUATION_RE = /^[\s.,،؛:؟?!«»"'"()[\]{}\-–—…]+|[\s.,،؛:؟?!«»"'"()[\]{}\-–—…]+$/g;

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

    // Allow match within a single word OR starting cleanly at a word boundary when spanning multiple words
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
            startTime: targetWord.start,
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

  const { results, totalMatches } = useMemo(() => {
    if (!compactQuery) {
      return { results: [] as ArticleSearchResult[], totalMatches: 0 };
    }

    const found: ArticleSearchResult[] = [];
    let count = 0;

    for (const section of sections) {
      const matches = findMatchesInSection(section, compactQuery);
      if (matches.length > 0) {
        found.push({ section, matches });
        count += matches.length;
        continue;
      }

      // Also match section label or heading (e.g., "ماده ۲۴")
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
              startTime: section.words[0].start,
            },
          ],
        });
        count += 1;
      }
    }

    return { results: found, totalMatches: count };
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
      aria-label="جست‌وجوی پیشرفته در متن مواد"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-t-3xl border border-[var(--reader-border)] bg-[var(--reader-surface)] shadow-2xl sm:max-h-[78vh] sm:rounded-3xl"
      >
        {/* Mobile Grab Handle */}
        <div className="pt-2.5 sm:hidden">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-[var(--reader-border)]" />
        </div>

        {/* Search Input Header */}
        <div className="border-b border-[var(--reader-border)] px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[var(--reader-accent)]" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جست‌وجو در متن کامل مواد ۱ تا ۴۰ (مثلاً: غیرمنقول، حق انتفاع)..."
                aria-label="عبارت مورد نظر برای جست‌وجو در متن مواد"
                className="h-12 w-full rounded-2xl border border-[var(--reader-border)] bg-[var(--reader-bg)] pr-10 pl-10 text-sm text-[var(--reader-text)] placeholder:text-[var(--reader-text-muted)]/70 focus:border-[var(--reader-accent)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="پاک کردن عبارت جست‌وجو"
                  className="absolute top-1/2 left-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="بستن جست‌وجو"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Live Match Summary */}
          {compactQuery && (
            <div className="mt-2.5 flex items-center justify-between text-xs text-[var(--reader-text-muted)] persian-nums">
              <span>
                {results.length > 0
                  ? `${toPersianDigits(results.length)} ماده منطبق · ${toPersianDigits(totalMatches)} مورد در متن`
                  : 'هیچ موردی در متن مواد یافت نشد.'}
              </span>
              {results.length > 0 && (
                <span className="hidden text-[11px] sm:inline">
                  برای پرش و پخش روی هر نتیجه بزنید
                </span>
              )}
            </div>
          )}
        </div>

        {/* Results or Quick Suggestions */}
        <div className="ios-scroll flex-1 overflow-y-auto px-4 py-4 pb-safe sm:px-5">
          {!compactQuery ? (
            <div className="py-4">
              <p className="text-xs font-semibold text-[var(--reader-text-muted)]">
                جست‌وجوهای پیشنهادی در قانون مدنی
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {SUGGESTED_QUERIES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      inputRef.current?.focus();
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--reader-border)] bg-[var(--reader-bg)] px-3.5 text-xs font-medium text-[var(--reader-text)] transition-colors hover:border-[var(--reader-accent)] hover:text-[var(--reader-accent)]"
                  >
                    <Search className="h-3.5 w-3.5 opacity-60" />
                    <span>{term}</span>
                  </button>
                ))}
              </div>
              <p className="mt-5 text-xs leading-relaxed text-[var(--reader-text-muted)]">
                جست‌وجو در تمامی کلمات مواد با تطبیق خودکار حروف فارسی و نیم‌فاصله انجام می‌شود.
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-[var(--reader-text)]">
                عبارت «{query.trim()}» یافت نشد
              </p>
              <p className="mt-1.5 text-xs text-[var(--reader-text-muted)]">
                واژه دیگری مانند «غیرمنقول»، «حق انتفاع»، «تملک» یا «مباحات» را امتحان کنید.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {results.map(({ section, matches }) => {
                const primaryMatch = matches[0];
                const extraMatches = matches.slice(1, 3);

                return (
                  <li
                    key={section.id}
                    className="overflow-hidden rounded-2xl border border-[var(--reader-border)] bg-[var(--reader-bg)] transition-colors hover:border-[var(--reader-accent)]/50"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onSelectResult(section, primaryMatch.wordId, query.trim())
                      }
                      className="block w-full px-4 py-3.5 text-right transition-colors hover:bg-[var(--reader-surface-subtle)]/70"
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5 text-xs persian-nums">
                          <span className="font-bold text-[var(--reader-accent)]">
                            {section.label}
                          </span>
                          <span
                            aria-hidden="true"
                            className="text-[var(--reader-text-muted)] opacity-50"
                          >
                            ·
                          </span>
                          <span className="text-[var(--reader-text-muted)]">
                            {formatPersianTime(primaryMatch.startTime)}
                          </span>
                          {matches.length > 1 && (
                            <>
                              <span
                                aria-hidden="true"
                                className="text-[var(--reader-text-muted)] opacity-50"
                              >
                                ·
                              </span>
                              <span className="text-[11px] font-medium text-[var(--reader-text-muted)]">
                                {toPersianDigits(matches.length)} مورد
                              </span>
                            </>
                          )}
                        </div>

                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--reader-accent)]">
                          <Play className="h-3 w-3 fill-current" />
                          <span>پرش و پخش</span>
                          <ArrowUpLeft className="h-3.5 w-3.5" />
                        </span>
                      </div>

                      {renderSnippet(section, primaryMatch)}
                    </button>

                    {extraMatches.length > 0 && (
                      <div className="border-t border-[var(--reader-border)]/70 bg-[var(--reader-surface)]/50 px-4 py-2">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                          <span className="text-[11px] text-[var(--reader-text-muted)]">
                            موارد دیگر در این ماده:
                          </span>
                          {extraMatches.map((m, idx) => (
                            <button
                              key={m.wordId}
                              type="button"
                              onClick={() =>
                                onSelectResult(section, m.wordId, query.trim())
                              }
                              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[var(--reader-accent)] hover:bg-[var(--reader-accent-soft)] persian-nums"
                            >
                              <Play className="h-2.5 w-2.5 fill-current" />
                              <span>
                                مورد {toPersianDigits(idx + 2)} ({formatPersianTime(m.startTime)})
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
