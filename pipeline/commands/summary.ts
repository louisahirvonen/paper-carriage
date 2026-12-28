import { appendFile } from 'node:fs/promises';
import type { RunStory } from '../../schema/run';

export async function summarise(markdown: string): Promise<void> {
  console.log(markdown);
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) await appendFile(file, `${markdown}\n`);
}

const escapeMarkdown = (text: string): string => text.replace(/[\\`*_[\]<>|]/g, '\\$&');

export const describeStory = ({ title, score, items }: RunStory): string => {
  const publishers = [...new Set(items.map((item) => item.publisher))].join(', ');
  return `[${escapeMarkdown(title)}](${items[0]!.url}) (${escapeMarkdown(publishers)}; score ${score})`;
};
