import { editionFor, periodUntil, shiftDate } from '../edition';
import { toPastStory, toRunStory } from '../runs';
import { collect } from '../sources/collect';
import { loadSources } from '../sources/config';
import { isWithin } from '../sources/item';
import { loadStorylines } from '../storylines';
import { chooseStory, type PastStory } from '../story/choose';
import { createEmbedder } from '../story/embeddings';
import { describeStory, summarise } from './summary';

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
const past: PastStory[] = [];

for (let count = days - 1; count >= 0; count--) {
  const until = daysAgo(count);
  const edition = editionFor(until);
  const pool = items.filter((item) => isWithin(item.publishedAt, periodUntil(until)));
  const { chosen } = await chooseStory(pool, { embed, storylines, past, previousEdition: shiftDate(edition, -1) });
  const story = chosen && toRunStory(chosen);
  if (story) past.push(toPastStory(edition, story));
  await summarise(`- ${edition}: ${story ? describeStory(story) : 'quiet'}`);
}
