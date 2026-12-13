import type { AlignmentData } from '../types/audiobook';
import type { GlossaryEntry } from '../data/legalGlossary';

const PUNCT_RE = /[،؛.:\-\(\)«»؟!؟،…\u060C\u061B\u061F]/g;

/**
 * Strips punctuation, diacritics, and normalizes Arabic/Persian letters and ZWNJ
 * so lookup matches reliably across spelling variations (e.g., لازم‌الاجرا / لازم الاجرا).
 */
export function normalizeGlossaryKey(input: string): string {
  return input
    .replace(PUNCT_RE, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/أ|إ|آ/g, 'ا')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/\u200C/g, '')
    .replace(/\s+/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Generates conservative morphological variants of a normalized single token
 * so inflected occurrences in Articles 1–40 (e.g., غیرمنقوله, منقوله, منقولات, تصرفات)
 * resolve cleanly to their base glossary entry without false positives.
 */
function lookupSingleToken(
  tokenText: string,
  byKey: Map<string, GlossaryEntry>
): GlossaryEntry | null {
  const key = normalizeGlossaryKey(tokenText);
  if (!key) return null;

  const direct = byKey.get(key);
  if (direct) return direct;

  // Handle feminine/classical Arabic-Persian adjective ending (غیرمنقوله -> غیرمنقول, منقوله -> منقول)
  if (key.length > 4 && key.endsWith('ه')) {
    const base = byKey.get(key.slice(0, -1));
    if (base) return base;
  }

  // Handle Persian plural suffix (منقولات -> منقول, تصرفات -> تصرف, مباحات stays direct)
  if (key.length > 5 && key.endsWith('ات')) {
    const base = byKey.get(key.slice(0, -2));
    if (base) return base;
  }

  // Handle attached Persian plural ها / های / هایی
  for (const suffix of ['هایی', 'های', 'ها']) {
    if (key.length > suffix.length + 3 && key.endsWith(suffix)) {
      const base = byKey.get(key.slice(0, -suffix.length));
      if (base) return base;
    }
  }

  // Handle attached prefixes به / از (e.g. بهتملک / بتملک -> تملک)
  if (key.length > 5 && key.startsWith('به')) {
    const base = byKey.get(key.slice(2));
    if (base) return base;
  }

  return null;
}

/**
 * Precomputes a Map<wordId, GlossaryEntry> for an entire alignment document.
 * Matches 2-word legal phrases first (e.g., "حق انتفاع", "خلع ید", "احوال شخصیه",
 * "اراضی موات", "سبب مملک", "حق ارتفاق", "عین مستاجره"), then single words.
 */
export function buildWordGlossaryMap(
  alignment: AlignmentData | null,
  entries: GlossaryEntry[]
): Map<number, GlossaryEntry> {
  const map = new Map<number, GlossaryEntry>();
  if (!alignment || entries.length === 0) return map;

  const byKey = new Map<string, GlossaryEntry>();
  for (const entry of entries) {
    const k = normalizeGlossaryKey(entry.term);
    if (k) {
      byKey.set(k, entry);
    }
  }

  for (const section of alignment.sections) {
    const words = section.words;
    let i = 0;
    while (i < words.length) {
      if (words[i].isHeading) {
        i += 1;
        continue;
      }

      // 1. Try 2-word legal term match first (skip across punctuation boundaries like periods/commas)
      if (
        i + 1 < words.length &&
        !words[i + 1].isHeading &&
        !/[.،؛:]$/.test(words[i].text)
      ) {
        const twoWordKey = normalizeGlossaryKey(
          `${words[i].text} ${words[i + 1].text}`
        );
        const twoWordMatch = byKey.get(twoWordKey);
        if (twoWordMatch) {
          map.set(words[i].id, twoWordMatch);
          map.set(words[i + 1].id, twoWordMatch);
          i += 2;
          continue;
        }
      }

      // 2. Fall back to single-word lookup
      const singleMatch = lookupSingleToken(words[i].text, byKey);
      if (singleMatch) {
        map.set(words[i].id, singleMatch);
      }
      i += 1;
    }
  }

  return map;
}
