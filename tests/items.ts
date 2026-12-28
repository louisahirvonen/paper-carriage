import type { Item } from '../pipeline/sources/item';

type Overrides = Partial<Omit<Item, 'source'>> & Partial<Item['source']>;

export const item = ({ id = 'source', publisher = 'Publisher', kind = 'press', role = 'leading', ...entry }: Overrides = {}): Item => ({
  title: 'Regulator fines AI company',
  url: `https://example.org/${crypto.randomUUID()}`,
  publishedAt: new Date('2026-12-21'),
  summary: '',
  links: [],
  ...entry,
  source: { id, publisher, kind, role },
});
