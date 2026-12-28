import type { Storyline } from '../../schema/storyline';
import { type Item, normaliseUrl } from '../sources/item';
import { type Embed, similarity } from './embeddings';
import { groupByEvent } from './group';
import { relevanceOf } from './relevance';
import { canLead, hasEnoughSources, scoreStory, type Story } from './score';

const minimumScore = 5;
const alreadyCoveredSimilarity = 0.75;
const repeatedStorylinePenalty = 2;
const summaryLength = 300;

export type PastStory = { edition: string; title: string; urls: string[]; storylineId: string | null };
export type Choice = { chosen: Story | null; ranked: Story[] };
type Context = { embed: Embed; storylines: Storyline[]; past: PastStory[]; previousEdition: string };

export async function chooseStory(items: Item[], { embed, storylines, past, previousEdition }: Context): Promise<Choice> {
  const coveredUrls = new Set(past.flatMap((story) => story.urls));
  const coveredTitles = await embed(past.map((story) => story.title));
  const previousStoryline = past.find((story) => story.edition === previousEdition)?.storylineId;

  const relevant = items.filter((item) => relevanceOf(item) > 0 && !coveredUrls.has(normaliseUrl(item.url)));
  const vectors = await embed(relevant.map((item) => `${item.title}. ${item.summary.slice(0, summaryLength)}`));
  const candidates = relevant.map((item, index) => ({ item, vector: vectors[index]! }));
  const isCovered = ({ lead }: Story) => coveredTitles.some((title) => similarity(title, lead.vector) >= alreadyCoveredSimilarity);

  const ranked = groupByEvent(candidates)
    .filter((group) => group.some(canLead))
    .map((group) => scoreStory(group, storylines))
    .filter((story) => hasEnoughSources(story) && !isCovered(story))
    .map((story) => {
      const repeats = story.storylineId !== null && story.storylineId === previousStoryline;
      return repeats ? { ...story, score: story.score - repeatedStorylinePenalty } : story;
    })
    .sort((a, b) => b.score - a.score);
  const best = ranked[0];
  return { chosen: best && best.score >= minimumScore ? best : null, ranked };
}
