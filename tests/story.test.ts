import { describe, expect, test } from 'bun:test';
import { editionFor, shiftDate } from '../pipeline/edition';
import { loadStorylines } from '../pipeline/storylines';
import type { Item } from '../pipeline/sources/item';
import { chooseStory, type PastStory } from '../pipeline/story/choose';
import type { Embed } from '../pipeline/story/embeddings';
import { relevanceOf } from '../pipeline/story/relevance';
import { item } from './items';

const vocabulary = new Map<string, number>();
const embed: Embed = async (texts) =>
  texts.map((text) => {
    const vector = new Array<number>(200).fill(0);
    for (const word of text.toLowerCase().match(/\w{4,}/g) ?? []) {
      if (!vocabulary.has(word)) vocabulary.set(word, vocabulary.size);
      vector[vocabulary.get(word)!] = 1;
    }
    const length = Math.hypot(...vector) || 1;
    return vector.map((value) => value / length);
  });

const storylines = [{ id: 'enforcement', title: 'Enforcement', keywords: ['AI Act'], openQuestions: [] }];
const choose = (items: Item[], past: PastStory[] = []) =>
  chooseStory(items, { embed, storylines, past, previousEdition: '2026-12-21' });

const ruling = item({
  title: 'Regulator fines AI company over safety breach',
  summary: 'The penalty follows an investigation under the AI Act into a 2026 incident.',
  kind: 'official',
  publisher: 'Regulator',
});

test('the storyline list is valid', async () => {
  expect((await loadStorylines()).length).toBeGreaterThan(0);
});

describe('choosing', () => {
  test('groups reports of one event behind the official source', async () => {
    const report = item({ title: 'AI company fined by regulator', summary: ruling.summary, publisher: 'Paper' });
    const other = item({ title: 'New AI music app launches', publisher: 'Paper' });
    const { chosen } = await choose([other, report, ruling]);
    expect(chosen?.items).toEqual([ruling, report]);
    expect(chosen?.storylineId).toBe('enforcement');
  });

  test('trusts an incident number over similar wording', async () => {
    const listed = { title: ruling.title, summary: ruling.summary, role: 'aggregator' as const };
    const first = item({ ...listed, publisher: 'a.org', eventUrl: 'https://incidents.org/1' });
    const same = item({ ...listed, title: 'Watchdog penalises AI lab', publisher: 'b.org', eventUrl: 'https://incidents.org/1' });
    const different = item({ ...listed, publisher: 'c.org', eventUrl: 'https://incidents.org/2' });
    const { ranked } = await choose([first, same, different]);
    expect(ranked.map((story) => story.items.length)).toEqual([2]);
  });

  test('ranks a cyberattack lower unless a regulator, law or AI lab is involved', async () => {
    const attack = { title: 'AI-assisted attack on a shop', kind: 'official' as const };
    const scoreOf = async (summary: string) => (await choose([item({ ...attack, summary })])).ranked[0]!.score;
    const ordinary = await scoreOf('Customer records were taken.');
    expect(await scoreOf('The privacy commissioner is looking into it.')).toBeGreaterThan(ordinary);
    expect(await scoreOf('Anthropic says its model was used.')).toBeGreaterThan(ordinary);
  });

  test('never chooses a single press report, a lone preprint or a passing mention of AI', async () => {
    const copy = { title: ruling.title, summary: ruling.summary };
    expect((await choose([item({ ...copy, kind: 'press' })])).chosen).toBeNull();
    expect((await choose([item({ ...copy, kind: 'research', role: 'supporting' })])).chosen).toBeNull();
    expect((await choose([item({ ...copy, title: 'Commission meeting on court rules', kind: 'official' })])).chosen).toBeNull();
  });

  test('does not repeat a covered story, by address or by title', async () => {
    const past = { edition: '2026-12-10', title: 'Something else', urls: [ruling.url], storylineId: null };
    expect((await choose([ruling], [past])).ranked).toEqual([]);
    const sameTitle = { ...past, title: `${ruling.title}. ${ruling.summary}`, urls: [] };
    expect((await choose([ruling], [sameTitle])).ranked).toEqual([]);
  });

  test('marks down the storyline that ran the day before', async () => {
    const past = { edition: '2026-12-21', title: 'Something else', urls: [], storylineId: 'enforcement' };
    const [before, after] = [await choose([ruling]), await choose([ruling], [past])];
    expect(after.ranked[0]!.score).toBeLessThan(before.ranked[0]!.score);
  });

  test('is quiet when nothing was collected', async () => {
    expect(await choose([])).toEqual({ chosen: null, ranked: [] });
  });
});

test('product news is not relevant', () => {
  expect(relevanceOf(item({ title: 'New AI music app launches' }))).toBe(0);
});

test('a prosecution over smuggled AI chips is relevant', () => {
  expect(relevanceOf(item({ title: 'Singapore charges company in AI chip smuggling case' }))).toBeGreaterThan(0);
});

describe('edition dates', () => {
  test('every evening slot belongs to the next morning in Stockholm', () => {
    for (const time of ['2026-12-27T19:23Z', '2026-12-27T21:47Z', '2026-12-28T00:11Z', '2026-12-28T05:00Z']) {
      expect(editionFor(new Date(time))).toBe('2026-12-28');
    }
  });

  test('moves across months', () => {
    expect(shiftDate('2027-01-01', -1)).toBe('2026-12-31');
  });
});
