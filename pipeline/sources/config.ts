import { parse } from 'yaml';
import { z } from 'zod';
import { slug, text } from '../../schema/cards';
import { sourceKinds } from '../../schema/trail';

const base = z.object({
  id: slug,
  publisher: text,
  kind: z.enum(sourceKinds),
  url: z.url({ protocol: /^https$/ }),
  documentedApi: z.boolean().default(false),
  role: z.enum(['leading', 'supporting', 'aggregator']).default('leading'),
});

const sourceSchema = z.discriminatedUnion('type', [
  base.extend({ type: z.literal('feed') }),
  base.extend({ type: z.literal('federal-register'), documentedApi: z.literal(true).default(true) }),
  base.extend({ type: z.literal('sitemap'), paths: z.array(z.string().startsWith('/')).min(1) }),
]);

export type SourceConfig = z.infer<typeof sourceSchema>;

export function parseSources(yaml: string): SourceConfig[] {
  const sources = z.array(sourceSchema).min(1).parse(parse(yaml));
  if (new Set(sources.map((source) => source.id)).size < sources.length) throw new Error('Duplicate source id');
  return sources;
}

export const loadSources = async (): Promise<SourceConfig[]> => parseSources(await Bun.file('sources.yaml').text());
