export interface WordTiming {
  id: number;
  text: string;
  start: number;
  end: number;
  isHeading?: boolean;
}

export interface AudiobookSection {
  id: string;
  label: string;
  heading?: string;
  startTime: number;
  words: WordTiming[];
}

export interface AlignmentData {
  title: string;
  subtitle?: string;
  narrator?: string;
  audioUrl: string;
  duration?: number;
  sections: AudiobookSection[];
}

export interface FlattenedWord extends WordTiming {
  sectionId: string;
  sectionIndex: number;
}

export type ReaderTheme = 'light' | 'sepia' | 'dark';

export type FontSizeKey = 'sm' | 'md' | 'lg' | 'xl';

export interface ReaderPreferences {
  theme: ReaderTheme;
  fontSize: FontSizeKey;
  playbackRate: number;
  syncOffsetMs: number;
  autoFollow: boolean;
}
