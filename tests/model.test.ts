import { afterEach, expect, test } from 'bun:test';
import { z } from 'zod';
import { createModel, serverFrom } from '../pipeline/model';

const schema = z.object({ answer: z.string() });
const request = { schema, instructions: 'Answer.', material: 'A question' };
const good = () => Response.json({ choices: [{ message: { content: '{"answer":"yes"}' } }] });
let server: ReturnType<typeof Bun.serve> | undefined;

function answering(replies: (() => Response)[]) {
  const headers: Headers[] = [];
  server = Bun.serve({
    port: 0,
    fetch: (received) => {
      headers.push(received.headers);
      return replies.shift()!();
    },
  });
  return { headers, ask: createModel({ url: server.url.origin, key: 'test-key', settings: {} }) };
}

afterEach(() => server?.stop(true));

test('a request waits for a short limit and then goes through', async () => {
  const { ask, headers } = answering([() => new Response('slow down', { status: 429, headers: { 'retry-after': '0.01' } }), good]);
  expect(await ask(request)).toEqual({ answer: 'yes' });
  expect(headers.map((sent) => sent.get('authorization'))).toEqual(['Bearer test-key', 'Bearer test-key']);
});

test('a used-up daily limit stops the run', async () => {
  const { ask, headers } = answering([() => new Response('daily limit', { status: 429, headers: { 'retry-after': '3600' } })]);
  await expect(ask(request)).rejects.toThrow('429');
  expect(headers).toHaveLength(1);
});

test('a reply that breaks the format is asked for again, and other errors are not', async () => {
  const broken = answering([() => new Response('see failed_generation', { status: 400 }), good]);
  expect(await broken.ask(request)).toEqual({ answer: 'yes' });
  server?.stop(true);
  const refused = answering([() => new Response('bad request', { status: 400 }), good]);
  await expect(refused.ask(request)).rejects.toThrow('400');
});

test('a hosted model needs its key', () => {
  expect(() => serverFrom({ GROQ_MODEL: 'some-model' })).toThrow('GROQ_API_KEY');
  expect(serverFrom({ GROQ_API_KEY: 'test-key' }).key).toBeUndefined();
});
