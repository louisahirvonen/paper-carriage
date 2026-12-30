import { describe, expect, test } from 'bun:test';
import { trailSchema } from '../schema/trail';
import { checkTrail, textOf } from '../pipeline/verify/trail';

const article = 'The regulator fined Acme €30 million on 8 July. “We will appeal,” said its lawyer. Anthropic supported the rule.';
const documents = new Map([['report', { text: article, publishedAt: '2026-07-09' }]]);

const trailWith = (body: string, conflict?: string) =>
  trailSchema.parse({
    id: '2026-07-10-the-fine', date: '2026-07-10', title: 'The fine', question: 'Who pays?', standfirst: 'A fine lands.',
    readingMinutes: 3, storylineId: 'fines', tier: 'short', origin: 'automatic', reviewedBy: null, object: 'clock',
    modelsUsed: [{ name: 'Claude', maker: 'Anthropic' }],
    sources: [{ id: 'report', publisher: 'The Paper', title: 'Acme fined', url: 'https://example.org/fine', publishedAt: '2026-07-09', fetchedAt: '2026-07-10', kind: 'press' }],
    claims: [
      { id: 'fine', text: 'The regulator fined Acme €30 million on 8 July.', sourceId: 'report', evidence: 'The regulator fined Acme €30 million on 8 July.', status: 'confirmed' },
      { id: 'appeal', text: 'The lawyer said they would appeal.', sourceId: 'report', evidence: 'We will appeal,” said its lawyer', status: 'confirmed' },
    ],
    cards: [
      { type: 'cover', tone: 'red', heading: 'The fine', basis: 'Press report', claimIds: ['fine'], data: { startLabel: 'Start' }, conflict },
      { type: 'narrative', tone: 'paper', heading: 'What happened', basis: 'Press report', claimIds: ['fine', 'appeal'], body: [body], data: {} },
      { type: 'narrative', tone: 'sky', heading: 'What comes next', basis: 'Press report', claimIds: ['appeal'], body: ['The lawyer said they would appeal.'], data: {} },
    ],
  });

const problemsIn = (body: string, conflict?: string) => checkTrail(trailWith(body, conflict), documents).problems;

describe('a whole draft', () => {
  test('passes when every fact and quote has a source', () => {
    expect(problemsIn('Acme was fined €30 million. “We will appeal,” its lawyer said.')).toEqual([]);
  });

  test('fails on a wrong figure, an invented quote and hype', () => {
    expect(problemsIn('Acme was fined €40 million.')).toEqual(['What happened: “40000000” is not in the linked claims']);
    expect(problemsIn('Its lawyer said “we are sorry”.')).toEqual(['What happened: “we are sorry” is not in a linked source']);
    expect(problemsIn('It was a stunning fine.')).toEqual(['What happened: Hype: “stunning”']);
  });

  test('fails on a card too long to read on a phone', () => {
    expect(problemsIn('Acme was fined. '.repeat(60))).toEqual(['What happened: 182 words, and the limit is 150']);
  });

  test('fails when a source could not be read', () => {
    expect(checkTrail(trailWith('Acme was fined.'), new Map()).problems).toContain('Claim fine: report was not fetched');
  });

  test('requires a disclosure when the model maker is part of the story', () => {
    const body = 'Anthropic supported the rule.';
    expect(problemsIn(body)).toEqual(['Anthropic is part of the story, so a card must disclose the conflict']);
    expect(problemsIn(body, 'Written with a model made by Anthropic, which supported the rule.')).toEqual([]);
  });

  test('gives a reader the words without the workings', () => {
    const text = textOf(trailWith('Acme was fined.'));
    expect(text).toContain('Card 2\nWhat happened\nAcme was fined.');
    expect(text).not.toContain('narrative');
    expect(text).not.toContain('Press report');
  });
});
