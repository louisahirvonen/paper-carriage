import type { Day } from '../schema/day';
import { type Queued, queuedSchema } from '../schema/queued';
import { shiftDate } from './edition';

const daysBetweenStories = 3;

export type Next = { due: string | null; expired: string[]; next: { file: string; slug: string; queued: Queued } | null };

export function nextInQueue(files: Record<string, unknown>, days: Day[], today: string): Next {
  const latest = days.filter((day) => !day.quiet).map((day) => day.date).sort().at(-1);
  const due = latest ? shiftDate(latest, daysBetweenStories) : today;
  if (due > today) return { due, expired: [], next: null };

  const waiting = Object.entries(files)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([file, content]) => ({ file, slug: file.replace(/^\d+-|\.json$/g, ''), queued: queuedSchema.parse(content) }));
  const isExpired = ({ queued }: (typeof waiting)[number]) => queued.useBy !== null && queued.useBy < today;
  return { due: null, expired: waiting.filter(isExpired).map(({ file }) => file), next: waiting.find((item) => !isExpired(item)) ?? null };
}
