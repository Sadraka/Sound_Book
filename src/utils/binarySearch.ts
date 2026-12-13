import type { AlignmentData, AudiobookSection, FlattenedWord } from '../types/audiobook';

/**
 * Flattens all section words into a single monotonic timeline sorted by start time,
 * plus builds an O(1) lookup map from word ID to FlattenedWord.
 */
export function flattenAlignment(data: AlignmentData): {
  words: FlattenedWord[];
  wordById: Map<number, FlattenedWord>;
} {
  const words: FlattenedWord[] = [];
  const wordById = new Map<number, FlattenedWord>();

  data.sections.forEach((section, sectionIndex) => {
    for (const word of section.words) {
      const entry: FlattenedWord = {
        ...word,
        sectionId: section.id,
        sectionIndex,
      };
      words.push(entry);
      wordById.set(word.id, entry);
    }
  });

  words.sort((a, b) => a.start - b.start);
  return { words, wordById };
}

/**
 * O(log n) binary search over the flattened word timeline to find the active word index
 * for a given playback time in seconds.
 *
 * Uses a tiny 90ms trailing bridge past word.end so fast consecutive speech never
 * flickers off for 1–2 frames between tightly adjacent words, while still clearing
 * cleanly during deliberate pauses between sentences/articles.
 */
export function findActiveWordIndex(
  words: FlattenedWord[],
  timeSec: number
): number {
  const len = words.length;
  if (len === 0 || timeSec < words[0].start - 0.03) {
    return -1;
  }

  let low = 0;
  let high = len - 1;
  let candidate = -1;

  while (low <= high) {
    const mid = (low + high) >>> 1;
    if (words[mid].start <= timeSec + 0.015) {
      candidate = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  if (candidate === -1) {
    return -1;
  }

  const word = words[candidate];
  const nextWord = candidate + 1 < len ? words[candidate + 1] : null;
  const maxBridgeEnd = nextWord
    ? Math.min(word.end + 0.14, nextWord.start)
    : word.end + 0.18;

  if (timeSec <= maxBridgeEnd) {
    return candidate;
  }

  return -1;
}

/**
 * O(log n) binary search for the current section index based on playback time.
 */
export function findSectionIndexByTime(
  sections: AudiobookSection[],
  timeSec: number
): number {
  const len = sections.length;
  if (len === 0) return 0;
  if (timeSec < sections[0].startTime) return 0;

  let low = 0;
  let high = len - 1;
  let candidate = 0;

  while (low <= high) {
    const mid = (low + high) >>> 1;
    if (sections[mid].startTime <= timeSec + 0.05) {
      candidate = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return candidate;
}
