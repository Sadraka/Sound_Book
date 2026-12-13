import React from 'react';
import type { GlossaryEntry } from '../data/legalGlossary';
import type { AlignmentData, FontSizeKey } from '../types/audiobook';

interface ReaderCanvasProps {
  data: AlignmentData;
  fontSize: FontSizeKey;
  matchedWordIds: Set<number>;
  wordGlossaryMap: Map<number, GlossaryEntry>;
  containerRef: React.RefObject<HTMLDivElement | null>;
  onWordTap: (wordId: number) => void;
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
  matchedWordIds,
  wordGlossaryMap,
  containerRef,
  onWordTap,
}: ReaderCanvasProps) {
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
      className="mx-auto w-full max-w-[44rem] px-5 pt-6 pb-36 sm:px-8 sm:pt-10 sm:pb-40"
    >
      {/* Minimal Book Title Header */}
      <header className="mb-6 border-b border-[var(--reader-border)] pb-5 sm:mb-8 sm:pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--reader-text)] sm:text-3xl [text-wrap:balance]">
          {data.title}
        </h1>
        {data.subtitle && (
          <p className="mt-1.5 text-sm text-[var(--reader-text-muted)]">
            {data.subtitle}
          </p>
        )}
      </header>

      {/* Sections & Articles */}
      <div>
        {data.sections.map((section, sectionIdx) => (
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
              data-tour={sectionIdx === 0 ? 'reader-first-article' : undefined}
              className="scroll-mt-24 border-b border-[var(--reader-border)] py-5 last:border-b-0 sm:py-6"
            >
              <p
                className={`${FONT_SIZE_CLASSES[fontSize]} text-justify text-[var(--reader-text)] [word-spacing:0.04em]`}
              >
                {section.words.map((word) => {
                  const isSearchMatch = matchedWordIds.has(word.id);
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
        ))}
      </div>
    </div>
  );
});
