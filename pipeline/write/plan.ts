import { z } from 'zod';
import type { Ask } from '../model';
import type { Claim } from '../verify/claims';

const planSchema = z.object({
  opening: z.string().max(200),
  contrast: z.string().max(250),
  cards: z.array(z.object({ purpose: z.string().max(160), claimIds: z.array(z.string()).min(1).max(6) })).min(3).max(5),
});

const instructions = `You plan a short story for a magazine about AI regulation and AI safety. You get a topic and numbered facts.
"opening": the most concrete and surprising fact to start from, such as a number, a date or a decision someone made.
"contrast": two of the facts that pull against each other, and the tension between them. The story follows this.
"cards": 3 to 5 steps that take a reader from the opening through the contrast to where things stand now. "purpose" is what the reader learns on that card that they did not know before. "claimIds" are the few facts it needs.
Use each fact on one card only. Leave out every fact that does not serve this story, even an interesting one. The reader knows nothing yet, so introduce people, organisations and schemes before relying on them.`;

export type Plan = z.infer<typeof planSchema>;

export async function planStory(ask: Ask, topic: string, claims: Claim[]): Promise<Plan> {
  const plan = await ask({ schema: planSchema, instructions, material: `Topic: ${topic}\n\nFacts:\n${claims.map(({ id, text }) => `${id}: ${text}`).join('\n')}` });
  const known = new Set(claims.map(({ id }) => id));
  const cards = plan.cards.map((card) => ({ ...card, claimIds: [...new Set(card.claimIds)].filter((id) => known.has(id)) })).filter(({ claimIds }) => claimIds.length);
  if (!cards.length) throw new Error('The plan uses no known claims');
  return { ...plan, cards };
}
