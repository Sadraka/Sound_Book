import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  BookMarked,
  History,
  List,
  Moon,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { GlossaryPopover } from './components/GlossaryPopover';
import { ReaderCanvas } from './components/ReaderCanvas';
import { SearchModal } from './components/SearchModal';
import { SettingsSheet, type SettingsTab } from './components/SettingsSheet';
import { TableOfContents } from './components/TableOfContents';
import {
  createSynthesizedFallbackWavUrl,
  FALLBACK_ALIGNMENT,
} from './data/fallbackSample';
import {
  DEFAULT_LEGAL_GLOSSARY,
  type GlossaryEntry,
} from './data/legalGlossary';
import type {
  AlignmentData,
  AudiobookSection,
  FlattenedWord,
  FontSizeKey,
  ReaderPreferences,
  ReaderTheme,
} from './types/audiobook';
import {
  findActiveWordIndex,
  findSectionIndexByTime,
  flattenAlignment,
} from './utils/binarySearch';
import {
  buildWordGlossaryMap,
  normalizeGlossaryKey,
} from './utils/glossary';
import {
  formatPersianTime,
  formatSyncOffset,
  toPersianDigits,
} from './utils/persian';

const STORAGE_PREFS_KEY = 'persian-audiobook-prefs-v1';
const STORAGE_BOOKMARKS_KEY = 'persian-audiobook-bookmarks-v1';
const STORAGE_POSITION_KEY = 'persian-audiobook-position-v1';
const STORAGE_GLOSSARY_KEY = 'persian-audiobook-glossary-v1';

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2];

interface ActiveGlossaryState {
  entry: GlossaryEntry;
  wordId: number;
  sectionLabel: string;
  wordStartTime: number;
}

const DEFAULT_PREFS: ReaderPreferences = {
  theme: 'light',
  fontSize: 'md',
  playbackRate: 1,
  syncOffsetMs: 0,
  autoFollow: true,
};

function loadPreferences(): ReaderPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ReaderPreferences>;
    return {
      theme:
        parsed.theme === 'light' || parsed.theme === 'sepia' || parsed.theme === 'dark'
          ? parsed.theme
          : DEFAULT_PREFS.theme,
      fontSize:
        parsed.fontSize === 'sm' ||
        parsed.fontSize === 'md' ||
        parsed.fontSize === 'lg' ||
        parsed.fontSize === 'xl'
          ? parsed.fontSize
          : DEFAULT_PREFS.fontSize,
      playbackRate:
        typeof parsed.playbackRate === 'number' &&
        PLAYBACK_RATES.includes(parsed.playbackRate)
          ? parsed.playbackRate
          : DEFAULT_PREFS.playbackRate,
      syncOffsetMs:
        typeof parsed.syncOffsetMs === 'number' &&
        parsed.syncOffsetMs >= -500 &&
        parsed.syncOffsetMs <= 500
          ? parsed.syncOffsetMs
          : 0,
      autoFollow:
        typeof parsed.autoFollow === 'boolean' ? parsed.autoFollow : true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function loadBookmarks(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_BOOKMARKS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((item) => typeof item === 'string'));
    }
    return new Set();
  } catch {
    return new Set();
  }
}

function loadGlossary(): GlossaryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_GLOSSARY_KEY);
    if (!raw) return DEFAULT_LEGAL_GLOSSARY;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const valid = parsed.filter(
        (item): item is GlossaryEntry =>
          item &&
          typeof item === 'object' &&
          typeof (item as GlossaryEntry).term === 'string' &&
          typeof (item as GlossaryEntry).definition === 'string'
      );
      if (valid.length > 0) return valid;
    }
    return DEFAULT_LEGAL_GLOSSARY;
  } catch {
    return DEFAULT_LEGAL_GLOSSARY;
  }
}

function isValidAlignmentData(payload: unknown): payload is AlignmentData {
  if (!payload || typeof payload !== 'object') return false;
  const obj = payload as Record<string, unknown>;
  if (typeof obj.title !== 'string' || !Array.isArray(obj.sections)) return false;
  if (obj.sections.length === 0) return false;
  const first = obj.sections[0] as Record<string, unknown>;
  return typeof first.id === 'string' && Array.isArray(first.words);
}

function inferAlignmentDuration(data: AlignmentData): number {
  if (typeof data.duration === 'number' && Number.isFinite(data.duration) && data.duration > 0) {
    return data.duration;
  }
  for (let i = data.sections.length - 1; i >= 0; i--) {
    const words = data.sections[i].words;
    if (words.length > 0) {
      const last = words[words.length - 1];
      if (Number.isFinite(last.end) && last.end > 0) return last.end;
      if (Number.isFinite(last.start) && last.start > 0) return last.start;
    }
  }
  return 0;
}

function resolvePublicAssetUrl(path: string): string {
  if (
    !path ||
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('blob:') ||
    path.startsWith('data:')
  ) {
    return path;
  }
  const cleanPath = path.replace(/^\/+/, '');
  const base = import.meta.env.BASE_URL || './';
  return `${base.endsWith('/') ? base : `${base}/`}${cleanPath}`;
}

