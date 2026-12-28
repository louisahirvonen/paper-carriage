import { describe, expect, test } from 'bun:test';
import type { MemoryItem } from '../schema/memory';
import type { Run } from '../schema/run';
import { chooseDeepDive } from '../pipeline/deepDive/choose';
import { loadParallels } from '../pipeline/deepDive/parallels';
import { rankParallels } from '../pipeline/deepDive/rank';
import { isQuotedFrom, suggestIdeas } from '../pipeline/deepDive/suggest';
import { isSameName } from '../pipeline/deepDive/wikipedia';
import type { Ask } from '../pipeline/model';
import type { Idea } from '../schema/idea';

const headline = (title: string, publisher: string, rest: Partial<MemoryItem> = {}): MemoryItem => ({
  title,
  url: `https://example.org/${publisher}`,
  publisher,
  kind: 'research',
  listedAt: '2026-12-20',
  ...rest,
});

const parallel = (id: string, keywords: string[]) => ({
  id,
  keywords,
  field: 'Field',
  problem: 'Problem',
  aiQuestion: 'Question?',
  precedent: 'Precedent',
  limits: 'Limits',
  sources: [{ publisher: 'Publisher', url: 'https://example.org' }],
});

const runWith = (edition: string, parallelId: string): Run => ({
  edition,
  startedAt: '2026-12-20T00:00:00Z',
  finishedAt: '2026-12-20T00:00:00Z',
  itemsCollected: 0,
  failedSources: [],
  chosen: null,
  deepDive: { parallelId, because: [headline('A', 'a')] },
  runnersUp: [],
});

test('the parallels are valid', async () => {
  expect((await loadParallels()).length).toBeGreaterThan(0);
});

describe('choosing a deep dive', () => {
  const parallels = [parallel('audits', ['audit']), parallel('recalls', ['recall'])];
  const memory = [headline('AI audits today', 'a'), headline('Who will audit AI?', 'b'), headline('AI recall', 'c'), headline('AI recalls', 'c')];

  test('needs recent items from several publishers', () => {
    expect(chooseDeepDive(parallels, memory, [], '2026-12-22')?.parallelId).toBe('audits');
    expect(chooseDeepDive(parallels, memory, [], '2027-01-20')).toBeNull();
    expect(chooseDeepDive([parallels[1]!], memory, [], '2026-12-22')).toBeNull();
  });

  test('waits between deep dives and does not repeat one', () => {
    expect(chooseDeepDive(parallels, memory, [runWith('2026-12-21', 'other')], '2026-12-22')).toBeNull();
    expect(chooseDeepDive(parallels, memory, [runWith('2026-12-10', 'audits')], '2026-12-22')).toBeNull();
  });
});

describe('suggesting ideas', () => {
  const memory = [headline('AI audits today', 'a'), headline('Who will audit AI?', 'b'), headline('AI audit scandal', 'c', { kind: 'press' })];
  const replying = (replies: unknown[]): Ask => async ({ schema }) => schema.parse(replies.shift());
  const question = { question: 'Who audits the auditors?', headlines: [1, 2, 99], keywords: ['audit', 'auditor'] };
  const article = 'The Real Board pays its own inspectors, so that owners cannot choose them.';
  const review = (quote: string, fit = 5) => ({ objection: 'Objection', quote, fit });
  const suggestion = (institution: string) => ({ field: 'Shipping', institution, lesson: 'Lesson', limits: 'Limits' });
  const findReference = async (name: string) =>
    name === 'Real Board' ? { title: name, url: 'https://en.wikipedia.org/wiki/Real_Board', officialLinks: ['https://example.gov'] } : null;
  const suggest = (replies: unknown[]) => suggestIdeas(memory, { ask: replying(replies), findReference, readArticle: async () => article, avoid: [] });

  test('keeps real institutions and counts who raised the question', async () => {
    const [idea, ...rest] = await suggest([
      { questions: [question] },
      { problem: 'Inspectors are paid by those they inspect.' },
      { parallels: [suggestion('Invented Council'), suggestion('Real Board')] },
      review('pays its own inspectors, so that owners'),
      { picks: [{ reason: 'Reason', number: 1 }] },
    ]);
    expect(rest).toEqual([]);
    expect(idea).toMatchObject({ specialistPublishers: 2, pressItems: 1 });
    expect(idea?.parallels).toMatchObject([{ institution: 'Real Board', limits: 'Objection', rank: 1, dropped: null }]);
  });

  test('saves but never ranks an unrelated parallel or one with an invented quote', async () => {
    const start = [{ questions: [question] }, { problem: 'Inspectors are paid by those they inspect.' }, { parallels: [suggestion('Real Board')] }];
    const [unrelated] = await suggest([...start, review('pays its own inspectors, so that owners', 1)]);
    expect(unrelated?.parallels).toMatchObject([{ rank: null, dropped: 'Unrelated, or contradicted by its article' }]);
    const [invented] = await suggest([...start, review('It abolished every conflict of interest')]);
    expect(invented?.parallels).toMatchObject([{ rank: null, evidence: null, dropped: 'No exact quote from its article' }]);
  });

  test('drops questions from one publisher and problems that still mention AI', async () => {
    expect(await suggest([{ questions: [{ ...question, headlines: [1] }] }])).toEqual([]);
    expect(await suggest([{ questions: [question] }, { problem: 'AI models are hard to inspect.' }])).toEqual([]);
  });
});

describe('ranking ideas', () => {
  const candidate = (institution: string, fit: number, dropped: string | null = null) => ({
    field: 'Field', institution, lesson: 'Lesson', limits: 'Objection', evidence: 'Evidence', reference: 'https://example.org', officialLinks: ['https://example.gov'], fit, dropped, rank: null,
  });
  const idea = (parallels: Idea['parallels']): Idea => ({ question: 'Question?', problem: 'Problem', seenIn: [headline('A', 'a')], specialistPublishers: 1, pressItems: 0, parallels });
  const ideas = [idea([candidate('A', 2), candidate('B', 3)]), idea([candidate('Dropped', 5, 'Reason'), candidate('A', 4), candidate('C', 3), candidate('D', 2)])];
  const picking = (...numbers: number[]): Ask => async ({ schema }) => schema.parse({ picks: numbers.map((number) => ({ reason: 'Reason', number })) });
  const ranked = (result: Idea[]) =>
    result.flatMap(({ parallels }) => parallels).filter(({ rank }) => rank).sort((a, b) => a.rank! - b.rank!).map(({ institution, fit }) => `${institution}${fit}`);

  test('follows the comparison and leaves dropped parallels out', async () => {
    expect(ranked(await rankParallels(ideas, picking(5, 2, 1)))).toEqual(['D2', 'B3', 'A2']);
  });

  test('replaces a repeated institution with the next best fit', async () => {
    expect(ranked(await rankParallels(ideas, picking(1, 3, 2)))).toEqual(['A2', 'B3', 'C3']);
  });

  test('ranks by fit when the comparison fails', async () => {
    expect(ranked(await rankParallels(ideas, picking(99)))).toEqual(['A4', 'B3', 'C3']);
  });
});

test('a quote must be in the article, whatever the quote marks', () => {
  expect(isQuotedFrom('It’s the  owner who pays for it.', "it's the owner who pays")).toBe(true);
  expect(isQuotedFrom('It’s the owner who pays for it.', 'the owner')).toBe(false);
});

test('an article must match the name the model gave', () => {
  expect(isSameName('National Transportation Safety Board', 'National Transportation Safety Board')).toBe(true);
  expect(isSameName('Global Institute for Honest Shipping', 'Shipping')).toBe(false);
});
