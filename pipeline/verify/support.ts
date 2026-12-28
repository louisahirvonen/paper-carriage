import { z } from 'zod';
import { plainText } from '../../schema/richText';
import type { Ask } from '../model';

export type Passage = { sentences: string[]; claims: string[] };

const instructions = `You check a story before it is printed. Each card has numbered sentences and the only facts they may use.
Judge every sentence, in order, against the facts of its own card. Assume nothing else is true.
"added": what the sentence says that the facts do not, in a few words. Count details, causes, comparisons, conclusions and statements about what is unknown or missing. Also count a finding or allegation stated as plain fact when the facts say who made it. Leave it empty if the sentence only repeats or rewords the facts.
"supported": false if anything was added.
A heading may be a loose label, but it must not claim anything the facts do not.`;

export const sentencesOf = (copy: string): string[] =>
  plainText(copy).split(/(?<=[.!?]["”’)]?)\s+(?=["“‘(]?[\p{Lu}\p{N}])/u).filter(Boolean);

export async function findUnsupported(ask: Ask, passages: Passage[]): Promise<string[][]> {
  const sentences = passages.flatMap((passage, card) => passage.sentences.map((text) => ({ text, card })));
  if (!sentences.length) return passages.map(() => []);
  let number = 0;
  const material = passages
    .map(({ sentences, claims }) => `Facts:\n${claims.map((claim) => `- ${claim}`).join('\n')}\nSentences:\n${sentences.map((text) => `${++number}. ${text}`).join('\n')}`)
    .join('\n\n---\n\n');
  const { verdicts } = await ask({
    schema: z.object({ verdicts: z.array(z.object({ added: z.string().max(120), supported: z.boolean() })).length(sentences.length) }),
    instructions,
    material,
  });
  return passages.map((_, card) =>
    sentences.flatMap(({ text, card: owner }, index) => {
      const { added, supported } = verdicts[index]!;
      return owner === card && !supported ? [`Goes beyond its claims: “${text}”${added ? ` (${added})` : ''}`] : [];
    }),
  );
}
