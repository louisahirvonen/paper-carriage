import { mkdir } from 'node:fs/promises';
import { createModel, type Reply } from '../pipeline/model';
import { readDocument } from '../pipeline/sources/document';
import { findOutdated } from '../pipeline/verify/claims';
import { ordinaryWordsIn } from '../pipeline/verify/facts';
import { writeDraft } from '../pipeline/write/draft';
import { extractClaims, type SourceDocuments } from '../pipeline/write/extract';
import { type EvalStory, loadStories } from './stories';

const { MODEL_URL: url = 'http://127.0.0.1:8080', MODEL_NAME: model = 'unnamed' } = process.env;
const output = 'evals/output';

async function readAll(story: EvalStory): Promise<{ documents: SourceDocuments; unread: string[] }> {
  const documents: SourceDocuments = new Map();
  const unread: string[] = [];
  for (const { id, publisher, url: address, publishedAt } of story.documents) {
    try {
      documents.set(id, { text: await readDocument(address), publishedAt, publisher });
    } catch (error) {
      unread.push(`${id}: ${error instanceof Error ? error.message : error}`);
    }
  }
  return { documents, unread };
}

const story = (await loadStories()).find(({ id }) => id === process.argv[2]);
if (!story) throw new Error(`Unknown story: ${process.argv[2]}`);

const replies: Reply[] = [];
const ask = createModel(url, (reply) => replies.push(reply));
const { documents, unread } = await readAll(story);
if (!documents.size) throw new Error(`No document could be read: ${unread.join('; ')}`);

const claims = await extractClaims(ask, story.topic, documents);
const outdated = findOutdated(claims.accepted, documents);
const extractionReplies = replies.length;
const ordinaryWords = ordinaryWordsIn([...documents.values()].map((document) => document.text));
const draft = claims.accepted.length ? await writeDraft(ask, story.topic, claims.accepted, ordinaryWords) : { plan: null, first: [], final: [] };

await mkdir(output, { recursive: true });
await Bun.write(
  `${output}/${story.id}.json`,
  JSON.stringify({ story: story.id, model, unread, claims, outdated, draft, replies, extractionReplies }, null, 2),
);
console.log(
  `${model}, ${story.id}: ${claims.accepted.length} claims kept, ${claims.rejected.length} rejected, ${draft.final.length} cards, ${Math.round(replies.reduce((sum, reply) => sum + reply.seconds, 0) / 60)} minutes`,
);
