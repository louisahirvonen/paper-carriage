import { describe, expect, test } from 'bun:test';
import { removeDuplicates } from '../pipeline/sources/collect';
import { loadSources } from '../pipeline/sources/config';
import { parseFeed } from '../pipeline/sources/feed';
import { normaliseUrl } from '../pipeline/sources/item';
import { parseSitemap, readPage } from '../pipeline/sources/sitemap';
import { item } from './items';

test('the source list is valid', async () => {
  expect((await loadSources()).length).toBeGreaterThan(0);
});

describe('feeds', () => {
  test('reads RSS, with escaped markup and links', () => {
    const [entry] = parseFeed(`<rss><channel><item>
      <title><![CDATA[Fines &amp; rules]]></title><link>https://example.org/a?x=1&amp;y=2</link>
      <pubDate>Mon, 21 Dec 2026 10:00:00 GMT</pubDate>
      <description>&lt;p&gt;See &lt;a href="https://example.com/doc"&gt;the document&lt;/a&gt;&lt;/p&gt;</description>
    </item></channel></rss>`);
    expect(entry).toEqual({
      title: 'Fines & rules',
      url: 'https://example.org/a?x=1&y=2',
      publishedAt: new Date('2026-12-21T10:00:00Z'),
      summary: 'See the document',
      links: ['https://example.com/doc'],
    });
  });

  test('reads Atom and prefers the publication date to the update', () => {
    const [entry] = parseFeed(`<feed><entry><title>Report</title>
      <link rel="self" href="https://example.org/self"/><link href="https://example.org/report"/>
      <updated>2026-12-21T00:00:00Z</updated><published>2026-12-01T00:00:00Z</published></entry></feed>`);
    expect(entry).toMatchObject({ url: 'https://example.org/report', publishedAt: new Date('2026-12-01') });
  });

  test('skips entries without a date and rejects pages that are not feeds', () => {
    expect(parseFeed('<rss><channel><item><title>A</title><link>https://example.org</link></item></channel></rss>')).toEqual([]);
    expect(() => parseFeed('<html><body>Blocked</body></html>')).toThrow('Not an RSS or Atom feed');
  });
});

describe('sitemaps', () => {
  test('keeps only pages under the chosen paths, on the site’s own host', () => {
    const xml = `<urlset><url><loc>https://127.0.0.1/news/a</loc><lastmod>2026-12-20</lastmod></url>
      <url><loc>https://127.0.0.1/about</loc><lastmod>2026-12-20</lastmod></url></urlset>`;
    expect(parseSitemap(xml, 'https://example.org/sitemap.xml', ['/news/'])).toEqual([
      { url: 'https://example.org/news/a', modifiedAt: new Date('2026-12-20') },
    ]);
  });

  test('takes the date from the page and ignores pages without one', () => {
    const page = (byline: string) => `<title>Progress report | Work</title><h1>Progress report</h1><div>${byline}</div>`;
    expect(readPage(page('Feb 5, 2024'), 'https://example.org/a')).toMatchObject({
      title: 'Progress report',
      publishedAt: new Date('2024-02-05'),
    });
    expect(readPage(page('Updated often'), 'https://example.org/a')).toBeUndefined();
  });
});

test('one address written two ways is one item', () => {
  expect(normaliseUrl('http://www.example.org/a/?utm_source=x&id=1#top')).toBe(normaliseUrl('https://example.org/a?id=1'));
  const url = 'https://example.org/a';
  expect(removeDuplicates([item({ url }), item({ url: `${url}/?utm_source=x`, title: 'Other' })])).toHaveLength(1);
});
