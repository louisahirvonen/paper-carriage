import { z } from 'zod';
import { slug, text } from './cards';

export const storylinesSchema = z.array(
  z.object({ id: slug, title: text, keywords: z.array(text).min(1), openQuestions: z.array(text) }),
);

export type Storyline = z.infer<typeof storylinesSchema>[number];
