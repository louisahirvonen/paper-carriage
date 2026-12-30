import { trailSchema } from '../../schema/trail';
import { readDocument } from '../sources/document';
import type { Documents } from '../verify/claims';
import { checkDepth } from '../verify/depth';
import { checkTrail, textOf } from '../verify/trail';

const [file, option] = process.argv.slice(2);
if (!file) throw new Error('Usage: bun run draft:check <file> [--text]');

const parsed = trailSchema.safeParse(await Bun.file(file).json());
if (!parsed.success) {
  console.log(parsed.error.issues.map(({ path, message }) => `- ${path.join('.')}: ${message}`).join('\n'));
  process.exit(1);
}
const trail = parsed.data;

if (option === '--text') {
  console.log(textOf(trail));
  process.exit(0);
}

const documents: Documents = new Map();
await Promise.all(
  trail.sources.map(async ({ id, url, publishedAt }) => {
    try {
      documents.set(id, { text: await readDocument(url), publishedAt });
    } catch (error) {
      console.log(`${id} could not be read: ${error instanceof Error ? error.message : error}`);
    }
  }),
);

const { problems: factProblems, toConfirm } = checkTrail(trail, documents);
const problems = [...factProblems, ...checkDepth(trail)];
const list = (lines: string[]): string => lines.map((line) => `- ${line}`).join('\n') || 'None';
console.log(`Problems\n${list(problems)}\n\nConfirm by hand\n${list(toConfirm)}`);
process.exit(problems.length ? 1 : 0);
