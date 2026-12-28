import { describe, expect, test } from 'bun:test';
import { trailSchema } from '../schema/trail';
import clocks from '../trails/2026-12-27-three-days-five-days-or-fifteen.json';

type Draft = Record<string, any>;

function problemsAfter(change: (trail: Draft) => void): string {
  const trail: Draft = structuredClone(clocks);
  change(trail);
  const result = trailSchema.safeParse(trail);
  return result.success ? '' : result.error.issues.map((issue) => issue.message).join('\n');
}

describe('trail schema', () => {
  test('accepts an unchanged trail', () => {
    expect(problemsAfter(() => {})).toBe('');
  });

  test('rejects a claim with an unknown source', () => {
    expect(problemsAfter((trail) => (trail.claims[0].sourceId = 'nobody'))).toContain('unknown source');
  });

  test('rejects a card that cites an unknown claim', () => {
    expect(problemsAfter((trail) => trail.cards[1].claimIds.push('invented'))).toContain('Unknown claim invented');
  });

  test('rejects a link to a side story that does not exist', () => {
    expect(problemsAfter((trail) => trail.cards[1].body.push('[here](aside:nowhere)'))).toContain('Unknown aside nowhere');
  });

  test('requires evidence for every claim in an automatic trail', () => {
    expect(problemsAfter((trail) => (trail.origin = 'automatic'))).toContain('has no evidence');
  });

  test('rejects evidence long enough to copy the article', () => {
    expect(problemsAfter((trail) => (trail.claims[0].evidence = 'word '.repeat(26)))).toContain('over 25 words');
  });

  test('rejects source links that are not https', () => {
    expect(problemsAfter((trail) => (trail.sources[0].url = 'javascript:alert(1)'))).not.toBe('');
  });

  test('requires a cover first', () => {
    expect(problemsAfter((trail) => trail.cards.reverse())).toContain('must be a cover');
  });
});
