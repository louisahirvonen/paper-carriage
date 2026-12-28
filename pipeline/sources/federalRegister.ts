import { z } from 'zod';
import type { Entry } from './item';

const responseSchema = z.object({
  results: z.array(
    z.object({ title: z.string(), html_url: z.url(), publication_date: z.iso.date(), abstract: z.string().nullable() }),
  ),
});

export const parseFederalRegister = (json: string): Entry[] =>
  responseSchema.parse(JSON.parse(json)).results.map((document) => ({
    title: document.title,
    url: document.html_url,
    publishedAt: new Date(document.publication_date),
    summary: document.abstract ?? '',
    links: [],
  }));
