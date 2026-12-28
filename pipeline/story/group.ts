import { type Item, normaliseUrl } from '../sources/item';
import { similarity, type Vector } from './embeddings';

export type Candidate = { item: Item; vector: Vector };

const sameEventSimilarity = 0.65;
const sharedTermsNeeded = 3;
const commonTermShare = 0.03;
const commonTermMinimum = 4;

const termsOf = (item: Item): Set<string> =>
  new Set(`${item.title} ${item.summary}`.replace(/https?:\S+/g, '').toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}-]{3,}/gu) ?? []);

function distinctiveTerms(items: Item[]): Set<string>[] {
  const terms = items.map(termsOf);
  const counts = new Map<string, number>();
  for (const set of terms) for (const term of set) counts.set(term, (counts.get(term) ?? 0) + 1);
  const limit = Math.max(commonTermMinimum, items.length * commonTermShare);
  return terms.map((set) => new Set([...set].filter((term) => counts.get(term)! <= limit)));
}

export function groupByEvent(candidates: Candidate[]): Candidate[][] {
  const terms = distinctiveTerms(candidates.map(({ item }) => item));
  const urls = candidates.map(({ item }) => normaliseUrl(item.url));
  const links = candidates.map(({ item }) => new Set(item.links.map(normaliseUrl)));

  const isSameEvent = (a: number, b: number): boolean => {
    const events = [candidates[a]!.item.eventUrl, candidates[b]!.item.eventUrl];
    if (events[0] && events[1]) return events[0] === events[1];
    if (links[a]!.has(urls[b]!) || links[b]!.has(urls[a]!)) return true;
    const shared = [...terms[a]!].filter((term) => terms[b]!.has(term)).length;
    return shared >= sharedTermsNeeded && similarity(candidates[a]!.vector, candidates[b]!.vector) >= sameEventSimilarity;
  };

  const groups: number[][] = [];
  for (const index of candidates.keys()) {
    const group = groups.find((members) => members.filter((member) => isSameEvent(member, index)).length * 2 >= members.length);
    if (group) group.push(index);
    else groups.push([index]);
  }
  return groups.map((members) => members.map((index) => candidates[index]!));
}
