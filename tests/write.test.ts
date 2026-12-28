import { expect, test } from 'bun:test';
import type { Ask } from '../pipeline/model';
import { writeDraft } from '../pipeline/write/draft';
import { extractClaims, type SourceDocuments } from '../pipeline/write/extract';
import { sentenceCase } from '../pipeline/verify/copy';
import { headingWords } from '../pipeline/verify/headingWords';
import { findUnsupported } from '../pipeline/verify/support';
import { closestExcerpt, contains } from '../pipeline/verify/text';
import { trimDocument } from '../pipeline/write/trim';
import { loadStories } from '../evals/stories';

const replying = (replies: unknown[]): Ask => async ({ schema }) => schema.parse(replies.shift());
const documents: SourceDocuments = new Map([['report', { text: 'The agency found three faults on 4 May.', publishedAt: null, publisher: 'Agency' }]]);
const claim = { id: 'report-1', sourceId: 'report', text: 'The agency found three faults.', evidence: 'found three faults' };
const card = (body: string) => ({ heading: 'Three faults', body: [body] });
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

const plan = { opening: 'Three faults', contrast: 'None', cards: [1, 2, 3].map(() => ({ purpose: 'Purpose', claimIds: ['report-1', 'invented-9'] })) };
const allSupported = [1, 2, 3].map(() => verdicts(true, true));
const draft = (replies: unknown[]) => writeDraft(replying(replies), 'Topic', [claim], new Set());

test('a draft is planned, written, checked and edited', async () => {
  const wrong = card('The agency found nine faults.');
  const { first, final } = await draft([plan, { cards: [good, good, wrong] }, ...allSupported, { cards: [good, good, good] }, ...allSupported]);
  expect(first.map(({ problems }) => problems.length)).toEqual([0, 0, 1]);
  expect(final.every(({ problems }) => problems.length === 0)).toBe(true);
  expect(final[0]!.card.claimIds).toEqual(['report-1']);
});

test('an edit that makes a card worse is not used', async () => {
  const worse = card('The agency found nine faults.');
  const { final } = await draft([plan, { cards: [good, good, good] }, ...allSupported, { cards: [good, worse, good] }, ...allSupported]);
  expect(final.map(({ card }) => card.body[0])).toEqual([good.body[0], good.body[0], good.body[0]]);
});

test('a sentence that goes beyond its claims is reported on its own card', async () => {
  const passages = [{ sentences: ['Three faults were found.'], claims: [claim.text] }, { sentences: ['Three faults.', 'Haste caused them.'], claims: [claim.text] }];
  expect(await findUnsupported(replying([verdicts(true), verdicts(true, false)]), passages)).toEqual([[], ['Goes beyond its claims: “Haste caused them.” (a cause)']]);
  expect(findUnsupported(replying([verdicts(true), verdicts(true)]), passages)).rejects.toThrow();
});

test('long evidence is checked whole and stored short', async () => {
  const sentence = `${'Some opening words come first here. '.repeat(5)}The agency found three faults on 4 May.`;
  const long: SourceDocuments = new Map([['report', { text: sentence, publishedAt: null, publisher: 'Agency' }]]);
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

test('a quote matches despite its hyphens or a final full stop, but not different words', () => {
  const source = 'It uses a third-party review, which began in May.';
  expect(contains(source, 'a third\u2011party review.')).toBe(true);
  expect(contains(source, 'a third-party audit.')).toBe(false);
});
