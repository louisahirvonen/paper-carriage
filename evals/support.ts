import { mkdir } from 'node:fs/promises';
import { z } from 'zod';
import { createModel } from '../pipeline/model';
import { findUnsupported } from '../pipeline/verify/support';

const { MODEL_URL: url = 'http://127.0.0.1:8080', MODEL_NAME: model = 'unnamed' } = process.env;
const passages = z
  .array(z.object({ claims: z.array(z.string()), sentences: z.array(z.object({ text: z.string(), supported: z.boolean() })) }))
  .parse(await Bun.file('evals/support.json').json());

const found = await findUnsupported(createModel(url), passages.map(({ claims, sentences }) => ({ claims, sentences: sentences.map(({ text }) => text) })));
const results = passages.flatMap(({ sentences }, card) =>
  sentences.map(({ text, supported }) => ({ text, supported, flagged: found[card]!.some((problem) => problem.includes(`“${text}”`)) })),
);
const invented = results.filter(({ supported }) => !supported);
const sound = results.filter(({ supported }) => supported);
const missed = invented.filter(({ flagged }) => !flagged);
const falseAlarms = sound.filter(({ flagged }) => flagged);

await mkdir('evals/output', { recursive: true });
await Bun.write('evals/output/support-check.json', JSON.stringify({ model, results }, null, 2));
console.log(`${model} missed ${missed.length} of ${invented.length} invented sentences and wrongly flagged ${falseAlarms.length} of ${sound.length} sound ones`);
for (const { text } of missed) console.log(`Missed: ${text}`);
for (const { text } of falseAlarms) console.log(`False alarm: ${text}`);
