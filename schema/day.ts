import { z } from 'zod';
import { text } from './cards';

const maxTrailsPerDay = 3;

export const daySchema = z
  .object({
    date: z.iso.date(),
    mainPoint: text,
    claimIds: z.array(z.string()),
    trailIds: z.array(z.string()).max(maxTrailsPerDay),
    quiet: z.boolean(),
  })
  .refine((day) => day.quiet === (day.trailIds.length === 0), 'A day is quiet exactly when it has no trails');

export type Day = z.infer<typeof daySchema>;
