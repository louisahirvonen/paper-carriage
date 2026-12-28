export const comparable = (text: string): string =>
  text
    .normalize('NFKC')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export const wordCount = (text: string): number => text.trim().split(/\s+/).length;

export const contains = (text: string, passage: string): boolean => comparable(text).includes(comparable(passage));
