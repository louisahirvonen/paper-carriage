import { z } from 'zod';

export const slug = z.string().regex(/^[a-z0-9-]+$/);
export const text = z.string().trim().min(1);
export const prose = z.array(text);
export const claimIds = z.array(slug);

export const tones = ['red', 'ink', 'sky', 'yellow', 'pink', 'paper'] as const;
export const marks = ['red', 'ink', 'pink', 'rust', 'grey', 'white'] as const;

export const objectIds = [
  'suitcase', 'first-aid-box', 'clock', 'model-plane', 'calendar', 'vial', 'chip', 'gavel', 'key', 'telephone', 'letter', 'camera', 'server',
] as const;

const mark = z.enum(marks);
const claimStatus = z.enum(['confirmed', 'reported', 'disputed', 'analysis']);

const quote = z.object({ lead: text.optional(), text, by: text.optional() });

export const barsData = z.object({
  title: text.optional(),
  unit: text,
  items: z
    .array(z.object({ label: text, value: z.number().nonnegative(), mark: mark.default('ink') }))
    .min(3)
    .max(7),
});

const panels = z.object({
  layout: z.enum(['figures', 'options', 'contrast']),
  items: z.array(z.object({ title: text, body: text })).min(2).max(4),
});

const base = z.object({
  tone: z.enum(tones),
  heading: text,
  body: prose.default([]),
  quote: quote.optional(),
  after: prose.default([]),
  basis: text,
  conflict: text.optional(),
  nextTrail: z.object({ label: text, trailId: slug }).optional(),
  claimIds,
  paperIds: z.array(slug).default([]),
  questionIds: z.array(slug).default([]),
});

const card = <Type extends string, Data extends z.ZodType>(type: Type, data: Data) =>
  base.extend({ type: z.literal(type), data });

export const cardSchema = z.discriminatedUnion('type', [
  card('cover', z.object({ startLabel: text, scene: z.enum(['escape']).optional() })),
  card('narrative', z.object({ panels: panels.optional(), picture: z.enum(objectIds).optional() })),
  card(
    'guess',
    z.object({
      unit: text,
      answer: z.number().positive(),
      answerLabel: text,
      series: z.array(z.object({ label: text, value: z.number().int().positive(), mark })).min(1),
      dotsCaption: text,
    }),
  ),
  card(
    'dots',
    z.object({
      total: z.number().int().positive(),
      description: text,
      stages: z
        .array(
          z.object({
            label: text,
            caption: text,
            groups: z.array(z.object({ upTo: z.number().int().positive(), mark })),
          }),
        )
        .min(1),
    }),
  ),
  card(
    'bars',
    barsData.extend({ stats: z.array(z.object({ value: text, label: text })).default([]) }),
  ),
  card('timeline', z.object({ events: z.array(z.object({ date: text, text, status: text })).min(4) })),
  card(
    'lanes',
    z.object({
      lanes: z.tuple([text, text]),
      events: z
        .array(z.object({ date: text, lane: z.enum(['first', 'second', 'both']), text }))
        .min(4),
    }),
  ),
  card(
    'compare',
    z.object({
      layout: z.enum(['tabs', 'case-rows', 'case-columns']),
      caseLabel: text,
      attributes: z.array(text).min(2),
      cases: z.array(z.object({ name: text, values: z.array(text) })).min(2).max(4),
      sidebar: z.object({ title: text, body: prose, quote, after: prose }).optional(),
    }),
  ),
  card(
    'decisions',
    z.object({
      decisions: z
        .array(z.object({ date: text, text, alternative: text, remark: text.optional() }))
        .min(3)
        .max(7),
    }),
  ),
  card(
    'two-readings',
    z.object({
      questionId: slug.optional(),
      readings: z.tuple([
        z.object({ title: text, body: text, objection: text.optional() }),
        z.object({ title: text, body: text, objection: text.optional() }),
      ]),
    }),
  ),
  card(
    'futures',
    z.object({ futures: z.array(z.object({ title: text, body: prose, watchFor: text })).length(2) }),
  ),
  card('profile', z.object({})),
]);

export { claimStatus };
export type Card = z.infer<typeof cardSchema>;
export type CardOf<Type extends Card['type']> = Extract<Card, { type: Type }>;
export type ObjectId = (typeof objectIds)[number];
export type Tone = (typeof tones)[number];
export type Mark = (typeof marks)[number];
export type BarItem = z.infer<typeof barsData>['items'][number];
