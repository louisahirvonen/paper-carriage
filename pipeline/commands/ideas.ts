import { type Idea, ideasSchema } from '../../schema/idea';
import { loadParallels } from '../deepDive/parallels';
import { suggestIdeas } from '../deepDive/suggest';
import { findReference, readArticle } from '../deepDive/wikipedia';
import { editionFor } from '../edition';
import { loadMemory } from '../memory';
import { createModel, localServer } from '../model';
import { escapeMarkdown, summarise } from './summary';

const { MODEL_URL: url, MODEL_NAME: model = 'unnamed' } = process.env;

type Parallel = Idea['parallels'][number];

const describe = ({ idea, parallel }: { idea: Idea; parallel: Parallel }): string =>
  [
    `### ${parallel.rank}. ${escapeMarkdown(idea.question)}`,
    `**The problem without AI:** ${escapeMarkdown(idea.problem)}`,
    `**${escapeMarkdown(parallel.field)}: [${escapeMarkdown(parallel.institution)}](${parallel.reference}).** ${escapeMarkdown(parallel.lesson)}`,
    `*From the article:* “${escapeMarkdown(parallel.evidence ?? '')}”`,
    `**Against it:** ${escapeMarkdown(parallel.limits)}`,
    `[Official source](${parallel.officialLinks[0]}). Raised by ${idea.specialistPublishers} specialist publishers, in ${idea.pressItems} press headlines we have seen: ${idea.seenIn.map((item) => `[${escapeMarkdown(item.title)}](${item.url})`).join('; ')}`,
  ].join('\n\n');

const describeOther = ({ parallel }: { parallel: Parallel }): string =>
  `- [${escapeMarkdown(parallel.institution)}](${parallel.reference}), fit ${parallel.fit}${parallel.dropped ? `, dropped: ${parallel.dropped}` : ''}. ${escapeMarkdown(parallel.limits)}`;

const edition = editionFor(new Date());
const ideas = await suggestIdeas(await loadMemory(edition), {
  ask: createModel(localServer(url)),
  findReference,
  readArticle,
  avoid: (await loadParallels()).map((parallel) => parallel.precedent),
});
const result = ideasSchema.parse({ edition, model, ideas });
await Bun.write(`ideas/${edition}.json`, `${JSON.stringify(result, null, 2)}\n`);

const all = ideas.flatMap((idea) => idea.parallels.map((parallel) => ({ idea, parallel })));
const best = all.filter(({ parallel }) => parallel.rank).sort((a, b) => a.parallel.rank! - b.parallel.rank!);
const others = all.filter(({ parallel }) => !parallel.rank);
await summarise(
  [
    `## Ideas for deep dives, ${edition} (${model})`,
    'Unchecked suggestions from a model.',
    ...best.map(describe),
    ...(others.length ? ['### The rest', others.map(describeOther).join('\n')] : []),
  ].join('\n\n'),
);
