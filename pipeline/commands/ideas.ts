import { type Idea, ideasSchema } from '../../schema/idea';
import { loadParallels } from '../deepDive/parallels';
import { suggestIdeas } from '../deepDive/suggest';
import { findReference, readArticle } from '../deepDive/wikipedia';
import { editionFor } from '../edition';
import { loadMemory } from '../memory';
import { createModel } from '../model';
import { escapeMarkdown, summarise } from './summary';

const { MODEL_URL: url = 'http://127.0.0.1:8080', MODEL_NAME: model = 'unnamed' } = process.env;

const describe = (idea: Idea): string =>
  [
    `### ${escapeMarkdown(idea.question)}`,
    `**The problem without AI:** ${escapeMarkdown(idea.problem)}`,
    `Raised by ${idea.specialistPublishers} specialist publishers, in ${idea.pressItems} press headlines we have seen: ${idea.seenIn.map((item) => `[${escapeMarkdown(item.title)}](${item.url})`).join('; ')}`,
    ...idea.parallels.map(
      (parallel) =>
        `- **${escapeMarkdown(parallel.field)}: [${escapeMarkdown(parallel.institution)}](${parallel.reference}).** ${escapeMarkdown(parallel.lesson)} *From the article:* “${escapeMarkdown(parallel.evidence)}” *Against it:* ${escapeMarkdown(parallel.limits)} [Official source](${parallel.officialLinks[0]})`,
    ),
  ].join('\n\n');

const edition = editionFor(new Date());
const ideas = await suggestIdeas(await loadMemory(edition), {
  ask: createModel(url),
  findReference,
  readArticle,
  avoid: (await loadParallels()).map((parallel) => parallel.precedent),
});
const result = ideasSchema.parse({ edition, model, ideas });
await Bun.write(`ideas/${edition}.json`, `${JSON.stringify(result, null, 2)}\n`);
await summarise([`## Ideas for deep dives, ${edition} (${model})`, 'Unchecked suggestions from a model.', ...ideas.map(describe)].join('\n\n'));
