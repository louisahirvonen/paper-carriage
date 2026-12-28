import { z } from 'zod';
import { plainText } from '../../schema/richText';
import type { Ask } from '../model';

export type Passage = { sentences: string[]; claims: string[] };

const instructions = `You check one card of a story before it is printed. You get the only facts it may use, and its numbered sentences.
Judge every sentence, in order, against the facts. Assume nothing else is true.
"added": what the sentence says that the facts do not, in a few words. Count details, causes, comparisons, conclusions and statements about what is unknown or missing. Also count a finding or allegation stated as plain fact when the facts say who made it. Leave it empty if the sentence only repeats or rewords the facts.
"supported": false if anything was added.
A heading may be a loose label, but it must not claim anything the facts do not.`;

export const sentencesOf = (copy: string): string[] =>
  plainText(copy).split(/(?<=[.!?]["”’)]?)\s+(?=["“‘(]?[\p{Lu}\p{N}])/u).filter(Boolean);

async function checkPassage(ask: Ask, { sentences, claims }: Passage): Promise<string[]> {
  const { verdicts } = await ask({
    schema: z.object({ verdicts: z.array(z.object({ added: z.string().max(120), supported: z.boolean() })).length(sentences.length) }),
    instructions,
    material: `Facts:\n${claims.map((claim) => `- ${claim}`).join('\n')}\n\nSentences:\n${sentences.map((text, index) => `${index + 1}. ${text}`).join('\n')}`,
    temperature: 0,
  });
  return verdicts.flatMap(({ added, supported }, index) => (supported ? [] : [`Goes beyond its claims: “${sentences[index]}”${added ? ` (${added})` : ''}`]));
}

export async function findUnsupported(ask: Ask, passages: Passage[]): Promise<string[][]> {
  const problems: string[][] = [];
  for (const passage of passages) problems.push(await checkPassage(ask, passage));
  return problems;
}
