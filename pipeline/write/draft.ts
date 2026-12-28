import { z } from 'zod';
import type { Ask } from '../model';
import type { Claim } from '../verify/claims';
import { checkCopy } from '../verify/copy';
import type { OrdinaryWords } from '../verify/facts';
import { checkVoice } from '../verify/voice';

const cardSchema = z.object({ heading: z.string().max(90), body: z.array(z.string().max(500)).min(1).max(3), claimIds: z.array(z.string()).min(1).max(8) });
const draftSchema = z.object({ cards: z.array(cardSchema).min(3).max(5) });

const voice = `Write for a smart reader who does not know this story.
Open on a specific detail: a time, a number, a decision someone made. Say how something is known, and what is not known. Let contrast do the work. Use plain, exact words, and explain a term through what it does in the story.
Do not state the moral or say why something matters. Do not use "It's not X, it's Y", a question followed by its answer, or a neat closing line. Do not hype or reassure.
Rejected: "A chatbot answers. An agent acts. A bad answer is only text."
Preferred: "The systems in this story are language models that run in a loop: read the situation, choose a command, run it, read the result, repeat."
Rejected: "That is a ceiling, not a forecast."
Preferred: "For each €1 billion in worldwide turnover, the ceiling is €30 million."`;

const instructions = `You write a short story as 3 to 5 cards, using only the numbered claims you are given.
Each card has a heading, 1 to 3 short paragraphs and the ids of every claim it uses. Every name, number and date on a card must appear in a claim listed on that card. Do not calculate new figures, add background or quote anyone.
Attribute allegations and company statements to whoever made them.
${voice}`;

export type Card = z.infer<typeof cardSchema>;
export type CheckedCard = { card: Card; problems: string[] };
export type Draft = { first: CheckedCard[]; final: CheckedCard[] };

function check(card: Card, claims: Map<string, Claim>, ordinaryWords: OrdinaryWords): CheckedCard {
  const linked = card.claimIds.flatMap((id) => claims.get(id) ?? []);
  const copy = [card.heading, ...card.body];
  return {
    card,
    problems: [
      ...card.claimIds.filter((id) => !claims.has(id)).map((id) => `Unknown claim ${id}`),
      ...copy.flatMap((text) => checkCopy(text, linked, ordinaryWords)),
      ...copy.flatMap(checkVoice),
    ],
  };
}

export async function writeDraft(ask: Ask, topic: string, claims: Claim[], ordinaryWords: OrdinaryWords): Promise<Draft> {
  const byId = new Map(claims.map((claim) => [claim.id, claim]));
  const material = `Topic: ${topic}\n\nClaims:\n${claims.map((claim) => `${claim.id}: ${claim.text}`).join('\n')}`;
  const write = async (request: string) =>
    (await ask({ schema: draftSchema, instructions, material: request })).cards.map((card) => check(card, byId, ordinaryWords));

  const first = await write(material);
  const failing = first.filter(({ problems }) => problems.length);
  if (!failing.length) return { first, final: first };
  const complaints = failing.map(({ card, problems }) => `“${card.heading}”: ${problems.join('; ')}`).join('\n');
  const final = await write(
    `${material}\n\nYour earlier version:\n${JSON.stringify(first.map(({ card }) => card))}\n\nFix only these problems, by linking the right claim or removing the detail:\n${complaints}`,
  );
  return { first, final };
}
