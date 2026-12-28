import type { Entry } from './item';
import { child, decodeMarkup, listOf, parseXml, plainTextOf, textOf } from './xml';

const summaryLength = 600;

const firstText = (node: unknown, names: string[]): string => {
  for (const name of names) {
    const value = textOf(child(node, name)).trim();
    if (value) return value;
  }
  return '';
};

function linkOf(node: unknown): string {
  const links = listOf(child(node, 'link'));
  const alternate = links.find((link) => [undefined, 'alternate'].includes(child(link, '@rel') as string | undefined));
  const target = child(alternate, '@href') ?? textOf(alternate);
  return decodeMarkup(String(target)).trim();
}

function linksIn(markup: string): string[] {
  const targets = (decodeMarkup(markup).match(/https?:\/\/[^\s"'<>()]+/gi) ?? []).map(decodeMarkup);
  return [...new Set(targets)].filter((url) => URL.canParse(url));
}

function toEntry(node: unknown): Entry | undefined {
  const title = plainTextOf(firstText(node, ['title']));
  const url = linkOf(node);
  const publishedAt = new Date(firstText(node, ['pubDate', 'published', 'dc:date', 'updated']));
  if (!title || !URL.canParse(url) || Number.isNaN(publishedAt.getTime())) return undefined;
  const summary = firstText(node, ['description', 'summary', 'content:encoded', 'content']);
  const fullText = firstText(node, ['content:encoded', 'content', 'description', 'summary']);
  return { title, url, publishedAt, summary: plainTextOf(summary).slice(0, summaryLength), links: linksIn(fullText) };
}

export function parseFeed(xml: string): Entry[] {
  const document = parseXml(xml);
  const channel = child(child(document, 'rss'), 'channel') ?? child(document, 'feed') ?? child(document, 'rdf:RDF');
  if (!channel) throw new Error('Not an RSS or Atom feed');
  const nodes = [
    ...listOf(child(channel, 'item')),
    ...listOf(child(channel, 'entry')),
  ];
  return nodes.flatMap((node) => toEntry(node) ?? []);
}
