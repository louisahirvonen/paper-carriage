import { editionFor, periodUntil, shiftDate } from '../edition';
import type { Run } from '../../schema/run';
import { chooseDeepDive } from '../deepDive/choose';
import { loadParallels } from '../deepDive/parallels';
import { toMemoryItems } from '../memory';
import { toPastStories, toRunStory } from '../runs';
import { collect } from '../sources/collect';
import { loadSources } from '../sources/config';
import { isWithin } from '../sources/item';
import { loadStorylines } from '../storylines';
import { chooseStory } from '../story/choose';
import { createEmbedder } from '../story/embeddings';
import { describeDeepDive, describeStory, summarise } from './summary';

const days = 14;
const now = new Date();
const daysAgo = (count: number): Date => {
  const date = new Date(now);
  date.setUTCDate(date.getUTCDate() - count);
  return date;
};

const { items } = await collect(await loadSources(), { from: periodUntil(daysAgo(days)).from, until: now });
const embed = await createEmbedder();
const storylines = await loadStorylines();
const parallels = await loadParallels();
const memory = toMemoryItems(items);
const past: Run[] = [];

for (let count = days - 1; count >= 0; count--) {
  const until = daysAgo(count);
  const edition = editionFor(until);
  const pool = items.filter((item) => isWithin(item.publishedAt, periodUntil(until)));
  const { chosen } = await chooseStory(pool, {
    embed,
    storylines,
    past: toPastStories(past),
    previousEdition: shiftDate(edition, -1),
  });
  const story = chosen && toRunStory(chosen);
  const known = memory.filter((item) => item.listedAt < edition);
  const deepDive = story ? null : chooseDeepDive(parallels, known, past, edition);
  const time = until.toISOString();
  past.push({ edition, startedAt: time, finishedAt: time, itemsCollected: pool.length, failedSources: [], chosen: story, deepDive, runnersUp: [] });
  await summarise(`- ${edition}: ${story ? describeStory(story) : deepDive ? `deep dive, ${describeDeepDive(deepDive)}` : 'quiet'}`);
}
