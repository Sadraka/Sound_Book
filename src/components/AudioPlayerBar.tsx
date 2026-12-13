import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  LocateFixed,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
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
  isMuted: boolean;
  activeSectionLabel: string;
  canPrevSection: boolean;
  canNextSection: boolean;
  progressFillRef: React.RefObject<HTMLDivElement | null>;
  progressThumbRef: React.RefObject<HTMLDivElement | null>;
  currentTimeRef: React.RefObject<HTMLSpanElement | null>;
  isScrubbingRef?: React.MutableRefObject<boolean>;
  onTogglePlay: () => void;
  onSeekTo: (timeSec: number) => void;
  onSkipBy: (deltaSec: number) => void;
  onCycleRate: () => void;
  onToggleAutoFollow: () => void;
  onToggleMute: () => void;
  onPrevSection: () => void;
  onNextSection: () => void;
}

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  isPlaying,
  isBuffering,
  duration,
  playbackRate,
  autoFollow,
  isMuted,
  activeSectionLabel,
  canPrevSection,
  canNextSection,
  progressFillRef,
  progressThumbRef,
  currentTimeRef,
  isScrubbingRef,
  onTogglePlay,
  onSeekTo,
  onSkipBy,
  onCycleRate,
  onToggleAutoFollow,
  onToggleMute,
  onPrevSection,
  onNextSection,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const latestScrubTimeRef = useRef(0);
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
    latestScrubTimeRef.current = t;
    applyVisualRatio(t);
    onSeekTo(t);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || duration <= 0) return;
    e.preventDefault();
    const t = computeTimeFromClientX(e.clientX);
    latestScrubTimeRef.current = t;
    applyVisualRatio(t);
    onSeekTo(t);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (isScrubbingRef) isScrubbingRef.current = false;
    setIsDragging(false);

    const t = computeTimeFromClientX(e.clientX);
    latestScrubTimeRef.current = t;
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
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--reader-border)] bg-[var(--reader-surface)]/92 backdrop-blur-xl pb-safe shadow-[0_-4px_24px_rgba(0,0,0,0.06)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.35)]">
      <div className="mx-auto max-w-5xl px-4 pt-2 sm:px-6">
        {/* Interactive Scrub Bar (LTR for native iOS/Android media scrubbing feel, Persian digits) */}
        <div className="flex items-center gap-3" dir="ltr">
          <span
            ref={currentTimeRef}
            className="w-11 text-left text-[11px] font-medium text-[var(--reader-text-muted)] persian-nums select-none"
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
            className="group relative flex h-8 flex-1 cursor-pointer touch-none items-center select-none"
          >
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[var(--reader-surface-subtle)] transition-[height] group-hover:h-2">
              <div
                ref={progressFillRef}
                className="h-full w-full origin-left rounded-full bg-[var(--reader-accent)] will-change-transform"
                style={{ transform: 'scaleX(0)' }}
              />
            </div>
            <div
              ref={progressThumbRef}
              className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--reader-accent)] ring-2 ring-[var(--reader-surface)] shadow-sm transition-transform ${
                isDragging ? 'scale-125' : 'scale-100 group-hover:scale-110'
              }`}
              style={{ left: '0%' }}
            />
          </div>

          <span className="w-11 text-right text-[11px] font-medium text-[var(--reader-text-muted)] persian-nums select-none">
            {formatPersianTime(duration)}
          </span>
        </div>

        {/* Transport Controls Row */}
        <div className="mt-1 flex items-center justify-between gap-2 pb-1">
          {/* Right side (RTL start): Playback Speed + Active Section indicator on Desktop */}
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              onClick={onCycleRate}
              aria-label={`سرعت پخش ${formatPlaybackRate(playbackRate)}`}
              className="flex h-11 min-w-[48px] items-center justify-center rounded-xl px-2.5 text-xs font-semibold text-[var(--reader-text)] transition-colors hover:bg-[var(--reader-surface-subtle)] active:scale-95 persian-nums whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              {formatPlaybackRate(playbackRate)}
            </button>

            <span className="hidden truncate text-xs text-[var(--reader-text-muted)] md:inline-block">
              {activeSectionLabel}
            </span>
          </div>

          {/* Center: Core Transport (LTR cluster: Rewind 15 / Play-Pause / Forward 15) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5" dir="ltr">
            <button
              type="button"
              onClick={onPrevSection}
              disabled={!canPrevSection}
              aria-label="ماده قبلی"
              title="ماده قبلی"
              className="hidden h-11 w-11 items-center justify-center rounded-xl text-[var(--reader-text-muted)] transition-colors hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)] disabled:opacity-30 sm:flex focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => onSkipBy(-15)}
              aria-label="۱۵ ثانیه به عقب"
              title="۱۵ ثانیه به عقب"
              className="relative flex h-11 w-11 items-center justify-center rounded-xl text-[var(--reader-text)] transition-colors hover:bg-[var(--reader-surface-subtle)] active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              <RotateCcw className="h-[22px] w-[22px] stroke-[1.8]" />
              <span className="pointer-events-none absolute text-[9px] font-bold mt-0.5 persian-nums">
                {toPersianDigits(15)}
              </span>
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'توقف پخش' : 'شروع پخش'}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--reader-accent)] text-white shadow-md shadow-black/15 transition-transform hover:brightness-110 active:scale-95 dark:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)]"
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
              title="۱۵ ثانیه به جلو"
              className="relative flex h-11 w-11 items-center justify-center rounded-xl text-[var(--reader-text)] transition-colors hover:bg-[var(--reader-surface-subtle)] active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              <RotateCw className="h-[22px] w-[22px] stroke-[1.8]" />
              <span className="pointer-events-none absolute text-[9px] font-bold mt-0.5 persian-nums">
                {toPersianDigits(15)}
              </span>
            </button>

            <button
              type="button"
              onClick={onNextSection}
              disabled={!canNextSection}
              aria-label="ماده بعدی"
              title="ماده بعدی"
              className="hidden h-11 w-11 items-center justify-center rounded-xl text-[var(--reader-text-muted)] transition-colors hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)] disabled:opacity-30 sm:flex focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {/* Left side (RTL end): Auto-Follow Lock & Mute (Desktop) */}
          <div className="flex flex-1 items-center justify-end gap-1">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'وصل صدا' : 'بی‌صدا'}
              title={isMuted ? 'وصل صدا' : 'بی‌صدا'}
              className="hidden h-11 w-11 items-center justify-center rounded-xl text-[var(--reader-text-muted)] transition-colors hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)] md:flex focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              {isMuted ? (
                <VolumeX className="h-[19px] w-[19px]" />
              ) : (
                <Volume2 className="h-[19px] w-[19px]" />
              )}
            </button>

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
              className={`flex h-11 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)] ${
                autoFollow
                  ? 'bg-[var(--reader-accent-soft)] text-[var(--reader-accent)]'
                  : 'text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)]'
              }`}
            >
              <LocateFixed className="h-4 w-4" />
              <span className="hidden sm:inline">پیگیری</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
