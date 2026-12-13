import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { toPersianDigits } from '../utils/persian';

interface WelcomeGuideProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: number;
}

interface TourStepConfig {
  id: string;
  title: string;
  description: (targetText: string | null) => string;
  paddingX: number;
  paddingY: number;
  radius: number;
  isInlineWord?: boolean;
  findTarget: (safeTop: number, safeBottom: number) => HTMLElement | null;
}

function getSafeReadingBounds(): { safeTop: number; safeBottom: number } {
  const header = document.querySelector<HTMLElement>('header');
  const headerBottom = header ? header.getBoundingClientRect().bottom : 56;
  const playerTransport = document.querySelector<HTMLElement>(
    '[data-tour="player-transport"]'
  );
  const playerBar = playerTransport?.closest<HTMLElement>('.fixed');
  const playerTop = playerBar
    ? playerBar.getBoundingClientRect().top
    : window.innerHeight - 108;

  return {
    safeTop: Math.max(56, headerBottom) + 16,
    safeBottom: Math.max(200, playerTop - 16),
  };
}

function getTightRect(el: HTMLElement, isInlineWord?: boolean): DOMRect {
  if (isInlineWord) {
    const rects = el.getClientRects();
    if (rects.length > 0 && rects[0].width > 0) {
      return rects[0];
    }
  }
  return el.getBoundingClientRect();
}

function pickVisibleWord(
  selector: string,
  safeTop: number,
  safeBottom: number,
  preferUpperBand: boolean
): HTMLElement | null {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
  if (nodes.length === 0) return null;

  const upperLimit = Math.min(safeBottom - 40, window.innerHeight * 0.44);

  // 1. Prefer a word cleanly visible in the upper reading band (leaves plenty of room below for card)
  if (preferUpperBand && upperLimit > safeTop + 20) {
    for (const el of nodes) {
      const r = getTightRect(el, true);
      if (r.width >= 26 && r.top >= safeTop + 8 && r.bottom <= upperLimit) {
        return el;
      }
    }
  }

  // 2. Otherwise pick any word cleanly visible anywhere inside the safe reading zone
  for (const el of nodes) {
    const r = getTightRect(el, true);
    if (r.width >= 22 && r.top >= safeTop + 6 && r.bottom <= safeBottom - 6) {
      return el;
    }
  }

  // 3. Fallback to first matching word in document (will be scrolled into view synchronously)
  return nodes[0] ?? null;
}

const TOUR_STEPS: TourStepConfig[] = [
  {
    id: 'tap-word',
    title: 'پخش از هر کلمه',
    description: () =>
      'روی هر کلمه از متن ضربه بزنید تا صدا دقیقاً از همان لحظه شروع شود و همگام پیش برود.',
    paddingX: 6,
    paddingY: 3,
    radius: 8,
    isInlineWord: true,
    findTarget: (safeTop, safeBottom) =>
      pickVisibleWord(
        '.word-token:not(.word-heading):not(.word-glossary)',
        safeTop,
        safeBottom,
        true
      ),
  },
  {
    id: 'glossary-word',
    title: 'معنی اصطلاحات حقوقی',
    description: (wordText) =>
      wordText
        ? `واژه‌های خط‌چین‌شده مانند «${wordText}» تعریف ساده دارند؛ با لمس آن‌ها معنی‌شان باز می‌شود.`
        : 'کلمات دارای خط‌چین، تعریف ساده دارند؛ با لمس آن‌ها معنی‌شان باز می‌شود.',
    paddingX: 6,
    paddingY: 3,
    radius: 8,
    isInlineWord: true,
    findTarget: (safeTop, safeBottom) =>
      pickVisibleWord('.word-token.word-glossary', safeTop, safeBottom, false),
  },
  {
    id: 'search',
    title: 'جست‌وجو در مواد',
    description: () =>
      'با این دکمه می‌توانید هر واژه یا شماره ماده را سریع پیدا کنید و بین تمام نتایج جابه‌جا شوید.',
    paddingX: 4,
    paddingY: 4,
    radius: 12,
    findTarget: () =>
      document.querySelector<HTMLElement>('[data-tour="search-btn"]'),
  },
  {
    id: 'transport',
    title: 'کنترل پخش و سرعت',
    description: () =>
      'پخش را شروع یا متوقف کنید، ۱۵ ثانیه عقب و جلو بروید و از کنار آن سرعت خوانش را تغییر دهید.',
    paddingX: 8,
    paddingY: 5,
    radius: 28,
    findTarget: () =>
      document.querySelector<HTMLElement>('[data-tour="player-transport"]'),
  },
  {
    id: 'autofollow',
    title: 'پیگیری خودکار متن',
    description: () =>
      'وقتی «پیگیری» فعال باشد، صفحه به‌صورت خودکار همراه با صدای گوینده اسکرول می‌شود.',
    paddingX: 5,
    paddingY: 4,
    radius: 12,
    findTarget: () =>
      document.querySelector<HTMLElement>('[data-tour="autofollow-btn"]'),
  },
];

