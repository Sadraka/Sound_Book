import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  List,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { GlossaryPopover } from './components/GlossaryPopover';
import { ReaderCanvas } from './components/ReaderCanvas';
import { SearchModal } from './components/SearchModal';
import { SettingsSheet } from './components/SettingsSheet';
import { TableOfContents } from './components/TableOfContents';
import { WelcomeGuide } from './components/WelcomeGuide';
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
} from './types/audiobook';
import {
  findActiveWordIndex,
  findSectionIndexByTime,
  flattenAlignment,
} from './utils/binarySearch';
import { buildWordGlossaryMap } from './utils/glossary';
import { formatPersianTime, toPersianDigits } from './utils/persian';
import { searchAudiobook, type SearchMatch } from './utils/search';

const STORAGE_PREFS_KEY = 'persian-audiobook-prefs-v1';
const STORAGE_POSITION_KEY = 'persian-audiobook-position-v1';
const STORAGE_GUIDE_SEEN_KEY = 'persian-audiobook-guide-seen-v2';

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2];

interface ActiveGlossaryState {
  entry: GlossaryEntry;
  wordId: number;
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
        parsed.theme === 'light' ||
        parsed.theme === 'sepia' ||
        parsed.theme === 'dark'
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
      syncOffsetMs: 0,
      autoFollow:
        typeof parsed.autoFollow === 'boolean' ? parsed.autoFollow : true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function hasSeenWelcomeGuide(): boolean {
  try {
    return localStorage.getItem(STORAGE_GUIDE_SEEN_KEY) === '1';
  } catch {
    return true;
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
  if (
    typeof data.duration === 'number' &&
    Number.isFinite(data.duration) &&
    data.duration > 0
  ) {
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
  const [isLoadingData, setIsLoadingData] = useState(true);

  const [prefs, setPrefs] = useState<ReaderPreferences>(loadPreferences);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [duration, setDuration] = useState<number>(0);
  const [activeSectionId, setActiveSectionId] = useState<string>('article-1');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearchMatchIdx, setActiveSearchMatchIdx] = useState(0);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(
    () => !hasSeenWelcomeGuide()
  );
  const [activeGlossaryPopup, setActiveGlossaryPopup] =
    useState<ActiveGlossaryState | null>(null);
  const [returnDirection, setReturnDirection] = useState<'up' | 'down' | null>(
    null
  );

  // DOM & 60fps Engine Refs
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const readerContainerRef = useRef<HTMLDivElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const progressThumbRef = useRef<HTMLDivElement | null>(null);
  const currentTimeRef = useRef<HTMLSpanElement | null>(null);
  const fallbackBlobUrlRef = useRef<string | null>(null);

  // O(1) span cache and mutable sync loop state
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
  const isGuideOpenRef = useRef<boolean>(isGuideOpen);

  const autoFollowRef = useRef<boolean>(prefs.autoFollow);
  const userScrolledAwayRef = useRef<boolean>(false);
  const returnDirectionRef = useRef<'up' | 'down' | null>(null);
  const programmaticScrollUntilRef = useRef<number>(0);
  const pendingSeekRef = useRef<number | null>(null);
  const isScrubbingRef = useRef<boolean>(false);

  const updateReturnDirection = useCallback((dir: 'up' | 'down' | null) => {
    if (returnDirectionRef.current !== dir) {
      returnDirectionRef.current = dir;
      setReturnDirection(dir);
    }
  }, []);

  // Sync preferences
  useEffect(() => {
    isGuideOpenRef.current = isGuideOpen;
  }, [isGuideOpen]);

  useEffect(() => {
    autoFollowRef.current = prefs.autoFollow;
    if (prefs.autoFollow) {
      userScrolledAwayRef.current = false;
      updateReturnDirection(null);
    }
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage quota errors
    }
  }, [prefs, updateReturnDirection]);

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

  // Load alignment.json on startup
  useEffect(() => {
    let cancelled = false;
    const loadAlignment = async () => {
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
        if (cancelled) return;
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
        isUsingFallbackRef.current = false;
      } catch {
        if (cancelled) return;
        setAlignment(FALLBACK_ALIGNMENT);
        setAudioUrl(resolvePublicAssetUrl(FALLBACK_ALIGNMENT.audioUrl));
        setDuration(FALLBACK_ALIGNMENT.duration || 42);
        durationRef.current = FALLBACK_ALIGNMENT.duration || 42;
        setActiveSectionId(FALLBACK_ALIGNMENT.sections[0].id);
        lastSectionIdRef.current = FALLBACK_ALIGNMENT.sections[0].id;
        isUsingFallbackRef.current = true;
      } finally {
        if (!cancelled) setIsLoadingData(false);
      }
    };

    void loadAlignment();
    return () => {
      cancelled = true;
      if (fallbackBlobUrlRef.current) {
        URL.revokeObjectURL(fallbackBlobUrlRef.current);
      }
    };
  }, []);

