import { describe, expect, test } from 'bun:test';
import type { MemoryItem } from '../schema/memory';
import type { Run } from '../schema/run';
import { chooseDeepDive } from '../pipeline/deepDive/choose';
import { loadParallels } from '../pipeline/deepDive/parallels';
import { isQuotedFrom, suggestIdeas } from '../pipeline/deepDive/suggest';
import { isSameName } from '../pipeline/deepDive/wikipedia';
import type { Ask } from '../pipeline/model';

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
    ]);
    expect(rest).toEqual([]);
    expect(idea).toMatchObject({ specialistPublishers: 2, pressItems: 1 });
    expect(idea?.parallels.map((item) => item.institution)).toEqual(['Real Board']);
  });

  test('drops a parallel with a weak fit or a quote that is not in the article', async () => {
    const start = [{ questions: [question] }, { problem: 'Inspectors are paid by those they inspect.' }, { parallels: [suggestion('Real Board')] }];
    expect(await suggest([...start, review('pays its own inspectors, so that owners', 2)])).toEqual([]);
    expect(await suggest([...start, review('It abolished every conflict of interest')])).toEqual([]);
  });

  test('drops questions from one publisher and problems that still mention AI', async () => {
    expect(await suggest([{ questions: [{ ...question, headlines: [1] }] }])).toEqual([]);
    expect(await suggest([{ questions: [question] }, { problem: 'AI models are hard to inspect.' }])).toEqual([]);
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
