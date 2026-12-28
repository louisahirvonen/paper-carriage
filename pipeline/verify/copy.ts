import { plainText } from '../../schema/richText';
import type { Claim } from './claims';
import { type OrdinaryWords, unsupportedFacts } from './facts';

const longWord = /^\p{L}{4,}/u;

export const checkCopy = (copy: string, claims: Pick<Claim, 'text' | 'evidence'>[], ordinaryWords?: OrdinaryWords): string[] =>
  unsupportedFacts(plainText(copy), claims.map((claim) => `${claim.text}\n${claim.evidence}`).join('\n'), ordinaryWords).map(
    (fact) => `“${fact}” is not in the linked claims`,
  );

export function sentenceCase(heading: string, support: string, ordinaryWords: OrdinaryWords): string {
  const words = heading.split(' ');
  const isTitleCase = words.length > 1 && words.every((word) => !longWord.test(word) || /^\p{Lu}/u.test(word));
  if (!isTitleCase) return heading;
  const written = new Set(support.match(/[\p{L}\p{N}]+/gu));
  return words
    .map((word, index) => {
      const bare = word.match(/[\p{L}\p{N}]+/u)?.[0] ?? '';
      return index > 0 && ordinaryWords.has(bare.toLowerCase()) && !written.has(bare) ? word.toLowerCase() : word;
    })
    .join(' ');
}
