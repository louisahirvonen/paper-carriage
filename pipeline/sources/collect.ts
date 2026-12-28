import type { SourceConfig } from './config';
import { parseFeed } from './feed';
import { parseFederalRegister } from './federalRegister';
import { fetchText } from './http';
import { type Entry, isWithin, type Item, normaliseUrl, type Period } from './item';
import { collectFromSitemap } from './sitemap';

export type SourceReport = { id: string; found: number; error?: string };

async function readSource(source: SourceConfig, period: Period): Promise<Entry[]> {
  const body = await fetchText(source.url, { ignoreRobots: source.documentedApi });
  switch (source.type) {
    case 'feed':
      return parseFeed(body);
    case 'federal-register':
      return parseFederalRegister(body);
    case 'sitemap':
      return collectFromSitemap(body, source, period, fetchText);
  }
}

const hostOf = (url: string): string => new URL(url).hostname.replace(/^www\./, '');

function toItem(entry: Entry, { id, publisher, kind, role, url }: SourceConfig): Item {
  if (role !== 'aggregator') return { ...entry, source: { id, publisher, kind, role } };
  const eventUrl = entry.links.find((link) => hostOf(link) === hostOf(url));
  return {
    ...entry,
    source: { id, publisher: hostOf(entry.url), kind, role },
    ...(eventUrl && { eventUrl: normaliseUrl(eventUrl) }),
  };
}

export function removeDuplicates(items: Item[]): Item[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const keys = [normaliseUrl(item.url), `${item.source.publisher}: ${item.title.toLowerCase()}`];
    if (keys.some((key) => seen.has(key))) return false;
    for (const key of keys) seen.add(key);
    return true;
  });
}

export async function collect(sources: SourceConfig[], period: Period): Promise<{ items: Item[]; reports: SourceReport[] }> {
  const results = await Promise.all(
    sources.map(async (source): Promise<{ items: Item[]; report: SourceReport }> => {
      const { id } = source;
      try {
        const entries = (await readSource(source, period)).filter((entry) => isWithin(entry.publishedAt, period));
        return { items: entries.map((entry) => toItem(entry, source)), report: { id, found: entries.length } };
      } catch (error) {
        return { items: [], report: { id, found: 0, error: error instanceof Error ? error.message : String(error) } };
      }
    }),
  );
  return { items: removeDuplicates(results.flatMap((result) => result.items)), reports: results.map((result) => result.report) };
}
