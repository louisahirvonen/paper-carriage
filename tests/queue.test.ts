import { expect, test } from 'bun:test';
import { Glob } from 'bun';
import { nextInQueue } from '../pipeline/queue';
import type { Day } from '../schema/day';
import { publish, queuedSchema } from '../schema/queued';
import clocks from '../trails/2026-12-27-three-days-five-days-or-fifteen.json';

const { id, date, ...trail } = clocks;
const queued = { mainPoint: 'How soon should a lab own up?', claimIds: [], useBy: null as string | null, trail: { ...trail, reviewedBy: 'A reader' } };
const day = (date: string, quiet = false): Day => ({ date, mainPoint: 'A day', claimIds: [], trailIds: quiet ? [] : ['a'], quiet });

test('every waiting story is ready to publish', async () => {
  for (const name of new Glob('*.json').scanSync('queue')) {
    publish(queuedSchema.parse(await Bun.file(`queue/${name}`).json()), 'waiting', '2027-01-01');
  }
});

test('a story goes out three days after the last one, lowest number first', () => {
  const files = { '10-later.json': queued, '02-sooner.json': queued };
  const days = [day('2026-12-28'), day('2026-12-30', true)];
  expect(nextInQueue(files, days, '2026-12-30')).toMatchObject({ due: '2026-12-31', next: null });
  expect(nextInQueue(files, days, '2026-12-31').next?.slug).toBe('sooner');
});

test('a story past its use-by date is skipped', () => {
  const files = { '01-old.json': { ...queued, useBy: '2026-12-30' }, '02-new.json': { ...queued, useBy: '2026-12-31' } };
  const { expired, next } = nextInQueue(files, [], '2026-12-31');
  expect(expired).toEqual(['01-old.json']);
  expect(next?.slug).toBe('new');
});

test('an empty queue releases nothing', () => {
  expect(nextInQueue({}, [], '2026-12-31')).toEqual({ due: null, expired: [], next: null });
});

test('a released story gets its date, and an unreviewed one is refused', () => {
  const { trail, day } = publish(queuedSchema.parse(queued), 'owning-up', '2026-12-31');
  expect(trail.id).toBe('2026-12-31-owning-up');
  expect(day.trailIds).toEqual([trail.id]);
  expect(queuedSchema.safeParse({ ...queued, trail: { ...trail, id: undefined, date: undefined, reviewedBy: null } }).success).toBe(false);
});
