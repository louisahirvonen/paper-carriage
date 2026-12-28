import { z } from 'zod';
import { text } from './cards';
import { sourceKinds } from './trail';

export const memorySchema = z.array(
  z.object({ title: text, url: z.url(), publisher: text, kind: z.enum(sourceKinds), listedAt: z.iso.date() }),
);

export type MemoryItem = z.infer<typeof memorySchema>[number];
