import { z } from 'zod';
import { fetchText } from '../sources/http';

const api = 'https://en.wikipedia.org/w/api.php';
const officialHost = /(\.|^)(gov|mil|int|europa\.eu)$|\.(gov|gouv|govt|gob|go)\.[a-z]{2}$/;
const linksKept = 4;
const articleLength = 6_000;
const titleMatchNeeded = 0.75;

const responseSchema = z.object({
  query: z
    .object({
      pages: z.array(
        z.object({
          title: z.string(),
          index: z.number(),
          fullurl: z.url(),
          pageprops: z.object({ disambiguation: z.string().optional() }).optional(),
          extlinks: z.array(z.object({ url: z.string() })).default([]),
        }),
      ),
    })
    .optional(),
});

const articleSchema = z.object({ query: z.object({ pages: z.array(z.object({ extract: z.string() })).min(1) }) });

export type Reference = { title: string; url: string; officialLinks: string[] };

const request = async (parameters: Record<string, string>): Promise<unknown> =>
  JSON.parse(await fetchText(`${api}?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...parameters })}`, { ignoreRobots: true }));

export async function readArticle(title: string): Promise<string> {
  const { query } = articleSchema.parse(await request({ prop: 'extracts', explaintext: '1', titles: title }));
  return query.pages[0]!.extract.slice(0, articleLength);
}

const wordsOf = (name: string): string[] => name.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)?.filter((word) => !['the', 'and', 'for'].includes(word)) ?? [];

export function isSameName(asked: string, title: string): boolean {
  const [askedWords, titleWords] = [new Set(wordsOf(asked)), new Set(wordsOf(title))];
  const shared = [...askedWords].filter((word) => titleWords.has(word)).length;
  return shared > 0 && shared / Math.max(askedWords.size, titleWords.size) >= titleMatchNeeded;
}

function officialLinksIn(urls: string[]): string[] {
  const secure = urls.map((url) => url.replace(/^http:/, 'https:')).filter((url) => URL.canParse(url) && officialHost.test(new URL(url).hostname));
  const onePerPage = new Map(secure.map((url) => [new URL(url).origin + new URL(url).pathname, url]));
  return [...onePerPage.values()].slice(0, linksKept);
}

export async function findReference(name: string): Promise<Reference | null> {
  const response = await request({
    generator: 'search',
    gsrsearch: name.replace(/\(.*?\)/g, ''),
    gsrlimit: '3',
    prop: 'info|extlinks|pageprops',
    inprop: 'url',
    ppprop: 'disambiguation',
    ellimit: 'max',
  });
  const { query: found } = responseSchema.parse(response);
  const page = found?.pages
    .sort((a, b) => a.index - b.index)
    .find((candidate) => !candidate.pageprops && isSameName(name.replace(/\(.*?\)/g, ''), candidate.title));
  return page ? { title: page.title, url: page.fullurl, officialLinks: officialLinksIn(page.extlinks.map((link) => link.url)) } : null;
}
