import { z } from 'zod';
import { slug, text } from './cards';
import { memorySchema } from './memory';
import { sourceKinds } from './trail';

const story = z.object({
  title: text,
  storylineId: slug.nullable(),
  score: z.number(),
  reasons: z.record(z.string(), z.number()),
  items: z.array(z.object({ title: text, url: z.url(), publisher: text, kind: z.enum(sourceKinds), publishedAt: z.iso.date().nullable() })).min(1),
});

export const runSchema = z.object({
  edition: z.iso.date(),
  startedAt: z.iso.datetime(),
  finishedAt: z.iso.datetime(),
  itemsCollected: z.number().int().nonnegative(),
  failedSources: z.array(z.object({ id: slug, error: text })),
  chosen: story.nullable(),
  deepDive: z.object({ parallelId: slug, because: memorySchema.min(1) }).nullable().default(null),
  runnersUp: z.array(story),
});

export type Run = z.infer<typeof runSchema>;
export type RunStory = z.infer<typeof story>;