export const WelcomeGuide: React.FC<WelcomeGuideProps> = ({
  isOpen,
  onClose,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [spot, setSpot] = useState<SpotlightRect | null>(null);
  const [targetWordText, setTargetWordText] = useState<string | null>(null);
  const [hasMountedSpot, setHasMountedSpot] = useState(false);
  const [cardHeight, setCardHeight] = useState(190);

  const activeElRef = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  // Reset when opened/closed
  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
      setHasMountedSpot(false);
    } else {
      activeElRef.current = null;
      setSpot(null);
    }
  }, [isOpen]);

  const computeSpotFromElement = useCallback(
    (el: HTMLElement | null, cfg: TourStepConfig): SpotlightRect | null => {
      if (!el) return null;
      const r = getTightRect(el, cfg.isInlineWord);
      if (r.width <= 0 || r.height <= 0) return null;
      if (r.bottom <= 0 || r.top >= window.innerHeight) return null;

      return {
        top: r.top - cfg.paddingY,
        left: r.left - cfg.paddingX,
        width: r.width + cfg.paddingX * 2,
        height: r.height + cfg.paddingY * 2,
        radius: cfg.radius,
      };
    },
    []
  );

  // Locate target for current step, scroll synchronously if offscreen, then lock target ref
  useLayoutEffect(() => {
    if (!isOpen) return;

    const { safeTop, safeBottom } = getSafeReadingBounds();
    const el = step.findTarget(safeTop, safeBottom);
    activeElRef.current = el;

    if (el && step.isInlineWord) {
      const r = getTightRect(el, true);
      // If target word is behind sticky header or below bottom player, scroll instantly so geometry is 100% exact
      if (r.top < safeTop || r.bottom > safeBottom) {
        const desiredViewportTop = safeTop + 36;
        const targetScrollY = Math.max(
          0,
          window.scrollY + r.top - desiredViewportTop
        );
        window.scrollTo({ top: targetScrollY, behavior: 'auto' });
      }
      const cleanText = el.textContent
        ?.trim()
        .replace(/^[.,،؛:؟?!«»()[\]]+|[.,،؛:؟?!«»()[\]]+$/g, '');
      setTargetWordText(cleanText || null);
    } else {
      setTargetWordText(null);
    }

    const nextSpot = computeSpotFromElement(el, step);
    setSpot(nextSpot);

    const raf = requestAnimationFrame(() => {
      setSpot(computeSpotFromElement(activeElRef.current, step));
      setHasMountedSpot(true);
    });

    const syncRect = () => {
      setSpot(computeSpotFromElement(activeElRef.current, step));
    };

    window.addEventListener('resize', syncRect);
    window.addEventListener('scroll', syncRect, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncRect);
      window.removeEventListener('scroll', syncRect);
    };
  }, [isOpen, step, computeSpotFromElement]);

  // Keep exact measured card height for pixel-accurate above/below placement
  useLayoutEffect(() => {
    if (!isOpen || !cardRef.current) return;
    const el = cardRef.current;
    const update = () => {
      const h = el.getBoundingClientRect().height;
      if (h > 0) setCardHeight(h);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isOpen, stepIndex]);

  // Keyboard navigation (RTL: ArrowLeft = next, ArrowRight = prev)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'Enter') {
        e.preventDefault();
        if (isLast) {
          onClose();
        } else {
          setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setStepIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isLast, onClose]);

  if (!isOpen) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const margin = 14;
  const gap = 14;
  const cardWidth = Math.min(328, vw - margin * 2);

  let cardTop = Math.max(margin, (vh - cardHeight) / 2);
  let cardLeft = (vw - cardWidth) / 2;
  let placement: 'below' | 'above' | 'center' = 'center';
  let arrowLeft = cardWidth / 2;

  if (spot) {
    const spotCenterX = spot.left + spot.width / 2;
    const spotBottom = spot.top + spot.height;
    const spaceBelow = vh - spotBottom - margin;
    const spaceAbove = spot.top - margin;

    if (spaceBelow >= cardHeight + gap) {
      placement = 'below';
      cardTop = spotBottom + gap;
    } else if (spaceAbove >= cardHeight + gap) {
      placement = 'above';
      cardTop = spot.top - cardHeight - gap;
    } else if (spaceBelow >= spaceAbove) {
      placement = 'below';
      cardTop = Math.min(vh - cardHeight - margin, spotBottom + gap);
    } else {
      placement = 'above';
      cardTop = Math.max(margin, spot.top - cardHeight - gap);
    }

    cardLeft = Math.max(
      margin,
      Math.min(vw - cardWidth - margin, spotCenterX - cardWidth / 2)
    );
    arrowLeft = Math.max(20, Math.min(cardWidth - 20, spotCenterX - cardLeft));
  }

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label={`راهنما — مرحله ${toPersianDigits(stepIndex + 1)} از ${toPersianDigits(TOUR_STEPS.length)}`}
    >
      {/* Click-outside scrim */}
      <div
        className="fixed inset-0"
        style={{
          backgroundColor: spot ? 'transparent' : 'rgba(0, 0, 0, 0.58)',
        }}
        onClick={onClose}
      />

      {/* Pixel-accurate spotlight cutout over the live UI element */}
      {spot && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed ring-2 ring-[var(--reader-accent)] ${
            hasMountedSpot
              ? 'transition-[top,left,width,height,border-radius] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)]'
              : ''
          }`}
          style={{
            top: spot.top,
            left: spot.left,
            width: spot.width,
            height: spot.height,
            borderRadius: spot.radius,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.62)',
          }}
        />
      )}

      {/* Floating Coach-Mark Card */}
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        className={`fixed rounded-2xl border border-[var(--reader-border)] bg-[var(--reader-surface)] p-4 shadow-2xl ${
          hasMountedSpot
            ? 'transition-[top,left] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)]'
            : ''
        }`}
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardWidth,
        }}
      >
        {/* Directional Pointer Arrow */}
        {spot && placement === 'below' && (
          <div
            aria-hidden="true"
            className="absolute -top-[7px] h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-t border-l border-[var(--reader-border)] bg-[var(--reader-surface)]"
            style={{ left: arrowLeft }}
          />
        )}
        {spot && placement === 'above' && (
          <div
            aria-hidden="true"
            className="absolute -bottom-[7px] h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-r border-b border-[var(--reader-border)] bg-[var(--reader-surface)]"
            style={{ left: arrowLeft }}
          />
        )}

        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[var(--reader-accent)] persian-nums">
            مرحله {toPersianDigits(stepIndex + 1)} از{' '}
            {toPersianDigits(TOUR_STEPS.length)}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن راهنما"
            className="-ml-1.5 flex h-8 w-8 items-center justify-center rounded-lg text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Title & Explanation */}
        <h3 className="mt-1 text-sm font-bold text-[var(--reader-text)]">
          {step.title}
        </h3>
        <p className="mt-1.5 text-xs leading-[1.9] text-[var(--reader-text-muted)]">
          {step.description(targetWordText)}
        </p>

        {/* Footer */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--reader-border)] pt-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {TOUR_STEPS.map((s, idx) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex
                    ? 'w-5 bg-[var(--reader-accent)]'
                    : 'w-1.5 bg-[var(--reader-border)]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="flex h-9 items-center gap-0.5 rounded-xl px-2.5 text-xs font-medium text-[var(--reader-text-muted)] transition-colors hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)] whitespace-nowrap"
              >
                <ChevronRight className="h-4 w-4" />
                <span>قبلی</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  onClose();
                } else {
                  setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
                }
              }}
              className="flex h-9 items-center gap-1 rounded-xl bg-[var(--reader-accent)] px-3.5 text-xs font-semibold text-white transition-transform hover:brightness-110 active:scale-95 dark:text-slate-950 whitespace-nowrap"
            >
              <span>{isLast ? 'شروع مطالعه' : 'بعدی'}</span>
              {!isLast && <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
