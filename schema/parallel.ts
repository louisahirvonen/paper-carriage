import { z } from 'zod';
import { slug, text } from './cards';

export const parallelsSchema = z
  .array(
    z.object({
      id: slug,
      field: text,
      problem: text,
      aiQuestion: text,
      precedent: text,
      limits: text,
      keywords: z.array(text).min(1),
      sources: z.array(z.object({ publisher: text, url: z.url({ protocol: /^https$/ }) })).min(1),
    }),
  )
  .refine((parallels) => new Set(parallels.map(({ id }) => id)).size === parallels.length, 'Duplicate parallel id');

export type Parallel = z.infer<typeof parallelsSchema>[number];
