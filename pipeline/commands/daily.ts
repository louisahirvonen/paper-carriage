import type { Run, RunStory } from '../../schema/run';
import { editionFor, periodUntil, shiftDate } from '../edition';
import { chooseDeepDive } from '../deepDive/choose';
import { loadParallels } from '../deepDive/parallels';
import { loadMemory, remember } from '../memory';
import { hasRun, loadPastRuns, saveRun, toPastStories, toRunStory } from '../runs';
import { collect } from '../sources/collect';
import { loadSources } from '../sources/config';
import { loadStorylines } from '../storylines';
import { chooseStory } from '../story/choose';
import { createEmbedder } from '../story/embeddings';
import { describeDeepDive, describeStory, summarise } from './summary';

const runnersUpKept = 4;
const maximumFailedShare = 0.5;

async function run(edition: string, startedAt: Date): Promise<Run> {
  const { items, reports } = await collect(await loadSources(), periodUntil(startedAt));
  const failedSources = reports.flatMap(({ id, error }) => (error ? [{ id, error }] : []));
  if (failedSources.length > reports.length * maximumFailedShare) {
    throw new Error(`Too many sources failed: ${failedSources.map(({ id, error }) => `${id} (${error})`).join(', ')}`);
  }
  const pastRuns = await loadPastRuns(edition);
  await remember(edition, items);
  const { chosen, ranked } = await chooseStory(items, {
    embed: await createEmbedder(),
    storylines: await loadStorylines(),
    past: toPastStories(pastRuns),
    previousEdition: shiftDate(edition, -1),
  });
  return {
    edition,
    startedAt: startedAt.toISOString(),
    finishedAt: new Date().toISOString(),
    itemsCollected: items.length,
    failedSources,
    chosen: chosen && toRunStory(chosen),
    deepDive: chosen ? null : chooseDeepDive(await loadParallels(), await loadMemory(edition), pastRuns, edition),
    runnersUp: ranked.filter((story) => story !== chosen).slice(0, runnersUpKept).map(toRunStory),
  };
}

const describeResult = ({ chosen, deepDive }: Run): string => {
  if (chosen) return `**Chosen:** ${describeStory(chosen)}`;
  return deepDive ? `**Deep dive:** ${describeDeepDive(deepDive)}` : '**Quiet day:** nothing was strong enough.';
};

const listOf = (stories: RunStory[]): string => stories.map((story) => `- ${describeStory(story)}`).join('\n') || 'None';

const startedAt = new Date();
const edition = editionFor(startedAt);
if (await hasRun(edition)) {
  await summarise(`${edition} is already done.`);
} else {
  const result = await run(edition, startedAt);
  await saveRun(result);
  await summarise(
    [
      `## ${edition}`,
      describeResult(result),
      `**Runners-up**\n\n${listOf(result.runnersUp)}`,
      `${result.itemsCollected} items collected. Failed sources: ${result.failedSources.map(({ id, error }) => `${id} (${error})`).join(', ') || 'none'}.`,
    ].join('\n\n'),
  );
}
