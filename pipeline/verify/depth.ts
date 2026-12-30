import type { Card } from '../../schema/cards';
import { parseRichText } from '../../schema/richText';
import { stringsIn, type Trail } from '../../schema/trail';
import { wordCount } from './text';
import { textsIn } from './trail';

const cardWordLimit = 150;
const least = { explanations: 6, onwardLinks: 3, questions: 3, visuals: 2 };
const visualTypes: Card['type'][] = ['guess', 'dots', 'bars', 'timeline', 'lanes'];

function linkedAsides(value: unknown): Set<string> {
  const tokens = [...stringsIn(value)].flatMap(parseRichText);
  return new Set(tokens.flatMap((token) => (token.kind === 'aside' ? [token.id] : [])));
}

function plainFieldsOf(card: Card): unknown {
  switch (card.type) {
    case 'lanes':
    case 'timeline':
    case 'futures':
      return card.heading;
    case 'compare':
      return [card.heading, card.data.attributes, card.data.cases.map((item) => item.name)];
    default:
      return [card.heading, card.data];
  }
}

export function checkDepth(trail: Trail): string[] {
  const fromCards = linkedAsides(trail.cards);
  const reachable = new Set([...fromCards, ...linkedAsides(trail.asides)]);
  const counts = {
    'explanations linked from the cards': [fromCards.size, least.explanations],
    'explanations that link to another one': [
      trail.asides.filter((aside) => linkedAsides(aside).size > 0).length,
      least.onwardLinks,
    ],
    'questions for the reader': [trail.questions.length, least.questions],
    'visual cards': [trail.cards.filter((card) => visualTypes.includes(card.type)).length, least.visuals],
  } as const;

  return [
    ...Object.entries(counts).flatMap(([name, [found, needed]]) =>
      found < needed ? [`${found} ${name}, and at least ${needed} are needed`] : [],
    ),
    ...trail.asides.filter(({ id }) => !reachable.has(id)).map(({ title }) => `Nothing links to the explanation “${title}”`),
    ...trail.cards.flatMap((card) =>
      [...linkedAsides(plainFieldsOf(card))].map((id) => `${card.heading}: the link to ${id} is in a place that can’t show links`),
    ),
    ...trail.cards.flatMap((card) => {
      const words = wordCount(textsIn(card).join(' '));
      return words > cardWordLimit ? [`${card.heading}: ${words} words, and the limit is ${cardWordLimit}`] : [];
    }),
  ];
}