  const persistPlaybackPosition = useCallback((timeSec: number) => {
    if (!Number.isFinite(timeSec) || timeSec < 0 || isUsingFallbackRef.current) {
      return;
    }
    lastSavedTimeRef.current = timeSec;
    try {
      localStorage.setItem(STORAGE_POSITION_KEY, timeSec.toFixed(2));
    } catch {
      // ignore
    }
  }, []);

  const { words: flattenedWords, wordById } = useMemo(() => {
    if (!alignment) {
      return {
        words: [] as FlattenedWord[],
        wordById: new Map<number, FlattenedWord>(),
      };
    }
    return flattenAlignment(alignment);
  }, [alignment]);

  const wordGlossaryMap = useMemo(
    () => buildWordGlossaryMap(alignment, DEFAULT_LEGAL_GLOSSARY),
    [alignment]
  );

  const { matches: searchMatches, matchedWordIds } = useMemo(
    () => searchAudiobook(alignment?.sections ?? [], searchQuery),
    [alignment, searchQuery]
  );

  useEffect(() => {
    flattenedWordsRef.current = flattenedWords;
    wordByIdRef.current = wordById;
    wordGlossaryMapRef.current = wordGlossaryMap;
    sectionsRef.current = alignment?.sections ?? [];
  }, [flattenedWords, wordById, wordGlossaryMap, alignment]);

  // Build O(1) DOM span cache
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
      const distance = Math.abs(targetTop - window.scrollY);
      const prefersReduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      const lockMs = prefersReduced
        ? 120
        : Math.min(1800, Math.max(750, Math.round(distance * 0.45)));
      programmaticScrollUntilRef.current = performance.now() + lockMs;

      window.scrollTo({
        top: targetTop,
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
    },
    []
  );

  const syncUiToTime = useCallback(
    (rawTime: number, allowAutoScroll: boolean) => {
      const totalDur = durationRef.current;

      if (totalDur > 0) {
        const ratio = Math.max(0, Math.min(1, rawTime / totalDur));
        if (progressFillRef.current) {
          progressFillRef.current.style.transform = `scaleX(${ratio})`;
        }
        if (progressThumbRef.current) {
          progressThumbRef.current.style.left = `${ratio * 100}%`;
        }
      }

      const wholeSec = Math.floor(Math.max(0, rawTime));
      if (wholeSec !== lastDisplayedSecondRef.current) {
        lastDisplayedSecondRef.current = wholeSec;
        if (currentTimeRef.current) {
          currentTimeRef.current.textContent = formatPersianTime(wholeSec);
        }
      }

      if (Math.abs(rawTime - lastSavedTimeRef.current) >= 2) {
        persistPlaybackPosition(rawTime);
      }

      const effectiveTime = Math.max(0, rawTime);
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
            if (allowAutoScroll) {
              if (autoFollowRef.current && !userScrolledAwayRef.current) {
                if (performance.now() >= programmaticScrollUntilRef.current) {
                  scrollElementIntoReadingBand(nextEl, false);
                }
              } else if (performance.now() >= programmaticScrollUntilRef.current) {
                const r = nextEl.getBoundingClientRect();
                const vh = window.innerHeight;
                if (r.bottom < 72) {
                  updateReturnDirection('up');
                } else if (r.top > vh - 120) {
                  updateReturnDirection('down');
                } else {
                  userScrolledAwayRef.current = false;
                  updateReturnDirection(null);
                }
              }
            }
          }
          lastActiveElRef.current = nextEl;
        } else {
          lastActiveElRef.current = null;
        }

