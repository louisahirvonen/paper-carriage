import { z } from 'zod';
import type { Idea } from '../../schema/idea';
import type { Ask } from '../model';

const picksWanted = 3;

const instructions = `You choose which comparisons an editor should look into for a magazine about AI regulation and AI safety. Each candidate pairs a question about AI with an institution that dealt with the same problem elsewhere.
Compare the candidates with each other and pick the best, best first.
Prefer a comparison that teaches something concrete, that a well-read reader would not expect, and that concerns a question the press has hardly covered. An objection does not rule a candidate out: an objection that shows where the comparison breaks down can make a better story. Rule out candidates whose objection shows that the lesson is false.
Pick different institutions, and different questions where the quality allows.
"reason": what this candidate teaches that the others do not, in one sentence. "number": its number.`;

export async function rankParallels(ideas: Idea[], ask: Ask): Promise<Idea[]> {
  const candidates = ideas.flatMap((idea) => idea.parallels.filter((parallel) => !parallel.dropped).map((parallel) => ({ idea, parallel })));
  if (!candidates.length) return ideas;

  const byFit = [...candidates].sort((a, b) => b.parallel.fit - a.parallel.fit);
  let picked: typeof candidates = [];
  try {
    const { picks } = await ask({
      schema: z.object({
        picks: z.array(z.object({ reason: z.string().max(250), number: z.number().int().min(1).max(candidates.length) })).length(Math.min(picksWanted, candidates.length)),
      }),
      instructions,
      material: candidates
        .map(
          ({ idea, parallel }, index) =>
            `${index + 1}. Question: ${idea.question}\nPress headlines seen: ${idea.pressItems}\nInstitution: ${parallel.institution} (${parallel.field})\nLesson: ${parallel.lesson}\nFrom its article: ${parallel.evidence}\nObjection: ${parallel.limits}`,
        )
        .join('\n\n'),
    });
    picked = picks.map(({ number }) => candidates[number - 1]!);
  } catch (error) {
    console.error('Ranked by fit, because the comparison failed:', error instanceof Error ? error.message : error);
  }

  const best: typeof candidates = [];
  for (const candidate of [...picked, ...byFit]) {
    if (best.length < picksWanted && !best.some(({ parallel }) => parallel.institution === candidate.parallel.institution)) best.push(candidate);
  }
  const ranks = new Map(best.map(({ parallel }, index) => [parallel, index + 1]));
  return ideas.map((idea) => ({ ...idea, parallels: idea.parallels.map((parallel) => ({ ...parallel, rank: ranks.get(parallel) ?? null })) }));
}
