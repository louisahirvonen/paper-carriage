import { describe, expect, test } from 'bun:test';
import { Glob } from 'bun';
import { buildLibrary } from '../schema/library';

const read = async (pattern: string): Promise<Record<string, unknown>> => {
  const paths = [...new Glob(pattern).scanSync('.')];
  return Object.fromEntries(await Promise.all(paths.map(async (path) => [path, await Bun.file(path).json()])));
};
const files = { days: await read('days/*.json'), trails: await read('trails/*.json') };

describe('library', () => {
  test('accepts all published content, newest day first', () => {
    const { editions } = buildLibrary(files);
    const dates = editions.map((edition) => edition.date);
    expect(dates).toEqual(dates.toSorted().reverse());
  });

  test('rejects a day that lists a missing trail', () => {
    const days = { day: { date: '2026-12-28', mainPoint: 'Nothing', claimIds: [], trailIds: ['missing'], quiet: false } };
    expect(() => buildLibrary({ ...files, days })).toThrow('unknown trail missing');
  });

  test('names the file that is invalid', () => {
    expect(() => buildLibrary({ days: { 'days/broken.json': {} }, trails: {} })).toThrow('days/broken.json');
  });
});