        lastActiveWordIdRef.current = nextWordId;
      }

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
    [persistPlaybackPosition, scrollElementIntoReadingBand, updateReturnDirection]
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

  // Detect manual user scroll while playing (both when auto-follow is on or off)
  useEffect(() => {
    const cancelProgrammaticLock = () => {
      programmaticScrollUntilRef.current = 0;
    };

    const onManualScrollIntent = () => {
      if (!isPlaying) return;
      if (performance.now() < programmaticScrollUntilRef.current) return;

      const activeEl = lastActiveElRef.current;
      if (!activeEl) return;

      const rect = activeEl.getBoundingClientRect();
      const vh = window.innerHeight;

      if (rect.bottom < 72) {
        userScrolledAwayRef.current = true;
        updateReturnDirection('up');
      } else if (rect.top > vh - 120) {
        userScrolledAwayRef.current = true;
        updateReturnDirection('down');
      } else {
        userScrolledAwayRef.current = false;
        updateReturnDirection(null);
      }
    };

    window.addEventListener('scroll', onManualScrollIntent, { passive: true });
    window.addEventListener('scrollend', cancelProgrammaticLock, { passive: true });
    window.addEventListener('wheel', cancelProgrammaticLock, { passive: true });
    window.addEventListener('touchstart', cancelProgrammaticLock, { passive: true });
    return () => {
      window.removeEventListener('scroll', onManualScrollIntent);
      window.removeEventListener('scrollend', cancelProgrammaticLock);
      window.removeEventListener('wheel', cancelProgrammaticLock);
      window.removeEventListener('touchstart', cancelProgrammaticLock);
    };
  }, [isPlaying, updateReturnDirection]);

  // Silently restore saved playback position
  const tryRestoreSavedPosition = useCallback(() => {
    const audio = audioRef.current;
    if (
      !audio ||
      hasRestoredPositionRef.current ||
      !audioMetadataReadyRef.current ||
      wordSpanMapRef.current.size === 0 ||
      isUsingFallbackRef.current
    ) {
      return;
    }

    hasRestoredPositionRef.current = true;

    try {
      const saved = Number(localStorage.getItem(STORAGE_POSITION_KEY));
      const maxDur = audio.duration || durationRef.current || 0;
      if (
        Number.isFinite(saved) &&
        saved > 0.5 &&
        (maxDur <= 0 || saved < maxDur - 2)
      ) {
        audio.currentTime = saved;
        lastSavedTimeRef.current = saved;
        syncUiToTime(saved, false);

        requestAnimationFrame(() => {
          if (isGuideOpenRef.current) return;
          const el = lastActiveElRef.current;
          if (el) {
            scrollElementIntoReadingBand(el, true);
          }
        });
      }
    } catch {
      // ignore
    }
  }, [scrollElementIntoReadingBand, syncUiToTime]);

  useEffect(() => {
    if (!alignment) return;
    if (audioRef.current && audioRef.current.readyState >= 1) {
      audioMetadataReadyRef.current = true;
    }
    tryRestoreSavedPosition();
  }, [alignment, tryRestoreSavedPosition]);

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
    };
  }, [persistPlaybackPosition]);

  const handleDurationChange = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
      durationRef.current = audio.duration;
      syncUiToTime(audio.currentTime, false);
    }
  };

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

  const handleAudioError = () => {
    if (audioUrl.startsWith('blob:')) return;
    const synthDuration = alignment?.duration || 42;
    if (!fallbackBlobUrlRef.current) {
      fallbackBlobUrlRef.current =
        createSynthesizedFallbackWavUrl(synthDuration);
    }
    setAudioUrl(fallbackBlobUrlRef.current);
    isUsingFallbackRef.current = true;
  };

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

  const playFromWordId = useCallback(
    (wordId: number) => {
      const word = wordByIdRef.current.get(wordId);
      const audio = audioRef.current;
      if (!word || !audio) return;

      const targetTime = Math.max(0, word.start);

      if (audio.readyState >= 1) {
        audio.currentTime = targetTime;
      } else {
        pendingSeekRef.current = targetTime;
      }

      userScrolledAwayRef.current = false;
      updateReturnDirection(null);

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

  const handleWordTap = useCallback(
    (wordId: number) => {
      const glossaryEntry = wordGlossaryMapRef.current.get(wordId);
      if (glossaryEntry) {
        setActiveGlossaryPopup({ entry: glossaryEntry, wordId });
        return;
      }
      playFromWordId(wordId);
    },
    [playFromWordId]
  );

  const handlePlayFromGlossary = useCallback(() => {
    if (!activeGlossaryPopup) return;
    const targetWordId = activeGlossaryPopup.wordId;
    setActiveGlossaryPopup(null);
    playFromWordId(targetWordId);
  }, [activeGlossaryPopup, playFromWordId]);

  const jumpToSearchMatch = useCallback(
    (match: SearchMatch, matchIndex: number) => {
      setActiveSearchMatchIdx(matchIndex);
      playFromWordId(match.wordId);

      requestAnimationFrame(() => {
        const wordEl = wordSpanMapRef.current.get(match.wordId);
        if (wordEl) {
          scrollElementIntoReadingBand(wordEl, true);
        } else {
          const sectionEl = document.getElementById(match.section.id);
          if (sectionEl) {
            programmaticScrollUntilRef.current = performance.now() + 700;
            sectionEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      });
    },
    [playFromWordId, scrollElementIntoReadingBand]
  );

  const handleSelectSearchMatch = useCallback(
    (match: SearchMatch, matchIndex: number, query: string) => {
      setIsSearchOpen(false);
      setSearchQuery(query);
      jumpToSearchMatch(match, matchIndex);
    },
    [jumpToSearchMatch]
  );

  const handleStepSearchMatch = useCallback(
    (delta: number) => {
      if (searchMatches.length === 0) return;
      const nextIdx =
        (activeSearchMatchIdx + delta + searchMatches.length) %
        searchMatches.length;
      jumpToSearchMatch(searchMatches[nextIdx], nextIdx);
    },
    [activeSearchMatchIdx, jumpToSearchMatch, searchMatches]
  );

  const handleSelectSection = useCallback(
    (section: AudiobookSection) => {
      const firstWord = section.words[0];
      const audio = audioRef.current;
      const targetTime = Math.max(0, firstWord?.start ?? section.startTime);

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
      updateReturnDirection(null);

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

  const handleReturnToActiveWord = useCallback(() => {
    userScrolledAwayRef.current = false;
    updateReturnDirection(null);
    const activeEl =
      lastActiveElRef.current ??
      document.getElementById(lastSectionIdRef.current);
    if (activeEl) {
      scrollElementIntoReadingBand(activeEl, true);
    }
  }, [scrollElementIntoReadingBand, updateReturnDirection]);

  const handleCloseGuide = useCallback(() => {
    setIsGuideOpen(false);
    try {
      localStorage.setItem(STORAGE_GUIDE_SEEN_KEY, '1');
    } catch {
      // ignore
    }
  }, []);

  const activeSectionLabel = useMemo(() => {
    if (!alignment) return 'ماده ۱';
    return (
      alignment.sections.find((s) => s.id === activeSectionId)?.label ?? 'ماده ۱'
    );
  }, [alignment, activeSectionId]);

  // Keyboard shortcuts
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
        handleCloseGuide();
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
  }, [handleCloseGuide, handleTogglePlay, handleSkipBy]);

  return (
    <div className="min-h-screen bg-[var(--reader-bg)] text-[var(--reader-text)] transition-colors duration-200">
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

      {/* Minimal Top App Bar — never crowded or truncated */}
      <header className="sticky top-0 z-30 border-b border-[var(--reader-border)] bg-[var(--reader-surface)]/88 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-13 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setIsTocOpen(true)}
              aria-label="باز کردن فهرست مواد"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--reader-text)] hover:bg-[var(--reader-surface-subtle)] lg:hidden focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              <List className="h-5 w-5" />
            </button>

            <div className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-sm font-bold text-[var(--reader-text)]">
                {alignment?.title ?? 'قانون مدنی ایران'}
              </span>
              <span
                aria-hidden="true"
                className="shrink-0 text-[var(--reader-text-muted)] opacity-45"
              >
                ·
              </span>
              <span className="shrink-0 text-xs font-medium text-[var(--reader-accent)] whitespace-nowrap">
                {activeSectionLabel}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              data-tour="search-btn"
              onClick={() => setIsSearchOpen(true)}
              aria-label="جست‌وجو در متن"
              className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)] ${
                searchQuery
                  ? 'bg-[var(--reader-accent-soft)] text-[var(--reader-accent)]'
                  : 'text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]'
              }`}
            >
              <Search className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              data-tour="settings-btn"
              onClick={() => setIsSettingsOpen(true)}
              aria-label="تنظیمات نمایش"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--reader-text-muted)] transition-colors hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)] focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Slim Find-in-Page Bar (shown cleanly below header only while search is active) */}
      {searchQuery && (
        <div className="sticky top-13 z-20 border-b border-[var(--reader-border)] bg-[var(--reader-surface)]/95 backdrop-blur-md">
          <div className="mx-auto flex h-11 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="flex min-w-0 items-center gap-2 text-right text-xs text-[var(--reader-text)] hover:opacity-80"
            >
              <span className="truncate font-semibold text-[var(--reader-accent)]">
                «{searchQuery}»
              </span>
              <span className="shrink-0 text-[11px] text-[var(--reader-text-muted)] persian-nums whitespace-nowrap">
                {searchMatches.length > 0
                  ? `${toPersianDigits(Math.min(activeSearchMatchIdx + 1, searchMatches.length))} از ${toPersianDigits(searchMatches.length)}`
                  : 'بدون نتیجه'}
              </span>
            </button>

            <div className="flex shrink-0 items-center gap-0.5">
              {searchMatches.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => handleStepSearchMatch(-1)}
                    aria-label="مورد قبلی"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepSearchMatch(1)}
                    aria-label="مورد بعدی"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveSearchMatchIdx(0);
                }}
                aria-label="بستن جست‌وجو"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--reader-text-muted)] hover:bg-[var(--reader-surface-subtle)] hover:text-[var(--reader-text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Responsive Layout */}
      <div className="mx-auto flex w-full max-w-7xl items-start">
        <aside className="sticky top-13 hidden h-[calc(100vh-3.25rem)] w-72 shrink-0 border-l border-[var(--reader-border)] lg:block">
          {alignment && (
            <TableOfContents
              sections={alignment.sections}
              activeSectionId={activeSectionId}
              onSelectSection={handleSelectSection}
            />
          )}
        </aside>

        <main className="min-w-0 flex-1">
          {isLoadingData || !alignment ? (
            <div className="mx-auto max-w-[44rem] space-y-6 px-5 py-12 sm:px-8">
              <div className="h-8 w-52 animate-pulse rounded-lg bg-[var(--reader-surface-subtle)]" />
              <div className="space-y-3 pt-4">
                <div className="h-4 w-full animate-pulse rounded bg-[var(--reader-surface-subtle)]" />
                <div className="h-4 w-11/12 animate-pulse rounded bg-[var(--reader-surface-subtle)]" />
                <div className="h-4 w-10/12 animate-pulse rounded bg-[var(--reader-surface-subtle)]" />
              </div>
            </div>
          ) : (
            <ReaderCanvas
              data={alignment}
              fontSize={prefs.fontSize}
              matchedWordIds={matchedWordIds}
              wordGlossaryMap={wordGlossaryMap}
              containerRef={readerContainerRef}
              onWordTap={handleWordTap}
            />
          )}
        </main>
      </div>

      {/* Floating Return to Active Position */}
      {returnDirection && isPlaying && (
        <div className="pointer-events-none fixed inset-x-0 bottom-26 z-30 flex justify-center px-4">
          <button
            type="button"
            onClick={handleReturnToActiveWord}
            className="pointer-events-auto inline-flex h-10 items-center gap-2 rounded-full border border-[var(--reader-border)] bg-[var(--reader-surface)] px-4 text-xs font-semibold text-[var(--reader-accent)] shadow-lg shadow-black/10 backdrop-blur-md transition-transform hover:scale-[1.02] active:scale-95"
          >
            {returnDirection === 'up' ? (
              <ArrowUp className="h-3.5 w-3.5" />
            ) : (
              <ArrowDown className="h-3.5 w-3.5" />
            )}
            <span>بازگشت به {toPersianDigits(activeSectionLabel)}</span>
          </button>
        </div>
      )}

      {/* Minimal Sticky Bottom Audio Player */}
      <AudioPlayerBar
        isPlaying={isPlaying}
        isBuffering={isBuffering}
        duration={duration}
        playbackRate={prefs.playbackRate}
        autoFollow={prefs.autoFollow}
        progressFillRef={progressFillRef}
        progressThumbRef={progressThumbRef}
        currentTimeRef={currentTimeRef}
        isScrubbingRef={isScrubbingRef}
        onTogglePlay={handleTogglePlay}
        onSeekTo={handleSeekTo}
        onSkipBy={handleSkipBy}
        onCycleRate={handleCycleRate}
        onToggleAutoFollow={handleToggleAutoFollow}
      />

      {/* Mobile Table of Contents Drawer */}
      {isTocOpen && alignment && (
        <div
          className="fixed inset-0 z-50 flex bg-black/45 backdrop-blur-[2px] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="فهرست مواد"
          onClick={() => setIsTocOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="h-full w-[84%] max-w-xs shadow-2xl"
          >
            <TableOfContents
              sections={alignment.sections}
              activeSectionId={activeSectionId}
              onSelectSection={handleSelectSection}
              onCloseMobile={() => setIsTocOpen(false)}
              isMobileDrawer
            />
          </div>
        </div>
      )}

      {/* Legal Glossary Popover */}
      <GlossaryPopover
        entry={activeGlossaryPopup?.entry ?? null}
        onClose={() => setActiveGlossaryPopup(null)}
        onPlayFromWord={handlePlayFromGlossary}
      />

      {/* Full-Text Search Modal */}
      <SearchModal
        isOpen={isSearchOpen}
        sections={alignment?.sections ?? []}
        initialQuery={searchQuery}
        onClose={() => setIsSearchOpen(false)}
        onSelectMatch={handleSelectSearchMatch}
      />

      {/* Minimal Display Settings Sheet */}
      <SettingsSheet
        isOpen={isSettingsOpen}
        theme={prefs.theme}
        fontSize={prefs.fontSize}
        onClose={() => setIsSettingsOpen(false)}
        onThemeChange={(theme) => setPrefs((p) => ({ ...p, theme }))}
        onFontSizeChange={(fontSize: FontSizeKey) =>
          setPrefs((p) => ({ ...p, fontSize }))
        }
        onOpenGuide={() => {
          setIsSettingsOpen(false);
          setIsGuideOpen(true);
        }}
      />

      {/* First-Visit Visual Step-by-Step Spotlight Tour */}
      <WelcomeGuide
        isOpen={isGuideOpen && !isLoadingData && Boolean(alignment)}
        onClose={handleCloseGuide}
      />
    </div>
  );
}
