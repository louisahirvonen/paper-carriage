import type { Entry, Period } from './item';
import { child, listOf, parseXml, plainTextOf, textOf } from './xml';

const maximumPages = 15;

export type SitemapPage = { url: string; modifiedAt: Date };

export function parseSitemap(xml: string, sitemapUrl: string, paths: string[]): SitemapPage[] {
  const pages = listOf(child(child(parseXml(xml), 'urlset'), 'url'));
  if (!pages.length) throw new Error('Not a sitemap of pages');
  return pages.flatMap((page) => {
    const location = textOf(child(page, 'loc')).trim();
    const modifiedAt = new Date(textOf(child(page, 'lastmod')));
    if (!URL.canParse(location) || Number.isNaN(modifiedAt.getTime())) return [];
    const { pathname } = new URL(location);
    return paths.some((path) => pathname.startsWith(path) && pathname !== path)
      ? [{ url: new URL(pathname, sitemapUrl).href, modifiedAt }]
      : [];
  });
}

const metaContent = (html: string, names: string[]): string => {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const name = tag.match(/(?:property|name)=["']([^"']+)["']/i)?.[1];
    if (name && names.includes(name)) return plainTextOf(tag.match(/content=(?:"([^"]*)"|'([^']*)')/i)?.slice(1).find(Boolean) ?? '');
  }
  return '';
};

const writtenDate = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2}, 20\d{2}\b/;
const bylineLength = 600;

function publicationDateOf(html: string): Date | undefined {
  const structured = html.match(/"(?:datePublished|publishedOn)\\?":\s*\\?"([^"\\]+)/)?.[1] ?? metaContent(html, ['article:published_time']);
  const byline = plainTextOf(html.slice(Math.max(0, html.search(/<h1\b/i)))).slice(0, bylineLength);
  const written = byline.match(writtenDate)?.[0];
  const date = new Date(structured || (written ? `${written} UTC` : ''));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function readPage(html: string, url: string): Entry | undefined {
  const title = metaContent(html, ['og:title', 'twitter:title']) || plainTextOf(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
  const publishedAt = publicationDateOf(html);
  if (!title || !publishedAt) return undefined;
  return {
    title: title.replace(/ \| [^|]+$/, ''),
    url,
    publishedAt,
    summary: metaContent(html, ['og:description', 'description']),
    links: [],
  };
}

export async function collectFromSitemap(
  xml: string,
  source: { url: string; paths: string[] },
  period: Period,
  fetchPage: (url: string) => Promise<string>,
): Promise<Entry[]> {
  const pages = parseSitemap(xml, source.url, source.paths)
    .filter((page) => page.modifiedAt >= period.from)
    .sort((a, b) => b.modifiedAt.getTime() - a.modifiedAt.getTime())
    .slice(0, maximumPages);
  const entries: Entry[] = [];
  for (const page of pages) entries.push(...[readPage(await fetchPage(page.url), page.url)].filter((entry) => entry !== undefined));
  return entries;
}
