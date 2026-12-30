import type { Documents } from './claims';
import { contains, wordCount } from './text';

const wordLimit = 15;

export type Quote = { text: string; sourceId: string };

export function checkQuotes(quotes: Quote[], documents: Documents): string[] {
  return quotes.flatMap(({ text, sourceId }) => [
    ...(contains(documents.get(sourceId)?.text ?? '', text) ? [] : [`Quote “${text}” is not in ${sourceId}`]),
    ...(wordCount(text) < wordLimit ? [] : [`Quote “${text}” has ${wordLimit} words or more`]),
  ]);
}

export function findRepeatedSources(quotes: Quote[]): string[] {
  const sourceIds = quotes.map((quote) => quote.sourceId);
  const repeated = new Set(sourceIds.filter((id, index) => sourceIds.indexOf(id) !== index));
  return [...repeated].map((id) => `More than one quote from ${id}`);
}
