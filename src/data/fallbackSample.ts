import type { AlignmentData } from '../types/audiobook';

/**
 * Built-in fallback sample (Articles 1–3 of the Iranian Civil Code) used only
 * when /alignment.json is unavailable in public/.
 */
export const FALLBACK_ALIGNMENT: AlignmentData = {
  title: 'قانون مدنی ایران',
  subtitle: 'مواد ۱ تا ۳ — نمونه داخلی همگام‌سازی کلمه‌به‌کلمه',
  narrator: 'نسخه نمونه',
  audioUrl: '/audio.mp3',
  duration: 42,
  sections: [
    {
      id: 'article-1',
      label: 'ماده ۱',
      heading: 'مقدمه — در انتشار و آثار و اجرای قوانین به طور عموم',
      startTime: 0.5,
      words: [
        { id: 0, text: 'ماده', start: 0.5, end: 0.9, isHeading: true },
        { id: 1, text: '۱:', start: 0.92, end: 1.35, isHeading: true },
        { id: 2, text: 'مصوبات', start: 1.45, end: 2.05 },
        { id: 3, text: 'مجلس', start: 2.08, end: 2.55 },
        { id: 4, text: 'شورای', start: 2.58, end: 3.05 },
        { id: 5, text: 'اسلامی', start: 3.08, end: 3.65 },
        { id: 6, text: 'و', start: 3.68, end: 3.85 },
        { id: 7, text: 'نتیجه', start: 3.88, end: 4.38 },
        { id: 8, text: 'همه‌پرسی', start: 4.41, end: 5.1 },
        { id: 9, text: 'پس', start: 5.15, end: 5.45 },
        { id: 10, text: 'از', start: 5.48, end: 5.72 },
        { id: 11, text: 'طی', start: 5.75, end: 6.08 },
        { id: 12, text: 'مراحل', start: 6.11, end: 6.65 },
        { id: 13, text: 'قانونی', start: 6.68, end: 7.25 },
        { id: 14, text: 'به', start: 7.28, end: 7.48 },
        { id: 15, text: 'رئیس‌جمهور', start: 7.51, end: 8.3 },
        { id: 16, text: 'ابلاغ', start: 8.33, end: 8.85 },
        { id: 17, text: 'می‌شود.', start: 8.88, end: 9.55 },
        { id: 18, text: 'رئیس‌جمهور', start: 9.8, end: 10.55 },
        { id: 19, text: 'باید', start: 10.58, end: 10.95 },
        { id: 20, text: 'ظرف', start: 10.98, end: 11.38 },
        { id: 21, text: 'مدت', start: 11.41, end: 11.82 },
        { id: 22, text: 'پنج', start: 11.85, end: 12.2 },
        { id: 23, text: 'روز', start: 12.23, end: 12.6 },
        { id: 24, text: 'آن', start: 12.63, end: 12.88 },
        { id: 25, text: 'را', start: 12.91, end: 13.12 },
        { id: 26, text: 'امضا', start: 13.15, end: 13.65 },
        { id: 27, text: 'و', start: 13.68, end: 13.85 },
        { id: 28, text: 'به', start: 13.88, end: 14.08 },
        { id: 29, text: 'مجریان', start: 14.11, end: 14.72 },
        { id: 30, text: 'ابلاغ', start: 14.75, end: 15.25 },
        { id: 31, text: 'نماید.', start: 15.28, end: 15.95 },
      ],
    },
    {
      id: 'article-2',
      label: 'ماده ۲',
      startTime: 16.8,
      words: [
        { id: 32, text: 'ماده', start: 16.8, end: 17.2, isHeading: true },
        { id: 33, text: '۲:', start: 17.22, end: 17.65, isHeading: true },
        { id: 34, text: 'قوانین', start: 17.8, end: 18.42 },
        { id: 35, text: 'پانزده', start: 18.45, end: 19.05 },
        { id: 36, text: 'روز', start: 19.08, end: 19.45 },
        { id: 37, text: 'پس', start: 19.48, end: 19.78 },
        { id: 38, text: 'از', start: 19.81, end: 20.05 },
        { id: 39, text: 'انتشار', start: 20.08, end: 20.68 },
        { id: 40, text: 'در', start: 20.71, end: 20.92 },
        { id: 41, text: 'سراسر', start: 20.95, end: 21.52 },
        { id: 42, text: 'کشور', start: 21.55, end: 22.05 },
        { id: 43, text: 'لازم‌الاجرا', start: 22.08, end: 22.95 },
        { id: 44, text: 'است،', start: 22.98, end: 23.45 },
        { id: 45, text: 'مگر', start: 23.6, end: 23.98 },
        { id: 46, text: 'آنکه', start: 24.01, end: 24.42 },
        { id: 47, text: 'در', start: 24.45, end: 24.66 },
        { id: 48, text: 'خود', start: 24.69, end: 25.05 },
        { id: 49, text: 'قانون', start: 25.08, end: 25.6 },
        { id: 50, text: 'ترتیب', start: 25.63, end: 26.18 },
        { id: 51, text: 'خاصی', start: 26.21, end: 26.75 },
        { id: 52, text: 'برای', start: 26.78, end: 27.22 },
        { id: 53, text: 'موقع', start: 27.25, end: 27.72 },
        { id: 54, text: 'اجرا', start: 27.75, end: 28.25 },
        { id: 55, text: 'مقرر', start: 28.28, end: 28.78 },
        { id: 56, text: 'شده', start: 28.81, end: 29.18 },
        { id: 57, text: 'باشد.', start: 29.21, end: 29.85 },
      ],
    },
    {
      id: 'article-3',
      label: 'ماده ۳',
      startTime: 30.8,
      words: [
        { id: 58, text: 'ماده', start: 30.8, end: 31.25, isHeading: true },
        { id: 59, text: '۳:', start: 31.28, end: 31.72, isHeading: true },
        { id: 60, text: 'انتشار', start: 31.9, end: 32.55 },
        { id: 61, text: 'قوانین', start: 32.58, end: 33.22 },
        { id: 62, text: 'باید', start: 33.25, end: 33.68 },
        { id: 63, text: 'در', start: 33.71, end: 33.95 },
        { id: 64, text: 'روزنامه', start: 33.98, end: 34.68 },
        { id: 65, text: 'رسمی', start: 34.71, end: 35.3 },
        { id: 66, text: 'به', start: 35.33, end: 35.56 },
        { id: 67, text: 'عمل', start: 35.59, end: 36.05 },
        { id: 68, text: 'آید.', start: 36.08, end: 36.8 },
      ],
    },
  ],
};

/**
 * Generates an in-memory WAV Blob URL with a subtle metronomic cadence so the
 * karaoke reader remains interactive even if /audio.mp3 is absent.
 */
export function createSynthesizedFallbackWavUrl(durationSec = 42): string {
  const sampleRate = 22050;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  // Soft warm ambient pulse every 0.55s so user hears gentle feedback in fallback mode
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const beatPhase = t % 0.55;
    const env = Math.exp(-beatPhase * 18) * 0.08;
    const tone = Math.sin(2 * Math.PI * 293.66 * t) * env;
    const sample = Math.max(-1, Math.min(1, tone));
    view.setInt16(44 + i * 2, sample * 32767, true);
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}
