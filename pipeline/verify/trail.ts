import { plainText } from '../../schema/richText';
import type { Trail } from '../../schema/trail';
import { checkClaims, type Documents, findOutdated } from './claims';
import { checkCopy } from './copy';
import { ordinaryWordsIn } from './facts';
import { checkQuotes, findRepeatedSources, type Quote } from './quotes';
import { contains, wordCount } from './text';
import { checkVoice } from './voice';

const cardWordLimit = 150;

export type Findings = { problems: string[]; toConfirm: string[] };

type Passage = { name: string; texts: string[]; claimIds: string[] };

const notCopy = new Set(['id', 'type', 'tone', 'mark', 'layout', 'basis', 'conflict', 'claimIds', 'questionId', 'questionIds', 'startLabel', 'paperIds', 'nextTrail', 'inYourCorner', 'againstYou']);

function textsIn(value: unknown): string[] {
  if (typeof value === 'string') return [plainText(value)];
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, child]) => (notCopy.has(key) ? [] : textsIn(child)));
}

const passagesOf = (trail: Trail): Passage[] => [
  ...[...trail.cards, ...trail.asides, ...trail.papers].map((part) => ({
    name: 'heading' in part ? part.heading : part.title,
    texts: textsIn(part),
    claimIds: part.claimIds,
  })),
  ...trail.questions.flatMap((question) =>
    question.options.flatMap(({ text, inYourCorner, againstYou }) =>
      [inYourCorner, againstYou].flatMap((argument) =>
        argument ? [{ name: `${question.text} ${text}`, texts: [plainText(argument.text)], claimIds: argument.claimIds }] : [],
      ),
    ),
  ),
];

export function textOf(trail: Trail): string {
  const cards = trail.cards.map((card, index) => `Card ${index + 1}\n${textsIn(card).join('\n')}`);
  const questions = trail.questions.map((question) => `Question\n${question.text}\n${question.options.map((option) => option.text).join('\n')}`);
  return [`${trail.title}\n${trail.question}\n${trail.standfirst}`, ...cards, ...questions].join('\n\n');
}

function quotesIn(passages: Passage[], trail: Trail, documents: Documents): { quotes: Quote[]; unknown: string[] } {
  const sourceOf = new Map(trail.claims.map((claim) => [claim.id, claim.sourceId]));
  const found = new Map<string, Quote>();
  const unknown: string[] = [];
  for (const { name, texts, claimIds } of passages) {
    for (const [, text] of texts.join('\n').matchAll(/“([^”]+)”/g)) {
      const quoted = text!.replace(/,$/, '');
      const sourceId = claimIds.map((id) => sourceOf.get(id)!).find((id) => contains(documents.get(id)?.text ?? '', quoted));
      if (sourceId) found.set(quoted, { text: quoted, sourceId });
      else unknown.push(`${name}: “${quoted}” is not in a linked source`);
    }
  }
  return { quotes: [...found.values()], unknown };
}

function undisclosedMakers(trail: Trail, passages: Passage[]): string[] {
  const copy = [...passages.flatMap((passage) => passage.texts), ...trail.claims.map((claim) => claim.text)].join('\n');
  const disclosures = trail.cards.map((card) => card.conflict ?? '').join('\n');
  return trail.modelsUsed
    .filter(({ name, maker }) => (copy.includes(maker) || copy.includes(name)) && !disclosures.includes(maker))
    .map(({ maker }) => `${maker} is part of the story, so a card must disclose the conflict`);
}

function longCards(trail: Trail): string[] {
  return trail.cards.flatMap((card) => {
    const words = wordCount(textsIn(card).join(' '));
    return words > cardWordLimit ? [`${card.heading}: ${words} words, and the limit is ${cardWordLimit}`] : [];
  });
}

export function checkTrail(trail: Trail, documents: Documents): Findings {
  const passages = passagesOf(trail);
  const ordinaryWords = ordinaryWordsIn([...documents.values()].map((document) => document.text));
  const { quotes, unknown } = quotesIn(passages, trail, documents);
  const claims = trail.claims.map((claim) => ({ ...claim, evidence: claim.evidence ?? '' }));

  const unlinked = passages.flatMap(({ name, texts, claimIds }) => {
    const linked = claims.filter((claim) => claimIds.includes(claim.id));
    return texts.flatMap((text) => checkCopy(text, linked, ordinaryWords).map((problem) => `${name}: ${problem}`));
  });
  const isFigure = (problem: string): boolean => /“[^”]*\d[^”]*” is not in/.test(problem);
  const claimProblems = checkClaims(claims, documents);
  const isMissingName = (problem: string): boolean => problem.endsWith('is not in its evidence or source') && !isFigure(problem);

  return {
    problems: [
      ...claimProblems.filter((problem) => !isMissingName(problem)),
      ...unlinked.filter(isFigure),
      ...unknown,
      ...checkQuotes(quotes, documents),
      ...passages.flatMap(({ name, texts }) => texts.flatMap(checkVoice).map((problem) => `${name}: ${problem}`)),
      ...longCards(trail),
      ...undisclosedMakers(trail, passages),
    ],
    toConfirm: [...claimProblems.filter(isMissingName), ...unlinked.filter((problem) => !isFigure(problem)), ...findOutdated(claims, documents), ...findRepeatedSources(quotes)],
  };
}
