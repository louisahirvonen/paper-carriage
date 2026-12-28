import englishWords from 'an-array-of-english-words';
import { factsIn, type OrdinaryWords } from './facts';
import { comparable } from './text';

export function headingWords(claimTexts: string[], ordinaryWords: OrdinaryWords): OrdinaryWords {
  const names = new Set(claimTexts.flatMap((text) => factsIn(text, ordinaryWords).names).flatMap((name) => comparable(name).split(/[^\p{L}\p{N}]+/u)));
  return new Set([...ordinaryWords, ...englishWords.filter((word) => !names.has(word))]);
}
