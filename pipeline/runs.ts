import { mkdir } from 'node:fs/promises';
import { Glob } from 'bun';
import { type Run, runSchema, type RunStory } from '../schema/run';
import { shiftDate } from './edition';
import { normaliseUrl } from './sources/item';
import type { PastStory } from './story/choose';
import type { Story } from './story/score';

const folder = 'runs';
const rememberedDays = 30;

const pathOf = (edition: string): string => `${folder}/${edition}.json`;

export const hasRun = (edition: string): Promise<boolean> => Bun.file(pathOf(edition)).exists();

export async function saveRun(run: Run): Promise<void> {
  await mkdir(folder, { recursive: true });
  await Bun.write(pathOf(run.edition), `${JSON.stringify(runSchema.parse(run), null, 2)}\n`);
}

export async function loadPastRuns(edition: string): Promise<Run[]> {
  const oldest = shiftDate(edition, -rememberedDays);
  const runs = await Promise.all([...new Glob('*.json').scanSync(folder)].map(async (name) => runSchema.parse(await Bun.file(`${folder}/${name}`).json())));
  return runs.filter((run) => run.edition >= oldest && run.edition < edition);
}

export const toPastStories = (runs: Run[]): PastStory[] => runs.flatMap(({ edition, chosen }) => (chosen ? [toPastStory(edition, chosen)] : []));

export const toPastStory = (edition: string, { title, storylineId, items }: RunStory): PastStory => ({
  edition,
  title,
  storylineId,
  urls: items.map((item) => normaliseUrl(item.url)),
});

export const toRunStory = ({ lead, items, storylineId, score, reasons }: Story): RunStory => ({
  title: lead.item.title,
  storylineId,
  score: Math.round(score * 100) / 100,
  reasons,
  items: items.map(({ title, url, publishedAt, source }) => ({
    title,
    url,
    publisher: source.publisher,
    kind: source.kind,
    publishedAt: source.role === 'aggregator' ? null : publishedAt.toISOString().slice(0, 10),
  })),
});
