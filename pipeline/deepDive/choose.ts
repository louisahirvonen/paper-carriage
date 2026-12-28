import type { MemoryItem } from '../../schema/memory';
import type { Parallel } from '../../schema/parallel';
import type { Run } from '../../schema/run';
import { shiftDate } from '../edition';
import { mentionsAny } from '../story/relevance';

const topicalDays = 14;
const daysBetweenDeepDives = 3;
const publishersNeeded = 2;
const reasonsKept = 3;

type DeepDive = NonNullable<Run['deepDive']>;

const onePerPublisher = (items: MemoryItem[]): MemoryItem[] => [...new Map(items.map((item) => [item.publisher, item])).values()];

export function chooseDeepDive(parallels: Parallel[], memory: MemoryItem[], pastRuns: Run[], edition: string): DeepDive | null {
  const past = pastRuns.flatMap((run) => (run.deepDive ? [{ edition: run.edition, parallelId: run.deepDive.parallelId }] : []));
  if (past.some((dive) => dive.edition > shiftDate(edition, -daysBetweenDeepDives))) return null;

  const recent = memory
    .filter((item) => item.listedAt > shiftDate(edition, -topicalDays))
    .sort((a, b) => a.listedAt.localeCompare(b.listedAt));
  const [best] = parallels
    .filter((parallel) => !past.some((dive) => dive.parallelId === parallel.id))
    .map((parallel) => ({
      parallelId: parallel.id,
      because: onePerPublisher(recent.filter((item) => mentionsAny(item.title, parallel.keywords))),
    }))
    .filter((dive) => dive.because.length >= publishersNeeded)
    .sort((a, b) => b.because.length - a.because.length);
  return best ? { ...best, because: best.because.slice(-reasonsKept) } : null;
}
