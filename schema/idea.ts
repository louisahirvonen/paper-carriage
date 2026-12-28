import { z } from 'zod';
import { text } from './cards';
import { memorySchema } from './memory';

const link = z.url({ protocol: /^https$/ });

export const ideaSchema = z.object({
  question: text,
  problem: text,
  seenIn: memorySchema.min(1),
  specialistPublishers: z.number().int().positive(),
  pressItems: z.number().int().nonnegative(),
  parallels: z
    .array(
      z.object({
        field: text,
        institution: text,
        lesson: text,
        limits: text,
        evidence: text.nullable(),
        reference: link,
        officialLinks: z.array(link).min(1),
        fit: z.number().int().min(1).max(5),
        dropped: text.nullable(),
        rank: z.number().int().positive().nullable(),
      }),
    )
    .min(1),
});

export const ideasSchema = z.object({ edition: z.iso.date(), model: text, ideas: z.array(ideaSchema) });

export type Idea = z.infer<typeof ideaSchema>;
export type Ideas = z.infer<typeof ideasSchema>;
