import { describe, expect, test } from 'bun:test';
import { trailSchema } from '../schema/trail';
import { buildProfile, profileSource } from '../site/lib/profile';
import feature from '../trails/2026-12-28-the-test-that-left-the-lab.json';

const source = profileSource(trailSchema.parse(feature));

describe('profile', () => {
  test('stays empty until there are three answers', () => {
    const profile = buildProfile(source, { safeguards: 0, worry: 2 }, {});
    expect(profile.answered).toBe(2);
    expect(profile.axes).toEqual([]);
    expect(profile.tensions).toEqual([]);
  });

  test('needs two answers before it places a reader on a scale', () => {
    const profile = buildProfile(source, { safeguards: 0, worry: 2, law: 0 }, {});
    expect(profile.axes).toEqual([]);
  });

  test('averages the answers on each scale', () => {
    const profile = buildProfile(source, { safeguards: 2, leniency: 2, january: 0, reporting: 0 }, {});
    expect(profile.axes.map((axis) => axis.position)).toEqual([1, 1]);
  });

  test('keeps the question about the law off the scales', () => {
    const profile = buildProfile(source, { law: 0, january: 0, leniency: 0 }, {});
    expect(profile.axes.flatMap((axis) => axis.basedOn.map((item) => item.question))).not.toContain(
      source.questions.find((question) => question.id === 'law')!.text,
    );
  });

  test('lists at most two tensions and the answers that changed', () => {
    const answers = { reporting: 2, safeguards: 1, leniency: 1 };
    const profile = buildProfile(source, answers, { ...answers, reporting: 0 });
    expect(profile.tensions).toHaveLength(2);
    expect(profile.changed).toHaveLength(1);
  });

  test('ignores a stored answer that no longer exists', () => {
    expect(buildProfile(source, { safeguards: 9, gone: 1 }, {}).answered).toBe(0);
  });
});
