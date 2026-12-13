import React, { useRef, useState } from 'react';
import { Loader2, LocateFixed, Pause, Play } from 'lucide-react';
import {
  formatPersianTime,
  formatPlaybackRate,
  toPersianDigits,
} from '../utils/persian';

interface AudioPlayerBarProps {
  isPlaying: boolean;
  isBuffering: boolean;
  duration: number;
  playbackRate: number;
  autoFollow: boolean;
  progressFillRef: React.RefObject<HTMLDivElement | null>;
  progressThumbRef: React.RefObject<HTMLDivElement | null>;
  currentTimeRef: React.RefObject<HTMLSpanElement | null>;
  isScrubbingRef?: React.MutableRefObject<boolean>;
  onTogglePlay: () => void;
  onSeekTo: (timeSec: number) => void;
  onSkipBy: (deltaSec: number) => void;
  onCycleRate: () => void;
  onToggleAutoFollow: () => void;
}

const SkipBack15Icon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M6.22 10.05A9.5 9.5 0 1 0 14 6"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
    <path
      d="M16.2 3.4 13.3 6l2.9 2.6"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <text
      x="14"
      y="16.2"
      textAnchor="middle"
      dominantBaseline="central"
      fill="currentColor"
      fontSize="9"
      fontWeight="700"
      style={{ fontFamily: 'inherit' }}
    >
      {toPersianDigits(15)}
    </text>
  </svg>
);

const SkipForward15Icon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M21.78 10.05A9.5 9.5 0 1 1 14 6"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
    <path
      d="M11.8 3.4 14.7 6l-2.9 2.6"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <text
      x="14"
      y="16.2"
      textAnchor="middle"
      dominantBaseline="central"
      fill="currentColor"
      fontSize="9"
      fontWeight="700"
      style={{ fontFamily: 'inherit' }}
    >
      {toPersianDigits(15)}
    </text>
  </svg>
);

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  isPlaying,
  isBuffering,
  duration,
  playbackRate,
  autoFollow,
  progressFillRef,
  progressThumbRef,
  currentTimeRef,
  isScrubbingRef,
  onTogglePlay,
  onSeekTo,
  onSkipBy,
  onCycleRate,
  onToggleAutoFollow,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const computeTimeFromClientX = (clientX: number): number => {
    const track = trackRef.current;
    if (!track || duration <= 0) return 0;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return ratio * duration;
  };

  const applyVisualRatio = (timeSec: number) => {
    const ratio = duration > 0 ? Math.max(0, Math.min(1, timeSec / duration)) : 0;
    if (progressFillRef.current) {
      progressFillRef.current.style.transform = `scaleX(${ratio})`;
    }
    if (progressThumbRef.current) {
      progressThumbRef.current.style.left = `${ratio * 100}%`;
    }
    if (currentTimeRef.current) {
      currentTimeRef.current.textContent = formatPersianTime(timeSec);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
    isDraggingRef.current = true;
    if (isScrubbingRef) isScrubbingRef.current = true;
    setIsDragging(true);

    const t = computeTimeFromClientX(e.clientX);
    applyVisualRatio(t);
    onSeekTo(t);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || duration <= 0) return;
    e.preventDefault();
    const t = computeTimeFromClientX(e.clientX);
    applyVisualRatio(t);
    onSeekTo(t);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (isScrubbingRef) isScrubbingRef.current = false;
    setIsDragging(false);

    const t = computeTimeFromClientX(e.clientX);
    applyVisualRatio(t);
    onSeekTo(t);

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore if capture already released
    }
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSkipBy(5);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSkipBy(-5);
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--reader-border)] bg-[var(--reader-surface)]/92 backdrop-blur-xl pb-safe">
      <div className="mx-auto max-w-3xl px-4 pt-1.5 sm:px-6">
        {/* Scrub Bar */}
        <div className="flex items-center gap-3" dir="ltr">
          <span
            ref={currentTimeRef}
            className="w-10 text-left text-[11px] font-medium text-[var(--reader-text-muted)] persian-nums select-none"
          >
            ۰۰:۰۰
          </span>

          <div
            ref={trackRef}
            role="slider"
            aria-label="نوار زمان صوت"
            aria-valuemin={0}
            aria-valuemax={Math.floor(duration)}
            tabIndex={0}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onKeyDown={handleSliderKeyDown}
            className="group relative flex h-7 flex-1 cursor-pointer touch-none items-center select-none"
          >
            <div className="relative h-1 w-full overflow-hidden rounded-full bg-[var(--reader-surface-subtle)] transition-[height] group-hover:h-1.5">
              <div
                ref={progressFillRef}
                className="h-full w-full origin-left rounded-full bg-[var(--reader-accent)] will-change-transform"
                style={{ transform: 'scaleX(0)' }}
              />
            </div>
            <div
              ref={progressThumbRef}
              className={`pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--reader-accent)] ring-2 ring-[var(--reader-surface)] transition-transform ${
                isDragging ? 'scale-125' : 'scale-100 group-hover:scale-110'
              }`}
              style={{ left: '0%' }}
            />
          </div>

          <span className="w-10 text-right text-[11px] font-medium text-[var(--reader-text-muted)] persian-nums select-none">
            {formatPersianTime(duration)}
          </span>
        </div>

        {/* Minimal Balanced Transport Controls — locked 3-column grid so center never shifts */}
        <div className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center pb-1.5">
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={onCycleRate}
              aria-label={`سرعت پخش ${formatPlaybackRate(playbackRate)}`}
              className="flex h-11 w-14 items-center justify-center rounded-xl text-xs font-semibold text-[var(--reader-text-muted)] transition-colors hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)] active:scale-95 persian-nums whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              {formatPlaybackRate(playbackRate)}
            </button>
          </div>

          <div
            data-tour="player-transport"
            className="flex items-center gap-3 sm:gap-5"
            dir="ltr"
          >
            <button
              type="button"
              onClick={() => onSkipBy(-15)}
              aria-label="۱۵ ثانیه به عقب"
              className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--reader-text)] transition-colors hover:bg-[var(--reader-surface-subtle)] active:scale-90 focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              <SkipBack15Icon className="h-7 w-7" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'توقف پخش' : 'شروع پخش'}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--reader-accent)] text-white shadow-sm shadow-black/15 transition-transform hover:brightness-110 active:scale-95 dark:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)]"
            >
              {isBuffering ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <Play className="h-5 w-5 fill-current translate-x-[1.5px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSkipBy(15)}
              aria-label="۱۵ ثانیه به جلو"
              className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--reader-text)] transition-colors hover:bg-[var(--reader-surface-subtle)] active:scale-90 focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              <SkipForward15Icon className="h-7 w-7" />
            </button>
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              data-tour="autofollow-btn"
              onClick={onToggleAutoFollow}
              aria-pressed={autoFollow}
              aria-label={
                autoFollow
                  ? 'غیرفعال کردن پیگیری خودکار متن'
                  : 'فعال کردن پیگیری خودکار متن'
              }
              className={`flex h-11 items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)] ${
                autoFollow
                  ? 'bg-[var(--reader-accent-soft)] text-[var(--reader-accent)]'
                  : 'text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)]'
              }`}
            >
              <LocateFixed className="h-4 w-4 shrink-0" />
              <span>پیگیری</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
