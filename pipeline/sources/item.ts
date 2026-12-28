import type { SourceConfig } from './config';

export type Entry = { title: string; url: string; publishedAt: Date; summary: string; links: string[] };
export type Item = Entry & { source: Pick<SourceConfig, 'id' | 'publisher' | 'kind' | 'role'>; eventUrl?: string };
export type Period = { from: Date; until: Date };

export const isWithin = (date: Date, { from, until }: Period): boolean => date >= from && date < until;

const trackingParameter = /^(utm_|fbclid$|gclid$|mc_)/;

export function normaliseUrl(input: string): string {
  const url = new URL(input);
  url.protocol = 'https:';
  url.hostname = url.hostname.replace(/^www\./, '');
  url.hash = '';
  for (const name of [...url.searchParams.keys()]) if (trackingParameter.test(name)) url.searchParams.delete(name);
  url.pathname = url.pathname.replace(/\/$/, '');
  return url.href;
}
