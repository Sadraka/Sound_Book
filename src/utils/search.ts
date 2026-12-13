import type { AudiobookSection } from '../types/audiobook';
import { normalizePersianSearch } from './persian';

export interface SearchMatch {
  section: AudiobookSection;
  startWordIdx: number;
  endWordIdx: number;
  wordId: number;
  wordIds: number[];
  startTime: number;
}

const EDGE_PUNCTUATION_RE =
  /^[\s.,،؛:؟?!«»"'"()[\]{}\-–—…]+|[\s.,،؛:؟?!«»"'"()[\]{}\-–—…]+$/g;

function normalizeTokenForCompact(text: string): string {
  return normalizePersianSearch(text.replace(EDGE_PUNCTUATION_RE, '')).replace(
    /\s+/g,
    ''
  );
}

function findMatchesInSection(
  section: AudiobookSection,
  compactQuery: string
): SearchMatch[] {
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

  const matches: SearchMatch[] = [];
  let searchFrom = 0;

  while (searchFrom <= stream.length - compactQuery.length) {
    const pos = stream.indexOf(compactQuery, searchFrom);
    if (pos === -1) break;

    const endPos = pos + compactQuery.length - 1;
    const startWordIdx = charToWordIdx[pos];
    const endWordIdx = charToWordIdx[endPos];

    const isSingleWord = startWordIdx === endWordIdx;
    const startsAtWordBoundary = pos === wordStartCharIdx[startWordIdx];

    if (isSingleWord || startsAtWordBoundary) {
      const targetWord = section.words[startWordIdx];
      if (targetWord) {
        const last = matches[matches.length - 1];
        if (!last || last.startWordIdx !== startWordIdx) {
          const wordIds: number[] = [];
          for (let i = startWordIdx; i <= endWordIdx; i++) {
            const w = section.words[i];
            if (w) wordIds.push(w.id);
          }
          matches.push({
            section,
            startWordIdx,
            endWordIdx,
            wordId: targetWord.id,
            wordIds,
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

export function searchAudiobook(
  sections: AudiobookSection[],
  rawQuery: string
): { matches: SearchMatch[]; matchedWordIds: Set<number> } {
  const compactQuery = normalizePersianSearch(rawQuery).replace(/\s+/g, '');
  if (!compactQuery) {
    return { matches: [], matchedWordIds: new Set<number>() };
  }

  const matches: SearchMatch[] = [];
  const matchedWordIds = new Set<number>();

  for (const section of sections) {
    const secMatches = findMatchesInSection(section, compactQuery);
    if (secMatches.length > 0) {
      for (const m of secMatches) {
        matches.push(m);
        for (const id of m.wordIds) {
          matchedWordIds.add(id);
        }
      }
      continue;
    }

    // Fallback: match section label or heading (e.g. "ماده ۲۴")
    const labelCompact = normalizePersianSearch(
      `${section.label} ${section.heading ?? ''}`
    ).replace(/\s+/g, '');
    if (labelCompact.includes(compactQuery) && section.words[0]) {
      const endIdx = Math.min(1, section.words.length - 1);
      const wordIds: number[] = [];
      for (let i = 0; i <= endIdx; i++) {
        const w = section.words[i];
        if (w) {
          wordIds.push(w.id);
          matchedWordIds.add(w.id);
        }
      }
      matches.push({
        section,
        startWordIdx: 0,
        endWordIdx: endIdx,
        wordId: section.words[0].id,
        wordIds,
        startTime: section.words[0].start,
      });
    }
  }

  return { matches, matchedWordIds };
}
