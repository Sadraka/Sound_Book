import React, { useMemo } from 'react';
import { X } from 'lucide-react';
import type { AudiobookSection } from '../types/audiobook';

interface TableOfContentsProps {
  sections: AudiobookSection[];
  activeSectionId: string;
  onSelectSection: (section: AudiobookSection) => void;
  onCloseMobile?: () => void;
  isMobileDrawer?: boolean;
}

export const TableOfContents: React.FC<TableOfContentsProps> = ({
  sections,
  activeSectionId,
  onSelectSection,
  onCloseMobile,
  isMobileDrawer = false,
}) => {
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

  return (
    <div className="flex h-full flex-col bg-[var(--reader-surface)]">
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

      <div className="ios-scroll flex-1 overflow-y-auto px-2 py-2 pb-28 lg:pb-24">
        <ul className="space-y-0.5">
          {sectionIndex.map(({ sec, preview }) => {
            const isActive = sec.id === activeSectionId;

            return (
              <li key={sec.id}>
                {sec.heading && (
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
                  <span className="text-xs font-semibold">{sec.label}</span>
                  <p className="mt-0.5 line-clamp-1 text-[11.5px] text-[var(--reader-text-muted)]">
                    {preview}
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};
