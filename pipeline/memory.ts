import { mkdir } from 'node:fs/promises';
import { Glob } from 'bun';
import { type MemoryItem, memorySchema } from '../schema/memory';
import { shiftDate } from './edition';
import { type Item, normaliseUrl } from './sources/item';
import { isMainlyAboutAi, relevanceOf } from './story/relevance';

const folder = 'memory';
export const rememberedDays = 90;

export const toMemoryItems = (items: Item[]): MemoryItem[] =>
  items
    .filter((item) => isMainlyAboutAi(item) && relevanceOf(item) > 0)
    .map(({ title, url, publishedAt, source }) => ({
      title,
      url: normaliseUrl(url),
      publisher: source.publisher,
      kind: source.kind,
      listedAt: publishedAt.toISOString().slice(0, 10),
    }));

async function loadAll(): Promise<MemoryItem[]> {
  const files = await Promise.all([...new Glob('*.json').scanSync(folder)].map((name) => Bun.file(`${folder}/${name}`).json()));
  return files.flatMap((file) => memorySchema.parse(file));
}

export async function loadMemory(edition: string): Promise<MemoryItem[]> {
  const oldest = shiftDate(edition, -rememberedDays);
  return (await loadAll()).filter((item) => item.listedAt >= oldest && item.listedAt <= edition);
}

export async function remember(edition: string, items: Item[]): Promise<void> {
  await mkdir(folder, { recursive: true });
  const known = new Set((await loadAll()).map((item) => item.url));
  const added = toMemoryItems(items).filter((item) => !known.has(item.url));
  if (added.length) await Bun.write(`${folder}/${edition}.json`, `${JSON.stringify(added, null, 2)}\n`);
}
