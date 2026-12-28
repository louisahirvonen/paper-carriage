import { z } from 'zod';
import { barsData, cardSchema, claimIds, claimStatus, prose, slug, text } from './cards';
import { dimensionIds } from './dimensions';
import { parseRichText } from './richText';

const isoDate = z.iso.date();
const maxEvidenceWords = 25;

export const sourceKinds = ['official', 'research', 'company', 'press', 'advocacy', 'analysis'] as const;

export const objectIds = ['suitcase', 'first-aid-box', 'clock', 'model-plane', 'calendar'] as const;

const source = z.object({
  id: slug,
  publisher: text,
  title: text,
  url: z.url({ protocol: /^https$/ }),
  publishedAt: isoDate.nullable(),
  fetchedAt: isoDate,
  kind: z.enum(sourceKinds),
});

const claim = z.object({
  id: slug,
  text,
  sourceId: slug,
  evidence: text
    .refine((value) => value.split(/\s+/).length <= maxEvidenceWords, `Evidence is over ${maxEvidenceWords} words`)
    .nullable(),
  status: claimStatus,
});

const aside = z.object({ id: slug, title: text, body: prose, note: text.optional(), claimIds });

const paper = z.object({
  id: slug,
  title: text,
  dateline: text,
  summary: prose,
  quote: text.optional(),
  contextFold: z.object({ title: text, body: prose }),
  laterNote: z.object({ unlockAtCard: z.number().int().positive(), text }).optional(),
  claimIds: claimIds.min(1),
});

const argument = z.object({ text, claimIds: claimIds.min(1) });

const question = z.object({
  id: slug,
  text,
  options: z
    .array(
      z.object({
        text,
        inYourCorner: argument.optional(),
        againstYou: argument.optional(),
        profileNote: text.optional(),
      }),
    )
    .min(2)
    .max(3),
  dimensions: z.partialRecord(z.enum(dimensionIds), z.array(z.number().min(-1).max(1))).default({}),
  context: barsData.extend({ note: text, claimIds: claimIds.min(1) }).optional(),
});

const tension = z.object({ when: z.record(slug, z.number().int().nonnegative()), text });

const trailShape = z.object({
  id: z.string().regex(/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/),
  date: isoDate,
  title: text,
  question: text,
  standfirst: text,
  readingMinutes: z.number().int().positive(),
  storylineId: slug,
  tier: z.enum(['full', 'short']),
  origin: z.enum(['prepared', 'automatic']),
  reviewedBy: text.nullable(),
  modelsUsed: z.array(z.object({ name: text, maker: text })).min(1),
  object: z.enum(objectIds),
  sources: z.array(source).min(1),
  claims: z.array(claim).min(1),
  cards: z.array(cardSchema).min(3),
  asides: z.array(aside).default([]),
  papers: z.array(paper).max(4).default([]),
  questions: z.array(question).default([]),
  tensions: z.array(tension).default([]),
  corrections: z.array(z.object({ date: isoDate, text })).default([]),
});

type TrailShape = z.infer<typeof trailShape>;

function* stringsIn(value: unknown): Generator<string> {
  if (typeof value === 'string') yield value;
  else if (value && typeof value === 'object') for (const child of Object.values(value)) yield* stringsIn(child);
}

function* claimIdsIn(value: unknown): Generator<string> {
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    if (key === 'claimIds') yield* child as string[];
    else yield* claimIdsIn(child);
  }
}

function* problemsIn(trail: TrailShape): Generator<string> {
  const idsOf = (items: { id: string }[]) => new Set(items.map((item) => item.id));
  const ids = {
    source: idsOf(trail.sources),
    claim: idsOf(trail.claims),
    aside: idsOf(trail.asides),
    paper: idsOf(trail.papers),
    question: idsOf(trail.questions),
  };
  const copy = { cards: trail.cards, asides: trail.asides, papers: trail.papers, questions: trail.questions };

  for (const [name, items] of Object.entries({
    source: trail.sources,
    claim: trail.claims,
    aside: trail.asides,
    paper: trail.papers,
    question: trail.questions,
  })) {
    if (ids[name as keyof typeof ids].size !== items.length) yield `Duplicate ${name} id`;
  }

  if (!trail.id.startsWith(trail.date)) yield 'Trail id must start with its date';
  if (trail.cards[0]?.type !== 'cover') yield 'The first card must be a cover';
  if (trail.cards.slice(1).some((card) => card.type === 'cover')) yield 'Only the first card can be a cover';
  if (trail.cards.slice(0, -1).some((card) => card.type === 'profile')) yield 'A profile must be the last card';

  for (const claim of trail.claims) {
    if (!ids.source.has(claim.sourceId)) yield `Claim ${claim.id} has unknown source ${claim.sourceId}`;
    if (trail.origin === 'automatic' && !claim.evidence) yield `Claim ${claim.id} has no evidence`;
  }
  for (const id of claimIdsIn(copy)) if (!ids.claim.has(id)) yield `Unknown claim ${id}`;
  for (const string of stringsIn(copy)) {
    for (const token of parseRichText(string)) {
      if ('id' in token && !ids[token.kind].has(token.id)) yield `Unknown ${token.kind} ${token.id}`;
    }
  }

  for (const card of trail.cards) {
    for (const id of card.paperIds) if (!ids.paper.has(id)) yield `Unknown paper ${id}`;
    const asked = card.type === 'two-readings' && card.data.questionId ? [card.data.questionId] : [];
    for (const id of [...card.questionIds, ...asked]) if (!ids.question.has(id)) yield `Unknown question ${id}`;
    if (card.type === 'compare' && card.data.cases.some((item) => item.values.length !== card.data.attributes.length)) {
      yield `Every case in “${card.heading}” needs one value per attribute`;
    }
  }

  for (const question of trail.questions) {
    for (const weights of Object.values(question.dimensions)) {
      if (weights.length !== question.options.length) yield `Question ${question.id} needs one weight per option`;
    }
  }
  for (const tension of trail.tensions) {
    for (const [id, option] of Object.entries(tension.when)) {
      const target = trail.questions.find((question) => question.id === id);
      if (!target?.options[option]) yield `Tension refers to unknown answer ${id}:${option}`;
    }
  }
}

export const trailSchema = trailShape.superRefine((trail, context) => {
  for (const message of problemsIn(trail)) context.addIssue({ code: 'custom', message });
});

export type Trail = z.infer<typeof trailSchema>;
export type Source = Trail['sources'][number];
export type Question = Trail['questions'][number];
export type Paper = Trail['papers'][number];
export type ObjectId = (typeof objectIds)[number];
