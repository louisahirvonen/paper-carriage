import { expect, test } from 'bun:test';
import type { Ask } from '../pipeline/model';
import type { Documents } from '../pipeline/verify/claims';
import { writeDraft } from '../pipeline/write/draft';
import { extractClaims } from '../pipeline/write/extract';
import { sentenceCase } from '../pipeline/verify/copy';
import { headingWords } from '../pipeline/verify/headingWords';
import { findUnsupported } from '../pipeline/verify/support';
import { closestExcerpt } from '../pipeline/verify/text';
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

const verdicts = (...supported: boolean[]) => ({ verdicts: supported.map((value) => ({ added: value ? '' : 'a cause', supported: value })) });

test('a draft with problems is rewritten once', async () => {
  const wrong = card('The agency found nine faults.');
  const allSupported = verdicts(true, true, true, true, true, true);
  const replies = [{ cards: [good, good, wrong] }, allSupported, { cards: [good, good, good] }, allSupported];
  const { first, final } = await writeDraft(replying(replies), 'Topic', [claim], new Set());
  expect(first.map(({ problems }) => problems.length)).toEqual([0, 0, 1]);
  expect(final.every(({ problems }) => problems.length === 0)).toBe(true);
});

test('a sentence that goes beyond its claims is reported on its own card', async () => {
  const passages = [{ sentences: ['Three faults were found.'], claims: [claim.text] }, { sentences: ['Three faults.', 'Haste caused them.'], claims: [claim.text] }];
  expect(await findUnsupported(replying([verdicts(true, true, false)]), passages)).toEqual([[], ['Goes beyond its claims: “Haste caused them.” (a cause)']]);
  expect(findUnsupported(replying([verdicts(true, true)]), passages)).rejects.toThrow();
});

test('long evidence is checked whole and stored short', async () => {
  const sentence = `${'Some opening words come first here. '.repeat(5)}The agency found three faults on 4 May.`;
  const long: Documents = new Map([['report', { text: sentence, publishedAt: null }]]);
  const { accepted } = await extractClaims(replying([{ claims: [{ text: claim.text, evidence: sentence }] }]), 'Topic', long);
  expect(accepted[0]!.evidence.split(' ')).toHaveLength(25);
  expect(accepted[0]!.evidence).toContain('The agency found three faults');
  const altered = await extractClaims(replying([{ claims: [{ text: claim.text, evidence: sentence.replace('4 May', '5 May') }] }]), 'Topic', long);
  expect(altered.accepted).toEqual([]);
  expect(closestExcerpt('Three faults.', claim.text, 25)).toBe('Three faults.');
});

test('title case is undone without hiding a name', () => {
  const ordinary = new Set(['monitor', 'performance', 'act', 'review']);
  expect(sentenceCase('Monitor Performance Review', '', ordinary)).toBe('Monitor performance review');
  expect(sentenceCase('The AI Act Review', 'The AI Act applies.', ordinary)).toBe('The AI Act review');
  expect(sentenceCase('Review by Erik Berg', '', ordinary)).toBe('Review by Erik Berg');
});

test('a name in the story stays a name in a heading, even when it is also a word', () => {
  const words = headingWords(['The agency questioned Anthropic about its test.'], new Set());
  expect(words.has('evolution')).toBe(true);
  expect(words.has('anthropic')).toBe(false);
});
