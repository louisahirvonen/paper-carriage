import { appendFile } from 'node:fs/promises';
import type { Run, RunStory } from '../../schema/run';

export async function summarise(markdown: string): Promise<void> {
  console.log(markdown);
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) await appendFile(file, `${markdown}\n`);
}

export const escapeMarkdown = (text: string): string => text.replace(/[\\`*_[\]<>|]/g, '\\$&');

export const describeDeepDive = ({ parallelId, because }: NonNullable<Run['deepDive']>): string =>
  `${parallelId}, because of ${because.map(({ title, url }) => `[${escapeMarkdown(title)}](${url})`).join(', ')}`;

export const describeStory = ({ title, score, items }: RunStory): string => {
  const publishers = [...new Set(items.map((item) => item.publisher))].join(', ');
  return `[${escapeMarkdown(title)}](${items[0]!.url}) (${escapeMarkdown(publishers)}; score ${score})`;
};
