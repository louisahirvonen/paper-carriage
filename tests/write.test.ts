import { expect, test } from 'bun:test';
import type { Ask } from '../pipeline/model';
import type { Documents } from '../pipeline/verify/claims';
import { writeDraft } from '../pipeline/write/draft';
import { extractClaims } from '../pipeline/write/extract';
import { trimDocument } from '../pipeline/write/trim';
import { loadStories } from '../evals/stories';

const replying = (replies: unknown[]): Ask => async ({ schema }) => schema.parse(replies.shift());
const documents: Documents = new Map([['report', { text: 'The agency found three faults on 4 May.', publishedAt: null }]]);
const claim = { id: 'report-1', sourceId: 'report', text: 'The agency found three faults.', evidence: 'found three faults' };
const card = (body: string) => ({ heading: 'Three faults', body: [body], claimIds: ['report-1'] });
const good = card('The agency found three faults.');

test('the test set is valid', async () => {
  expect((await loadStories()).length).toBeGreaterThan(0);
});

test('a long document keeps its opening and its most factual paragraphs, in order', () => {
  const filler = 'Nothing much is said here at all. '.repeat(20);
  const text = ['Opening line.', ...Array<string>(20).fill(filler), 'On 4 May 2026 the agency fined 12 firms €3 million.', filler].join('\n');
  const trimmed = trimDocument(text, 4_000);
  expect(trimmed.length).toBeLessThanOrEqual(4_000);
  expect(trimmed.startsWith('Opening line.')).toBe(true);
  expect(trimmed).toContain('fined 12 firms');
});

test('claims without real evidence are rejected', async () => {
  const claims = [{ text: claim.text, evidence: claim.evidence }, { text: claim.text, evidence: 'found nine faults' }];
  const { accepted, rejected } = await extractClaims(replying([{ claims }]), 'Topic', documents);
  expect(accepted).toEqual([claim]);
  expect(rejected).toHaveLength(1);
});

test('a draft with problems is rewritten once', async () => {
  const wrong = card('The agency found nine faults.');
  const { first, final } = await writeDraft(replying([{ cards: [good, good, wrong] }, { cards: [good, good, good] }]), 'Topic', [claim], new Set());
  expect(first.map(({ problems }) => problems.length)).toEqual([0, 0, 1]);
  expect(final.every(({ problems }) => problems.length === 0)).toBe(true);
});
