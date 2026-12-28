import { z } from 'zod';
import type { Ask } from '../model';
import type { Claim } from '../verify/claims';
import { checkCopy, sentenceCase } from '../verify/copy';
import { type OrdinaryWords, ordinaryWordsIn } from '../verify/facts';
import { headingWords } from '../verify/headingWords';
import { findUnsupported, sentencesOf } from '../verify/support';
import { checkVoice } from '../verify/voice';
import { type Plan, planStory } from './plan';
import { voice } from './voice';

const textSchema = z.object({ heading: z.string().max(90), body: z.array(z.string().max(500)).min(1).max(3) });

const rules = `Use only the facts listed for a card on that card: every name, number and date must come from them. Do not calculate new figures, add background, quote anyone or mention what is missing.
Attribute allegations, findings and company statements to whoever made them, by name. Once a card has made clear who is speaking, do not repeat it in every sentence.
Headings are in sentence case.`;

const writeInstructions = `You write a short story from a plan. Write one card for each step of the plan, in order: a heading and 1 to 3 short paragraphs.
Tell it as one story, so that each card picks up where the last one ended. Do not list the facts one after another: connect them, choose what comes first, and leave out words that carry nothing.
${rules}

${voice}`;

const editInstructions = `You edit a short story before it is printed. Return every card, in order.
First fix the problems listed for a card, by removing or rewording whatever its facts do not support. Then make the prose better: merge sentences that only list facts, cut repeated attributions and filler, replace vague words with the exact detail, and make each card follow from the last. Leave a sentence alone if it already works.
${rules}

${voice}`;

type CardText = z.infer<typeof textSchema>;
export type Card = CardText & { claimIds: string[] };
export type CheckedCard = { card: Card; problems: string[] };
export type Draft = { plan: Plan | null; first: CheckedCard[]; final: CheckedCard[] };

const linkedClaims = (card: Card, claims: Map<string, Claim>): Claim[] => card.claimIds.flatMap((id) => claims.get(id) ?? []);

type Words = { body: OrdinaryWords; heading: OrdinaryWords };

function check(card: Card, claims: Map<string, Claim>, words: Words): CheckedCard {
  const linked = linkedClaims(card, claims);
  const heading = sentenceCase(card.heading, linked.map((claim) => claim.text).join('\n'), words.heading);
  return {
    card: { ...card, heading },
    problems: [
      ...checkCopy(heading, linked, words.heading),
      ...card.body.flatMap((text) => checkCopy(text, linked, words.body)),
      ...[heading, ...card.body].flatMap(checkVoice),
    ],
  };
}

async function checkAll(ask: Ask, cards: Card[], claims: Map<string, Claim>, ordinaryWords: OrdinaryWords): Promise<CheckedCard[]> {
  const body = new Set([...ordinaryWords, ...ordinaryWordsIn(cards.flatMap((card) => card.body))]);
  const words = { body, heading: headingWords([...claims.values()].map((claim) => claim.text), body) };
  const checked = cards.map((card) => check(card, claims, words));
  const unsupported = await findUnsupported(
    ask,
    checked.map(({ card }) => ({ sentences: [card.heading, ...card.body.flatMap(sentencesOf)], claims: linkedClaims(card, claims).map((claim) => claim.text) })),
  );
  return checked.map(({ card, problems }, index) => ({ card, problems: [...problems, ...unsupported[index]!] }));
}

export async function writeDraft(ask: Ask, topic: string, claims: Claim[], ordinaryWords: OrdinaryWords): Promise<Draft> {
  const byId = new Map(claims.map((claim) => [claim.id, claim]));
  const plan = await planStory(ask, topic, claims);
  const schema = z.object({ cards: z.array(textSchema).length(plan.cards.length) });
  const factsFor = (claimIds: string[]) => `Facts:\n${claimIds.map((id) => `- ${byId.get(id)!.text}`).join('\n')}`;
  const checkCards = (cards: CardText[]) =>
    checkAll(ask, cards.map((card, index) => ({ ...card, claimIds: plan.cards[index]!.claimIds })), byId, ordinaryWords);

  const written = await ask({
    schema,
    instructions: writeInstructions,
    material: `Topic: ${topic}\nOpen on: ${plan.opening}\nThe tension to follow: ${plan.contrast}\n\n${plan.cards.map(({ purpose, claimIds }, index) => `Card ${index + 1}: ${purpose}\n${factsFor(claimIds)}`).join('\n\n')}`,
  });
  const first = await checkCards(written.cards);

  const edited = await ask({
    schema,
    instructions: editInstructions,
    material: first
      .map(({ card, problems }, index) => `Card ${index + 1}\n${factsFor(card.claimIds)}\nText:\n[${card.heading}]\n${card.body.join('\n')}\nProblems: ${problems.join('; ') || 'none'}`)
      .join('\n\n'),
  });
  const second = await checkCards(edited.cards);
  return { plan, first, final: second.map((card, index) => (card.problems.length <= first[index]!.problems.length ? card : first[index]!)) };
}
