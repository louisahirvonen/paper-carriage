import { z } from 'zod';
import { claimIds, text } from './cards';
import { type Day, daySchema } from './day';
import { type Trail, trailSchema } from './trail';

export const queuedSchema = z.strictObject({
  mainPoint: text,
  claimIds,
  useBy: z.iso.date().nullable(),
  trail: z.looseObject({ reviewedBy: text, id: z.never().optional(), date: z.never().optional() }),
});

export type Queued = z.infer<typeof queuedSchema>;

export function publish({ mainPoint, claimIds, trail }: Queued, slug: string, date: string): { trail: Trail; day: Day } {
  const id = `${date}-${slug}`;
  return {
    trail: trailSchema.parse({ ...trail, id, date }),
    day: daySchema.parse({ date, mainPoint, claimIds, trailIds: [id], quiet: false }),
  };
}
