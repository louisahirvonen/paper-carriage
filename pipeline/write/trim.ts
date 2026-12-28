import { factsIn } from '../verify/facts';

const openingLength = 2_500;
const longestParagraph = 1_500;

const weightOf = (paragraph: string): number => {
  const { dates, numbers, names } = factsIn(paragraph);
  return dates.length * 2 + numbers.length + Math.min(names.length, 3) + (/[“"]/.test(paragraph) ? 1 : 0);
};

export function trimDocument(text: string, budget: number): string {
  if (text.length <= budget) return text;
  const paragraphs = text
    .split('\n')
    .flatMap((paragraph) => paragraph.match(new RegExp(`.{1,${longestParagraph}}(?:\\s|$)`, 'g')) ?? [])
    .map((paragraph) => paragraph.trim());
  const kept = new Set<number>();
  let length = 0;
  const keep = (index: number) => {
    if (kept.has(index) || length + paragraphs[index]!.length > budget) return;
    kept.add(index);
    length += paragraphs[index]!.length + 1;
  };
  for (let index = 0; index < paragraphs.length && length < openingLength; index++) keep(index);
  const byWeight = paragraphs.map((paragraph, index) => ({ index, weight: weightOf(paragraph) })).sort((a, b) => b.weight - a.weight);
  for (const { index } of byWeight) keep(index);
  return [...kept].sort((a, b) => a - b).map((index) => paragraphs[index]).join('\n');
}
