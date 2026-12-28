export const comparable = (text: string): string =>
  text
    .normalize('NFKC')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export const wordCount = (text: string): number => text.trim().split(/\s+/).length;

const withoutQuoteMarks = (text: string): string => comparable(text).replace(/"|(?<![\p{L}\p{N}])'|'(?![\p{L}\p{N}])/gu, '');

export const contains = (text: string, passage: string): boolean => withoutQuoteMarks(text).includes(withoutQuoteMarks(passage).replace(/[.\u2026]+$/, ''));

const wordsIn = (text: string): string[] => comparable(text).match(/[\p{L}\p{N}]+/gu) ?? [];

export function closestExcerpt(passage: string, claim: string, limit: number): string {
  const words = passage.trim().split(/\s+/);
  const wanted = new Set(wordsIn(claim));
  const shared = words.map((word) => (wordsIn(word).some((part) => wanted.has(part)) ? 1 : 0));
  let best = { start: 0, score: -1 };
  for (let start = 0; start <= Math.max(0, words.length - limit); start++) {
    const score = shared.slice(start, start + limit).reduce<number>((sum, value) => sum + value, 0);
    if (score > best.score) best = { start, score };
  }
  return words.slice(best.start, best.start + limit).join(' ');
}
