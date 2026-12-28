import { describe, expect, test } from 'bun:test';
import { parseRichText } from '../schema/richText';
import { parseRecords } from '../site/client/store';
import { describeGuess, guessFromSlider } from '../site/lib/guess';

describe('rich text', () => {
  test('splits text, emphasis and links', () => {
    expect(parseRichText('See **this** or [that](aside:other).')).toEqual([
      { kind: 'text', text: 'See ' },
      { kind: 'strong', text: 'this' },
      { kind: 'text', text: ' or ' },
      { kind: 'aside', text: 'that', id: 'other' },
      { kind: 'text', text: '.' },
    ]);
  });

  test('treats markup and web links as plain text', () => {
    const input = '<script>alert(1)</script> [click](https://example.com)';
    expect(parseRichText(input)).toEqual([{ kind: 'text', text: input }]);
  });
});

describe('guess', () => {
  test('covers ten to a million', () => {
    expect([guessFromSlider(0), guessFromSlider(40), guessFromSlider(100)]).toEqual([10, 1000, 1_000_000]);
  });

  test('describes the distance from the answer', () => {
    expect(describeGuess(17_000, 17_600)).toContain('Very close');
    expect(describeGuess(1000, 17_600)).toContain('18 times higher');
    expect(describeGuess(35_200, 17_600)).toContain('2.0 times the real number');
  });
});

describe('stored reading history', () => {
  test('survives missing, broken and unexpected data', () => {
    expect(parseRecords(null)).toEqual({});
    expect(parseRecords('{broken')).toEqual({});
    expect(parseRecords('[]')).toEqual({});
    expect(parseRecords('{"a":{"card":2,"answers":[],"papers":"x"}}').a).toMatchObject({ card: 2, answers: {}, papers: [] });
  });
});
