import React, { useRef, useState } from 'react';
import {
  Loader2,
  LocateFixed,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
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

        {/* Minimal Balanced Transport Controls */}
        <div className="mt-0.5 flex items-center justify-between pb-1">
          <button
            type="button"
            onClick={onCycleRate}
            aria-label={`سرعت پخش ${formatPlaybackRate(playbackRate)}`}
            className="flex h-11 min-w-[44px] items-center justify-center rounded-xl px-2 text-xs font-semibold text-[var(--reader-text-muted)] transition-colors hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)] active:scale-95 persian-nums whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
          >
            {formatPlaybackRate(playbackRate)}
          </button>

          <div className="flex items-center gap-2" dir="ltr">
            <button
              type="button"
              onClick={() => onSkipBy(-15)}
              aria-label="۱۵ ثانیه به عقب"
              className="relative flex h-11 w-11 items-center justify-center rounded-xl text-[var(--reader-text)] transition-colors hover:bg-[var(--reader-surface-subtle)] active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              <RotateCcw className="h-[21px] w-[21px] stroke-[1.8]" />
              <span className="pointer-events-none absolute mt-0.5 text-[9px] font-bold persian-nums">
                {toPersianDigits(15)}
              </span>
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'توقف پخش' : 'شروع پخش'}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--reader-accent)] text-white transition-transform hover:brightness-110 active:scale-95 dark:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)]"
            >
              {isBuffering ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <Play className="h-5 w-5 fill-current translate-x-[1px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSkipBy(15)}
              aria-label="۱۵ ثانیه به جلو"
              className="relative flex h-11 w-11 items-center justify-center rounded-xl text-[var(--reader-text)] transition-colors hover:bg-[var(--reader-surface-subtle)] active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              <RotateCw className="h-[21px] w-[21px] stroke-[1.8]" />
              <span className="pointer-events-none absolute mt-0.5 text-[9px] font-bold persian-nums">
                {toPersianDigits(15)}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleAutoFollow}
            aria-pressed={autoFollow}
            aria-label={
              autoFollow
                ? 'غیرفعال کردن پیگیری خودکار متن'
                : 'فعال کردن پیگیری خودکار متن'
            }
            title={autoFollow ? 'پیگیری خودکار فعال' : 'پیگیری خودکار خاموش'}
            className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)] ${
              autoFollow
                ? 'bg-[var(--reader-accent-soft)] text-[var(--reader-accent)]'
                : 'text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)]'
            }`}
          >
            <LocateFixed className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>
    </div>
  );
};
