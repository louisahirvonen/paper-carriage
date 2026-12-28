import { z } from 'zod';

const attempts = 2;
const timeoutMs = 60 * 60_000;
const longestWaitSeconds = 120;
const waits = 5;

const replySchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
  usage: z.object({ prompt_tokens: z.number(), completion_tokens: z.number() }).optional(),
});

export type Reply = { seconds: number; tokensRead: number; tokensWritten: number; valid: boolean };

export type Ask = <Schema extends z.ZodType>(request: { schema: Schema; instructions: string; material: string; temperature?: number }) => Promise<z.infer<Schema>>;

export type ModelServer = { url: string; key?: string; settings: Record<string, unknown> };

export const localServer = (url = 'http://127.0.0.1:8080'): ModelServer => ({
  url,
  settings: { max_tokens: 2_500, chat_template_kwargs: { enable_thinking: false } },
});

export const groqServer = (model: string, key: string): ModelServer => ({
  url: 'https://api.groq.com/openai',
  key,
  settings: { model, max_completion_tokens: 4_000, reasoning_effort: 'medium', include_reasoning: false },
});

export function serverFrom({ GROQ_MODEL, GROQ_API_KEY, MODEL_URL }: Record<string, string | undefined>): ModelServer {
  if (!GROQ_MODEL) return localServer(MODEL_URL);
  if (!GROQ_API_KEY) throw new Error('GROQ_API_KEY is missing');
  return groqServer(GROQ_MODEL, GROQ_API_KEY);
}

async function send({ url, key, settings }: ModelServer, request: Record<string, unknown>): Promise<Response> {
  for (let wait = 0; ; wait++) {
    const response = await fetch(`${url}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(key && { Authorization: `Bearer ${key}` }) },
      signal: AbortSignal.timeout(timeoutMs),
      timeout: false,
      body: JSON.stringify({ ...settings, ...request }),
    });
    const seconds = Number(response.headers.get('retry-after') ?? Infinity);
    if (response.status !== 429 || wait === waits || !(seconds <= longestWaitSeconds)) return response;
    await Bun.sleep(seconds * 1000);
  }
}

export const createModel =
  (server: ModelServer, onReply: (reply: Reply) => void = () => {}): Ask =>
  async ({ schema, instructions, material, temperature = 0.7 }) => {
    let failure: unknown;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      const startedAt = Date.now();
      const response = await send(server, {
        messages: [
          { role: 'system', content: instructions },
          { role: 'user', content: material },
        ],
        temperature,
        response_format: { type: 'json_schema', json_schema: { name: 'reply', strict: true, schema: z.toJSONSchema(schema) } },
      });
      if (!response.ok) throw new Error(`The model server answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
      const { choices, usage } = replySchema.parse(await response.json());
      const report = (valid: boolean) =>
        onReply({ seconds: (Date.now() - startedAt) / 1000, tokensRead: usage?.prompt_tokens ?? 0, tokensWritten: usage?.completion_tokens ?? 0, valid });
      try {
        const reply = schema.parse(JSON.parse(choices[0]!.message.content));
        report(true);
        return reply;
      } catch (error) {
        report(false);
        failure = error;
      }
    }
    throw new Error('The model gave no usable reply', { cause: failure });
  };
