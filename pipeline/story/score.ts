import type { Storyline } from '../../schema/storyline';
import type { Item } from '../sources/item';
import type { Candidate } from './group';
import { isCommentary, isMainlyAboutAi, isOrdinaryCyberattack, relevanceOf } from './relevance';

const hasFigure = /\d/;
const hasDispute = /\b(accus|appeal|backlash|block|challeng|critici|delay|disput|fine[ds]\b|halt|investigat|lawsuit|oppos|overrul|reject|resist|su(?:e|es|ed|ing)\b|veto)/i;
const maximumPublishers = 4;

const weights = { source: 3, publishers: 2.5, relevance: 4, storyline: 1.5, figure: 0.5, dispute: 1, commentary: -3, cyberattack: -3 } as const;

const sourceStrength: Record<Item['source']['kind'], number> = {
  official: 1,
  research: 0.8,
  company: 0.5,
  analysis: 0.2,
  advocacy: 0.2,
  press: 0,
};

export type Reasons = Record<keyof typeof weights, number>;
export type Story = { lead: Candidate; items: Item[]; storylineId: string | null; score: number; reasons: Reasons };

export const canLead = ({ item }: Candidate): boolean => item.source.role !== 'supporting' && isMainlyAboutAi(item);

export const hasEnoughSources = ({ items }: Story): boolean =>
  items.some((item) => ['official', 'research', 'company'].includes(item.source.kind) && item.source.role === 'leading') ||
  new Set(items.map((item) => item.source.publisher)).size > 1;

const rankOf = ({ item }: Candidate): number => sourceStrength[item.source.kind] + relevanceOf(item) - (isCommentary(item) ? 1 : 0);

export function scoreStory(group: Candidate[], storylines: Storyline[]): Story {
  const leaders = group.filter(canLead).sort((a, b) => rankOf(b) - rankOf(a));
  const lead = leaders[0];
  if (!lead) throw new Error('A story needs an item that can lead it');

  const items = [lead, ...group.filter((candidate) => candidate !== lead)].map(({ item }) => item);
  const copy = items.map((item) => `${item.title} ${item.summary}`).join(' ');
  const storyline = storylines.find(({ keywords }) => keywords.some((keyword) => new RegExp(`\\b${keyword}(?:s|es)?\\b`, 'i').test(copy)));
  const publishers = Math.min(new Set(items.map((item) => item.source.publisher)).size, maximumPublishers);

  const strengths: Reasons = {
    source: Math.max(...leaders.map(({ item }) => sourceStrength[item.source.kind])),
    publishers: (publishers - 1) / (maximumPublishers - 1),
    relevance: relevanceOf(lead.item),
    storyline: Number(storyline !== undefined),
    figure: Number(hasFigure.test(copy)),
    dispute: Number(hasDispute.test(copy)),
    commentary: Number(isCommentary(lead.item)),
    cyberattack: Number(isOrdinaryCyberattack(lead.item.title, copy)),
  };
  const reasons = Object.fromEntries(
    Object.entries(strengths).map(([name, strength]) => [name, Math.round(strength * weights[name as keyof Reasons] * 100) / 100]),
  ) as Reasons;
  const score = Object.values(reasons).reduce((sum, value) => sum + value, 0);
  return { lead, items, storylineId: storyline?.id ?? null, score, reasons };
}
