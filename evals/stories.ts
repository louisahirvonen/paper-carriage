import { z } from 'zod';
import { slug, text } from '../schema/cards';
import { sourceKinds } from '../schema/trail';

const storySchema = z.object({
  id: slug,
  topic: text,
  tests: text,
  documents: z.array(z.object({ id: slug, publisher: text, kind: z.enum(sourceKinds), publishedAt: z.iso.date().nullable(), url: z.url() })).min(1),
});

export type EvalStory = z.infer<typeof storySchema>;

export const loadStories = async (): Promise<EvalStory[]> => z.array(storySchema).parse(await Bun.file('evals/stories.json').json());