export default function App() {
  const [alignment, setAlignment] = useState<AlignmentData | null>(null);
  const [audioUrl, setAudioUrl] = useState<string>(() =>
    resolvePublicAssetUrl('audio.mp3')
  );
  const [isUsingFallback, setIsUsingFallback] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [customSourceLabel, setCustomSourceLabel] = useState<string | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(true);

  const [prefs, setPrefs] = useState<ReaderPreferences>(loadPreferences);
  const [bookmarks, setBookmarks] = useState<Set<string>>(loadBookmarks);
  const [glossary, setGlossary] = useState<GlossaryEntry[]>(loadGlossary);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [duration, setDuration] = useState<number>(0);
  const [activeSectionId, setActiveSectionId] = useState<string>('article-1');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] =
    useState<SettingsTab>('reading');
  const [editingGlossaryTerm, setEditingGlossaryTerm] = useState<string | null>(
    null
  );
  const [activeGlossaryPopup, setActiveGlossaryPopup] =
    useState<ActiveGlossaryState | null>(null);
  const [resumeToastTime, setResumeToastTime] = useState<number | null>(null);
  const [showReturnToActive, setShowReturnToActive] = useState(false);

  // DOM & 60fps Engine Refs
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const readerContainerRef = useRef<HTMLDivElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const progressThumbRef = useRef<HTMLDivElement | null>(null);
  const currentTimeRef = useRef<HTMLSpanElement | null>(null);
  const fallbackBlobUrlRef = useRef<string | null>(null);
  const customAudioBlobUrlRef = useRef<string | null>(null);

  // O(1) span cache and mutable sync loop state (zero React re-renders at 60fps)
  const wordSpanMapRef = useRef<Map<number, HTMLElement>>(new Map());
  const flattenedWordsRef = useRef<FlattenedWord[]>([]);
  const wordByIdRef = useRef<Map<number, FlattenedWord>>(new Map());
  const wordGlossaryMapRef = useRef<Map<number, GlossaryEntry>>(new Map());
  const sectionsRef = useRef<AudiobookSection[]>([]);
  const durationRef = useRef<number>(0);

  const rafIdRef = useRef<number | null>(null);
  const lastActiveWordIdRef = useRef<number>(-1);
  const lastActiveElRef = useRef<HTMLElement | null>(null);
  const lastSectionIdRef = useRef<string>('article-1');
  const lastDisplayedSecondRef = useRef<number>(-1);
  const lastSavedTimeRef = useRef<number>(0);
  const hasRestoredPositionRef = useRef<boolean>(false);
  const audioMetadataReadyRef = useRef<boolean>(false);
  const isUsingFallbackRef = useRef<boolean>(false);
  const customSourceLabelRef = useRef<string | null>(null);
  const resumeToastTimerRef = useRef<number | null>(null);

  const syncOffsetMsRef = useRef<number>(prefs.syncOffsetMs);
  const autoFollowRef = useRef<boolean>(prefs.autoFollow);
  const userScrolledAwayRef = useRef<boolean>(false);
  const programmaticScrollUntilRef = useRef<number>(0);
  const pendingSeekRef = useRef<number | null>(null);
  const isScrubbingRef = useRef<boolean>(false);

  // Sync preference refs
  useEffect(() => {
    syncOffsetMsRef.current = prefs.syncOffsetMs;
    autoFollowRef.current = prefs.autoFollow;
    if (prefs.autoFollow) {
      userScrolledAwayRef.current = false;
      setShowReturnToActive(false);
    }
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage quota errors
    }
  }, [prefs]);

  // Apply playback rate to <audio>
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = prefs.playbackRate;
    }
  }, [prefs.playbackRate]);

  // Apply reading theme to <html> + Safari theme-color meta tag
  useEffect(() => {
    const html = document.documentElement;
    html.classList.remove('dark', 'theme-sepia');
    let metaColor = '#FAF9F6';

    if (prefs.theme === 'dark') {
      html.classList.add('dark');
      metaColor = '#0F1115';
    } else if (prefs.theme === 'sepia') {
      html.classList.add('theme-sepia');
      metaColor = '#F5EFE4';
    }

    const themeMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]'
    );
    if (themeMeta) {
      themeMeta.content = metaColor;
    }
  }, [prefs.theme]);

  // Persist bookmarks
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_BOOKMARKS_KEY,
        JSON.stringify(Array.from(bookmarks))
      );
    } catch {
      // ignore
    }
  }, [bookmarks]);

  // Load alignment.json on startup with graceful fallback
  const loadDefaultAlignment = useCallback(async () => {
    setIsLoadingData(true);
    try {
      const res = await fetch(resolvePublicAssetUrl('alignment.json'), {
        cache: 'no-cache',
      });
      if (!res.ok) throw new Error('alignment.json not found');
      const json: unknown = await res.json();
      if (!isValidAlignmentData(json)) {
        throw new Error('Invalid alignment.json schema');
      }
      setAlignment(json);
      setAudioUrl(resolvePublicAssetUrl(json.audioUrl || 'audio.mp3'));
      const liveAudioDur =
        audioRef.current &&
        Number.isFinite(audioRef.current.duration) &&
        audioRef.current.duration > 0
          ? audioRef.current.duration
          : 0;
      const resolvedDur = liveAudioDur || inferAlignmentDuration(json);
      if (resolvedDur > 0) {
        setDuration(resolvedDur);
        durationRef.current = resolvedDur;
      }
      setActiveSectionId(json.sections[0]?.id ?? 'article-1');
      lastSectionIdRef.current = json.sections[0]?.id ?? 'article-1';
      setIsUsingFallback(false);
      setFallbackNotice(null);
      setCustomSourceLabel(null);
    } catch {
      setAlignment(FALLBACK_ALIGNMENT);
      setAudioUrl(resolvePublicAssetUrl(FALLBACK_ALIGNMENT.audioUrl));
      setDuration(FALLBACK_ALIGNMENT.duration || 42);
      durationRef.current = FALLBACK_ALIGNMENT.duration || 42;
      setActiveSectionId(FALLBACK_ALIGNMENT.sections[0].id);
      lastSectionIdRef.current = FALLBACK_ALIGNMENT.sections[0].id;
      setIsUsingFallback(true);
      setFallbackNotice(
        'فایل alignment.json یافت نشد؛ نسخه نمونه مواد ۱ تا ۳ بارگذاری شد.'
      );
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    void loadDefaultAlignment();
    return () => {
      if (fallbackBlobUrlRef.current) {
        URL.revokeObjectURL(fallbackBlobUrlRef.current);
      }
      if (customAudioBlobUrlRef.current) {
        URL.revokeObjectURL(customAudioBlobUrlRef.current);
      }
    };
  }, [loadDefaultAlignment]);

  // Keep source flags mirrored in refs for safe persistence/unload handlers
  useEffect(() => {
    isUsingFallbackRef.current = isUsingFallback;
    customSourceLabelRef.current = customSourceLabel;
  }, [isUsingFallback, customSourceLabel]);

  // Persist current playback position safely
  const persistPlaybackPosition = useCallback((timeSec: number) => {
    if (
      !Number.isFinite(timeSec) ||
      timeSec < 0 ||
      isUsingFallbackRef.current ||
      customSourceLabelRef.current
    ) {
      return;
    }
    lastSavedTimeRef.current = timeSec;
    try {
      localStorage.setItem(STORAGE_POSITION_KEY, timeSec.toFixed(2));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  // Flatten timeline when alignment changes
  const { words: flattenedWords, wordById } = useMemo(() => {
    if (!alignment) {
      return {
        words: [] as FlattenedWord[],
        wordById: new Map<number, FlattenedWord>(),
      };
    }
    return flattenAlignment(alignment);
  }, [alignment]);

  // Precompute wordId -> GlossaryEntry map (only updates when alignment or glossary changes)
  const wordGlossaryMap = useMemo(
    () => buildWordGlossaryMap(alignment, glossary),
    [alignment, glossary]
  );

  useEffect(() => {
    flattenedWordsRef.current = flattenedWords;
    wordByIdRef.current = wordById;
    wordGlossaryMapRef.current = wordGlossaryMap;
    sectionsRef.current = alignment?.sections ?? [];
  }, [flattenedWords, wordById, wordGlossaryMap, alignment]);

  // Build O(1) DOM span cache whenever alignment mounts/updates
  useEffect(() => {
    if (!alignment || !readerContainerRef.current) return;
    const map = new Map<number, HTMLElement>();
    const nodes =
      readerContainerRef.current.querySelectorAll<HTMLElement>('[data-word-id]');
    nodes.forEach((node) => {
      const id = Number(node.dataset.wordId);
      if (Number.isFinite(id)) {
        map.set(id, node);
      }
    });
    wordSpanMapRef.current = map;
    lastActiveWordIdRef.current = -1;
    lastActiveElRef.current = null;
  }, [alignment]);

  // Scroll an active word element smoothly into the comfortable upper-middle reading band
  const scrollElementIntoReadingBand = useCallback(
    (el: HTMLElement, force = false) => {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const topSafe = vh * 0.2;
      const bottomSafe = vh * 0.6;

      if (!force && rect.top >= topSafe && rect.bottom <= bottomSafe) {
        return;
      }

      const targetTop = Math.max(0, window.scrollY + rect.top - vh * 0.34);
      const prefersReduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      programmaticScrollUntilRef.current = performance.now() + 650;
      window.scrollTo({
        top: targetTop,
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
    },
    []
  );

  // Update DOM progress bar & active karaoke word with zero React re-renders
  const syncUiToTime = useCallback(
    (rawTime: number, allowAutoScroll: boolean) => {
      const totalDur = durationRef.current;

      // 1. Update progress bar fill & thumb via GPU transform (60fps)
      if (totalDur > 0) {
        const ratio = Math.max(0, Math.min(1, rawTime / totalDur));
        if (progressFillRef.current) {
          progressFillRef.current.style.transform = `scaleX(${ratio})`;
        }
        if (progressThumbRef.current) {
          progressThumbRef.current.style.left = `${ratio * 100}%`;
        }
      }

      // 2. Update Persian current time string only when whole second changes
      const wholeSec = Math.floor(Math.max(0, rawTime));
      if (wholeSec !== lastDisplayedSecondRef.current) {
        lastDisplayedSecondRef.current = wholeSec;
        if (currentTimeRef.current) {
          currentTimeRef.current.textContent = formatPersianTime(wholeSec);
        }
      }

      // Persist playback position throttled every 2 seconds
      if (Math.abs(rawTime - lastSavedTimeRef.current) >= 2) {
        persistPlaybackPosition(rawTime);
      }

      // 3. O(log n) binary search for active word with sync offset
      const effectiveTime = Math.max(
        0,
        rawTime + syncOffsetMsRef.current / 1000
      );
      const words = flattenedWordsRef.current;
      const idx = findActiveWordIndex(words, effectiveTime);
      const nextWordId = idx >= 0 ? words[idx].id : -1;

      if (nextWordId !== lastActiveWordIdRef.current) {
        if (lastActiveElRef.current) {
          lastActiveElRef.current.classList.remove('word-active');
        }

        if (nextWordId >= 0) {
          const nextEl = wordSpanMapRef.current.get(nextWordId) ?? null;
          if (nextEl) {
            nextEl.classList.add('word-active');
            if (
              allowAutoScroll &&
              autoFollowRef.current &&
              !userScrolledAwayRef.current
            ) {
              scrollElementIntoReadingBand(nextEl, false);
            }
          }
          lastActiveElRef.current = nextEl;
        } else {
          lastActiveElRef.current = null;
        }

        lastActiveWordIdRef.current = nextWordId;
      }

      // 4. Update active section React state ONLY when article changes
      const sections = sectionsRef.current;
      if (sections.length > 0) {
        const secIdx = findSectionIndexByTime(sections, effectiveTime);
        const secId = sections[secIdx]?.id;
        if (secId && secId !== lastSectionIdRef.current) {
          lastSectionIdRef.current = secId;
          setActiveSectionId(secId);
        }
      }
    },
    [persistPlaybackPosition, scrollElementIntoReadingBand]
  );

  // 60fps requestAnimationFrame loop while playing
  useEffect(() => {
    if (!isPlaying) {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      return;
    }

    const tick = () => {
      const audio = audioRef.current;
      if (audio && !isScrubbingRef.current) {
        syncUiToTime(audio.currentTime, true);
      }
      rafIdRef.current = requestAnimationFrame(tick);
    };

    rafIdRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [isPlaying, syncUiToTime]);

  // Re-evaluate active word immediately when sync offset changes while paused
  useEffect(() => {
    const audio = audioRef.current;
    if (audio && !isPlaying) {
      syncUiToTime(audio.currentTime, false);
    }
  }, [prefs.syncOffsetMs, isPlaying, syncUiToTime]);

  // Zero-scroll-fighting: detect manual user scroll while playing
  useEffect(() => {
    const onManualScrollIntent = () => {
      if (!isPlaying || !autoFollowRef.current) return;
      if (performance.now() < programmaticScrollUntilRef.current) return;

      const activeEl = lastActiveElRef.current;
      if (!activeEl) return;

      const rect = activeEl.getBoundingClientRect();
      const vh = window.innerHeight;
      const isOutOfComfortBand = rect.bottom < 72 || rect.top > vh - 120;

      if (isOutOfComfortBand) {
        if (!userScrolledAwayRef.current) {
          userScrolledAwayRef.current = true;
          setShowReturnToActive(true);
        }
      } else if (userScrolledAwayRef.current) {
        userScrolledAwayRef.current = false;
        setShowReturnToActive(false);
      }
    };

    window.addEventListener('scroll', onManualScrollIntent, { passive: true });
    return () => {
      window.removeEventListener('scroll', onManualScrollIntent);
    };
  }, [isPlaying]);

  // Restore saved playback position once both audio metadata and word spans are ready
  const tryRestoreSavedPosition = useCallback(() => {
    const audio = audioRef.current;
    if (
      !audio ||
      hasRestoredPositionRef.current ||
      !audioMetadataReadyRef.current ||
      wordSpanMapRef.current.size === 0 ||
      customSourceLabelRef.current ||
      isUsingFallbackRef.current
    ) {
      return;
    }

    hasRestoredPositionRef.current = true;

    try {
      const saved = Number(localStorage.getItem(STORAGE_POSITION_KEY));
      const maxDur = audio.duration || durationRef.current || 0;
      if (Number.isFinite(saved) && saved > 0.5 && (maxDur <= 0 || saved < maxDur - 2)) {
        audio.currentTime = saved;
        lastSavedTimeRef.current = saved;
        syncUiToTime(saved, false);

        // Scroll exact restored word smoothly into view
        requestAnimationFrame(() => {
          const el = lastActiveElRef.current;
          if (el) {
            scrollElementIntoReadingBand(el, true);
          }
        });

        setResumeToastTime(saved);
        if (resumeToastTimerRef.current !== null) {
          window.clearTimeout(resumeToastTimerRef.current);
        }
        resumeToastTimerRef.current = window.setTimeout(() => {
          setResumeToastTime(null);
        }, 6500);
      }
    } catch {
      // ignore storage read errors
    }
  }, [scrollElementIntoReadingBand, syncUiToTime]);

  // Run restoration if alignment loaded after audio metadata was already ready
  useEffect(() => {
    if (!alignment) return;
    if (audioRef.current && audioRef.current.readyState >= 1) {
      audioMetadataReadyRef.current = true;
    }
    tryRestoreSavedPosition();
  }, [alignment, tryRestoreSavedPosition]);

  // Save playback position on page unload, pagehide (iOS Safari), and tab hide
  useEffect(() => {
    const flushPosition = () => {
      const audio = audioRef.current;
      if (audio && audio.currentTime > 0) {
        persistPlaybackPosition(audio.currentTime);
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPosition();
      }
    };

    window.addEventListener('beforeunload', flushPosition);
    window.addEventListener('pagehide', flushPosition);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flushPosition);
      window.removeEventListener('pagehide', flushPosition);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (resumeToastTimerRef.current !== null) {
        window.clearTimeout(resumeToastTimerRef.current);
      }
    };
  }, [persistPlaybackPosition]);

  // Keep duration synced whenever the browser resolves real audio duration
  const handleDurationChange = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
      durationRef.current = audio.duration;
      syncUiToTime(audio.currentTime, false);
    }
  };

  // Restore saved playback position once audio metadata is ready (only for default alignment)
  const handleLoadedMetadata = () => {
    const audio = audioRef.current;
    if (!audio) return;

    audioMetadataReadyRef.current = true;

    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
      durationRef.current = audio.duration;
    }
    audio.playbackRate = prefs.playbackRate;

    if (pendingSeekRef.current !== null) {
      audio.currentTime = Math.min(
        pendingSeekRef.current,
        audio.duration || pendingSeekRef.current
      );
      syncUiToTime(audio.currentTime, false);
      pendingSeekRef.current = null;
      return;
    }

    tryRestoreSavedPosition();
  };

  // Fallback to synthesized WAV if /audio.mp3 is missing or cannot load
  const handleAudioError = () => {
    if (audioUrl.startsWith('blob:')) return;
    const synthDuration = alignment?.duration || 42;
    if (!fallbackBlobUrlRef.current) {
      fallbackBlobUrlRef.current =
        createSynthesizedFallbackWavUrl(synthDuration);
    }
    setAudioUrl(fallbackBlobUrlRef.current);
    setIsUsingFallback(true);
    setFallbackNotice(
      'فایل audio.mp3 در دسترس نیست؛ صدای راهنمای نمونه فعال شد. می‌توانید فایل صوتی خود را از تنظیمات بارگذاری کنید.'
    );
  };

  // Safari/iOS Gesture-Safe Play/Pause
  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      audio.playbackRate = prefs.playbackRate;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          setIsPlaying(false);
        });
      }
    } else {
      audio.pause();
    }
  }, [prefs.playbackRate]);

  // Seek without losing play state
  const handleSeekTo = useCallback(
    (timeSec: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      const maxT = durationRef.current || audio.duration || 0;
      const clamped = Math.max(0, Math.min(timeSec, maxT > 0 ? maxT : timeSec));

      if (audio.readyState >= 1) {
        audio.currentTime = clamped;
      } else {
        pendingSeekRef.current = clamped;
      }
      syncUiToTime(clamped, false);
      persistPlaybackPosition(clamped);
    },
    [persistPlaybackPosition, syncUiToTime]
  );

  // Immediately seek and start playback from a specific wordId synchronously (iOS Safari gesture-safe)
  const playFromWordId = useCallback(
    (wordId: number) => {
      const word = wordByIdRef.current.get(wordId);
      const audio = audioRef.current;
      if (!word || !audio) return;

      const targetTime = Math.max(0, word.start - syncOffsetMsRef.current / 1000);

      if (audio.readyState >= 1) {
        audio.currentTime = targetTime;
      } else {
        pendingSeekRef.current = targetTime;
      }

      userScrolledAwayRef.current = false;
      setShowReturnToActive(false);

      // Instant visual feedback before next frame
      syncUiToTime(targetTime, false);
      persistPlaybackPosition(targetTime);

      audio.playbackRate = prefs.playbackRate;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          setIsPlaying(false);
        });
      }
    },
    [persistPlaybackPosition, prefs.playbackRate, syncUiToTime]
  );

  // Tap ANY word -> open Glossary Popover if term has definition, otherwise immediately seek & play
  const handleWordTap = useCallback(
    (wordId: number) => {
      const glossaryEntry = wordGlossaryMapRef.current.get(wordId);
      const word = wordByIdRef.current.get(wordId);

      if (glossaryEntry && word) {
        const sec = sectionsRef.current.find((s) => s.id === word.sectionId);
        setActiveGlossaryPopup({
          entry: glossaryEntry,
          wordId,
          sectionLabel: sec?.label ?? 'قانون مدنی',
          wordStartTime: word.start,
        });
        return;
      }

      playFromWordId(wordId);
    },
    [playFromWordId]
  );

  // Play from the exact glossary word directly from the popover button (gesture-safe)
  const handlePlayFromGlossary = useCallback(() => {
    if (!activeGlossaryPopup) return;
    const targetWordId = activeGlossaryPopup.wordId;
    setActiveGlossaryPopup(null);
    playFromWordId(targetWordId);
  }, [activeGlossaryPopup, playFromWordId]);

  // Open live Glossary Editor pre-populated with a term from the popover
  const handleEditGlossaryTerm = useCallback((term: string) => {
    setActiveGlossaryPopup(null);
    setSettingsInitialTab('glossary');
    setEditingGlossaryTerm(term);
    setIsSettingsOpen(true);
  }, []);

  // Save or update a glossary entry live and persist to localStorage
  const handleSaveGlossaryEntry = useCallback(
    (term: string, definition: string) => {
      const key = normalizeGlossaryKey(term);
      if (!key) return;
      setGlossary((prev) => {
        const existsIdx = prev.findIndex(
          (item) => normalizeGlossaryKey(item.term) === key
        );
        const nextEntry: GlossaryEntry = {
          term,
          definition,
          isCustom: true,
        };
        const updated =
          existsIdx >= 0
            ? prev.map((item, idx) => (idx === existsIdx ? nextEntry : item))
            : [nextEntry, ...prev];
        try {
          localStorage.setItem(STORAGE_GLOSSARY_KEY, JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });
    },
    []
  );

  const handleDeleteGlossaryEntry = useCallback((term: string) => {
    const key = normalizeGlossaryKey(term);
    setGlossary((prev) => {
      const updated = prev.filter(
        (item) => normalizeGlossaryKey(item.term) !== key
      );
      try {
        localStorage.setItem(STORAGE_GLOSSARY_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  }, []);

  const handleResetGlossaryDefaults = useCallback(() => {
    setGlossary(DEFAULT_LEGAL_GLOSSARY);
    try {
      localStorage.removeItem(STORAGE_GLOSSARY_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Jump from Advanced Full-Text Search result directly to article + exact matched word + audio seek
  const handleSelectSearchResult = useCallback(
    (section: AudiobookSection, matchedWordId: number, query: string) => {
      setIsSearchOpen(false);
      setSearchQuery(query);
      playFromWordId(matchedWordId);

      requestAnimationFrame(() => {
        const wordEl = wordSpanMapRef.current.get(matchedWordId);
        if (wordEl) {
          scrollElementIntoReadingBand(wordEl, true);
        } else {
          const sectionEl = document.getElementById(section.id);
          if (sectionEl) {
            programmaticScrollUntilRef.current = performance.now() + 700;
            sectionEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      });
    },
    [playFromWordId, scrollElementIntoReadingBand]
  );

  // Jump to section from TOC or Prev/Next buttons
  const handleSelectSection = useCallback(
    (section: AudiobookSection) => {
      const firstWord = section.words[0];
      const audio = audioRef.current;
      const targetTime = Math.max(
        0,
        (firstWord?.start ?? section.startTime) - syncOffsetMsRef.current / 1000
      );

      if (audio) {
        if (audio.readyState >= 1) {
          audio.currentTime = targetTime;
        } else {
          pendingSeekRef.current = targetTime;
        }
        syncUiToTime(targetTime, false);
        persistPlaybackPosition(targetTime);

        if (audio.paused) {
          audio.playbackRate = prefs.playbackRate;
          const p = audio.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => setIsPlaying(false));
          }
        }
      }

      userScrolledAwayRef.current = false;
      setShowReturnToActive(false);

      const sectionEl = document.getElementById(section.id);
      if (sectionEl) {
        programmaticScrollUntilRef.current = performance.now() + 700;
        sectionEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [persistPlaybackPosition, prefs.playbackRate, syncUiToTime]
  );

  const handleSkipBy = useCallback(
    (deltaSec: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      handleSeekTo(audio.currentTime + deltaSec);
    },
    [handleSeekTo]
  );

  const handleCycleRate = useCallback(() => {
    setPrefs((prev) => {
      const idx = PLAYBACK_RATES.indexOf(prev.playbackRate);
      const next = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
      return { ...prev, playbackRate: next };
    });
  }, []);

  const handleToggleAutoFollow = useCallback(() => {
    setPrefs((prev) => ({ ...prev, autoFollow: !prev.autoFollow }));
  }, []);

  const handleToggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !audio.muted;
    setIsMuted(audio.muted);
  }, []);

  const handleToggleBookmark = useCallback((sectionId: string) => {
    setBookmarks((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  }, []);

  const handleReturnToActiveWord = useCallback(() => {
    userScrolledAwayRef.current = false;
    setShowReturnToActive(false);
    const activeEl =
      lastActiveElRef.current ??
      document.getElementById(lastSectionIdRef.current);
    if (activeEl) {
      scrollElementIntoReadingBand(activeEl, true);
    }
  }, [scrollElementIntoReadingBand]);

  // Custom local file uploads from Settings
  const handleUploadAudio = useCallback((file: File) => {
    if (customAudioBlobUrlRef.current) {
      URL.revokeObjectURL(customAudioBlobUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    customAudioBlobUrlRef.current = url;
    setAudioUrl(url);
    setIsUsingFallback(false);
    setFallbackNotice(null);
    setCustomSourceLabel(file.name);
    setIsPlaying(false);
  }, []);

  const handleUploadAlignment = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!isValidAlignmentData(parsed)) {
        setFallbackNotice('ساختار فایل alignment.json معتبر نیست.');
        return;
      }
      setAlignment(parsed);
      const inferred = inferAlignmentDuration(parsed);
      if (inferred > 0 && durationRef.current <= 0) {
        setDuration(inferred);
        durationRef.current = inferred;
      }
      setActiveSectionId(parsed.sections[0].id);
      lastSectionIdRef.current = parsed.sections[0].id;
      setCustomSourceLabel(file.name);
      setFallbackNotice(null);
    } catch {
      setFallbackNotice('خواندن فایل JSON با خطا مواجه شد.');
    }
  }, []);

  // Prev / Next section calculations
  const activeSectionIndex = useMemo(() => {
    if (!alignment) return 0;
    const idx = alignment.sections.findIndex((s) => s.id === activeSectionId);
    return idx >= 0 ? idx : 0;
  }, [alignment, activeSectionId]);

  const activeSectionLabel =
    alignment?.sections[activeSectionIndex]?.label ?? 'ماده ۱';

  const handlePrevSection = useCallback(() => {
    if (!alignment || activeSectionIndex <= 0) return;
    handleSelectSection(alignment.sections[activeSectionIndex - 1]);
  }, [alignment, activeSectionIndex, handleSelectSection]);

  const handleNextSection = useCallback(() => {
    if (!alignment || activeSectionIndex >= alignment.sections.length - 1) return;
    handleSelectSection(alignment.sections[activeSectionIndex + 1]);
  }, [alignment, activeSectionIndex, handleSelectSection]);

  // Desktop keyboard shortcuts (Space: play/pause, Left/Right: skip 5s, / or Cmd+K: search)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
        return;
      }

      if (e.key === 'Escape') {
        setIsSearchOpen(false);
        setActiveGlossaryPopup(null);
        setIsSettingsOpen(false);
        setIsTocOpen(false);
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        setIsSearchOpen(true);
      } else if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleSkipBy(5);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleSkipBy(-5);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleSkipBy]);

  const cycleQuickTheme = () => {
    setPrefs((prev) => {
      const order: ReaderTheme[] = ['light', 'sepia', 'dark'];
      const next = order[(order.indexOf(prev.theme) + 1) % order.length];
      return { ...prev, theme: next };
    });
  };

  return (
    <div className="min-h-screen bg-[var(--reader-bg)] text-[var(--reader-text)] transition-colors duration-200">
      {/* Native HTML5 Audio Element — iOS Safari Compatible */}
      <audio
        ref={audioRef}
        src={audioUrl}
        playsInline
        preload="metadata"
        onLoadedMetadata={handleLoadedMetadata}
        onDurationChange={handleDurationChange}
        onPlay={() => {
          setIsPlaying(true);
          setIsBuffering(false);
        }}
        onPause={() => {
          setIsPlaying(false);
          setIsBuffering(false);
          if (audioRef.current) {
            persistPlaybackPosition(audioRef.current.currentTime);
          }
        }}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => setIsBuffering(false)}
        onCanPlay={() => setIsBuffering(false)}
        onEnded={() => {
          setIsPlaying(false);
          setIsBuffering(false);
          persistPlaybackPosition(0);
        }}
        onError={handleAudioError}
      />

      {/* Sticky Compact Top App Bar (56px height) */}
      <header className="sticky top-0 z-30 border-b border-[var(--reader-border)] bg-[var(--reader-surface)]/88 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-3 sm:px-6">
          {/* Right Zone (RTL start): TOC Trigger (Mobile) + Brand Title & Quiet Active Section */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setIsTocOpen(true)}
              aria-label="باز کردن فهرست مواد"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--reader-text)] hover:bg-[var(--reader-surface-subtle)] lg:hidden focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              <List className="h-5 w-5" />
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <BookMarked className="hidden h-4 w-4 shrink-0 text-[var(--reader-accent)] sm:block" />
              <span className="truncate text-sm font-bold text-[var(--reader-text)] sm:text-[15px]">
                {alignment?.title ?? 'قانون مدنی ایران'}
              </span>
              <span
                aria-hidden="true"
                className="text-[var(--reader-text-muted)] opacity-45"
              >
                ·
              </span>
              <span className="truncate text-xs font-medium text-[var(--reader-accent)] whitespace-nowrap">
                {activeSectionLabel}
              </span>
            </div>
          </div>

          {/* Left Zone (RTL end): Dedicated Search Trigger + Theme + Settings/Glossary */}
          <div className="flex shrink-0 items-center gap-1">
            {prefs.syncOffsetMs !== 0 && (
              <button
                type="button"
                onClick={() => {
                  setSettingsInitialTab('reading');
                  setEditingGlossaryTerm(null);
                  setIsSettingsOpen(true);
                }}
                className="hidden h-9 items-center px-2 text-[11px] font-medium text-[var(--reader-text-muted)] hover:text-[var(--reader-accent)] md:inline-flex persian-nums whitespace-nowrap"
                title="تنظیم همگام‌سازی صوت"
              >
                همگام‌سازی: {formatSyncOffset(prefs.syncOffsetMs)}
              </button>
            )}

            {/* Dedicated One-Tap Full-Text Search Button (Mobile & Desktop) */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="جست‌وجوی پیشرفته در متن مواد"
              title="جست‌وجو در متن مواد"
              className={`flex h-11 items-center justify-center gap-2 rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)] ${
                searchQuery
                  ? 'bg-[var(--reader-accent-soft)] px-2.5 text-[var(--reader-accent)] sm:px-3'
                  : 'w-11 text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)] sm:w-auto sm:border sm:border-[var(--reader-border)] sm:bg-[var(--reader-bg)] sm:px-3'
              }`}
            >
              <Search className="h-[18px] w-[18px] shrink-0" />
              <span className="hidden max-w-[10rem] truncate text-xs font-medium sm:inline">
                {searchQuery ? `«${searchQuery}»` : 'جست‌وجو در متن...'}
              </span>
            </button>

            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="پاک کردن هایلایت جست‌وجو"
                title="پاک کردن هایلایت جست‌وجو"
                className="flex h-11 w-9 items-center justify-center rounded-xl text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={cycleQuickTheme}
              aria-label="تغییر حالت روشنایی صفحه"
              title="تغییر حالت روشنایی صفحه"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--reader-text-muted)] transition-colors hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)] focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              {prefs.theme === 'dark' ? (
                <Sun className="h-[19px] w-[19px]" />
              ) : (
                <Moon className="h-[19px] w-[19px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setSettingsInitialTab('reading');
                setEditingGlossaryTerm(null);
                setIsSettingsOpen(true);
              }}
              aria-label="تنظیمات خوانش و واژه‌نامه"
              title="تنظیمات خوانش و واژه‌نامه"
              className="flex h-11 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[var(--reader-text)] transition-colors hover:bg-[var(--reader-surface-subtle)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" />
              <span className="hidden sm:inline">تنظیمات</span>
            </button>
          </div>
        </div>
      </header>

      {/* Optional Fallback / Error Notice Banner */}
      {fallbackNotice && (
        <div className="border-b border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <span>{fallbackNotice}</span>
            <button
              type="button"
              onClick={() => setFallbackNotice(null)}
              aria-label="بستن پیام"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-amber-500/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Responsive Layout: Full 2-Column Editorial Workspace on Desktop, Clean Full-Bleed Reader on Mobile */}
      <div className="mx-auto flex w-full max-w-7xl items-start">
        {/* Desktop Persistent RTL Right Sidebar (Table of Contents + Search + Bookmarks) */}
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-80 shrink-0 border-l border-[var(--reader-border)] lg:block">
          {alignment && (
            <TableOfContents
              sections={alignment.sections}
              activeSectionId={activeSectionId}
              bookmarks={bookmarks}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectSection={handleSelectSection}
            />
          )}
        </aside>

        {/* Primary Reading Column */}
        <main className="min-w-0 flex-1">
          {isLoadingData || !alignment ? (
            <div className="mx-auto max-w-[46rem] space-y-6 px-4 py-12 sm:px-8">
              <div className="h-8 w-52 animate-pulse rounded-lg bg-[var(--reader-surface-subtle)]" />
              <div className="h-4 w-80 animate-pulse rounded-lg bg-[var(--reader-surface-subtle)]" />
              <div className="space-y-3 pt-6">
                <div className="h-4 w-full animate-pulse rounded bg-[var(--reader-surface-subtle)]" />
                <div className="h-4 w-11/12 animate-pulse rounded bg-[var(--reader-surface-subtle)]" />
                <div className="h-4 w-10/12 animate-pulse rounded bg-[var(--reader-surface-subtle)]" />
              </div>
            </div>
          ) : (
            <ReaderCanvas
              data={alignment}
              fontSize={prefs.fontSize}
              bookmarks={bookmarks}
              searchQuery={searchQuery}
              durationSec={duration || alignment.duration || 0}
              wordGlossaryMap={wordGlossaryMap}
              containerRef={readerContainerRef}
              onWordTap={handleWordTap}
              onPlayWordDirect={playFromWordId}
              onToggleBookmark={handleToggleBookmark}
            />
          )}
        </main>
      </div>

      {/* Subtle Restored Playback Position Toast */}
      {resumeToastTime !== null && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-28 z-30 flex justify-center px-4 sm:bottom-30"
        >
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-[var(--reader-border)] bg-[var(--reader-surface)]/95 px-3.5 py-2.5 text-xs text-[var(--reader-text)] shadow-xl shadow-black/15 backdrop-blur-md">
            <History className="h-4 w-4 shrink-0 text-[var(--reader-accent)]" />
            <span className="font-medium persian-nums">
              ادامه پخش از دقیقه {formatPersianTime(resumeToastTime)} بازیابی شد
            </span>
            <button
              type="button"
              onClick={() => {
                setResumeToastTime(null);
                handleSeekTo(0);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-[var(--reader-accent)] hover:bg-[var(--reader-accent-soft)] whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" />
              <span>از ابتدا</span>
            </button>
            <button
              type="button"
              onClick={() => setResumeToastTime(null)}
              aria-label="بستن پیام بازیابی"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Floating "Return to Active Reading Position" Action (Zero Scroll Fighting) */}
      {showReturnToActive && isPlaying && resumeToastTime === null && (
        <div className="pointer-events-none fixed inset-x-0 bottom-28 z-30 flex justify-center px-4 sm:bottom-30">
          <button
            type="button"
            onClick={handleReturnToActiveWord}
            className="pointer-events-auto inline-flex h-11 items-center gap-2 rounded-full border border-[var(--reader-border)] bg-[var(--reader-surface)] px-4 text-xs font-semibold text-[var(--reader-accent)] shadow-lg shadow-black/10 backdrop-blur-md transition-transform hover:scale-[1.02] active:scale-95"
          >
            <ArrowDown className="h-4 w-4" />
            <span>بازگشت به متن در حال پخش ({toPersianDigits(activeSectionLabel)})</span>
          </button>
        </div>
      )}

      {/* Sticky Native-Feel Bottom Audio Player */}
      <AudioPlayerBar
        isPlaying={isPlaying}
        isBuffering={isBuffering}
        duration={duration}
        playbackRate={prefs.playbackRate}
        autoFollow={prefs.autoFollow}
        isMuted={isMuted}
        activeSectionLabel={activeSectionLabel}
        canPrevSection={activeSectionIndex > 0}
        canNextSection={
          alignment ? activeSectionIndex < alignment.sections.length - 1 : false
        }
        progressFillRef={progressFillRef}
        progressThumbRef={progressThumbRef}
        currentTimeRef={currentTimeRef}
        isScrubbingRef={isScrubbingRef}
        onTogglePlay={handleTogglePlay}
        onSeekTo={handleSeekTo}
        onSkipBy={handleSkipBy}
        onCycleRate={handleCycleRate}
        onToggleAutoFollow={handleToggleAutoFollow}
        onToggleMute={handleToggleMute}
        onPrevSection={handlePrevSection}
        onNextSection={handleNextSection}
      />

      {/* Mobile Slide-Over Table of Contents Drawer */}
      {isTocOpen && alignment && (
        <div
          className="fixed inset-0 z-50 flex bg-black/45 backdrop-blur-[2px] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="فهرست مواد قانون مدنی"
          onClick={() => setIsTocOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="h-full w-[86%] max-w-sm shadow-2xl"
          >
            <TableOfContents
              sections={alignment.sections}
              activeSectionId={activeSectionId}
              bookmarks={bookmarks}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectSection={handleSelectSection}
              onCloseMobile={() => setIsTocOpen(false)}
              isMobileDrawer
            />
          </div>
        </div>
      )}

      {/* Legal Glossary Bottom Sheet / Popover */}
      <GlossaryPopover
        entry={activeGlossaryPopup?.entry ?? null}
        sectionLabel={activeGlossaryPopup?.sectionLabel ?? ''}
        wordStartTime={activeGlossaryPopup?.wordStartTime ?? 0}
        onClose={() => setActiveGlossaryPopup(null)}
        onPlayFromWord={handlePlayFromGlossary}
        onEditTerm={handleEditGlossaryTerm}
      />

      {/* Advanced Full-Text Persian Search Modal */}
      <SearchModal
        isOpen={isSearchOpen}
        sections={alignment?.sections ?? []}
        initialQuery={searchQuery}
        onClose={() => setIsSearchOpen(false)}
        onSelectResult={handleSelectSearchResult}
      />

      {/* Reader Preferences, Millisecond Sync Calibrator & Live Glossary Editor Sheet */}
      <SettingsSheet
        isOpen={isSettingsOpen}
        initialTab={settingsInitialTab}
        editingTermInitial={editingGlossaryTerm}
        theme={prefs.theme}
        fontSize={prefs.fontSize}
        syncOffsetMs={prefs.syncOffsetMs}
        isUsingFallback={isUsingFallback}
        customSourceLabel={customSourceLabel}
        glossary={glossary}
        onClose={() => setIsSettingsOpen(false)}
        onThemeChange={(theme) => setPrefs((p) => ({ ...p, theme }))}
        onFontSizeChange={(fontSize: FontSizeKey) =>
          setPrefs((p) => ({ ...p, fontSize }))
        }
        onSyncOffsetChange={(syncOffsetMs) =>
          setPrefs((p) => ({ ...p, syncOffsetMs }))
        }
        onUploadAudio={handleUploadAudio}
        onUploadAlignment={handleUploadAlignment}
        onResetToDefault={() => {
          setIsSettingsOpen(false);
          void loadDefaultAlignment();
        }}
        onSaveGlossaryEntry={handleSaveGlossaryEntry}
        onDeleteGlossaryEntry={handleDeleteGlossaryEntry}
        onResetGlossaryDefaults={handleResetGlossaryDefaults}
      />
    </div>
  );
}
