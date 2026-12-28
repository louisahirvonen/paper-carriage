import { z } from 'zod';

const attempts = 2;
const timeoutMs = 60 * 60_000;
const maximumTokens = 2_500;

const replySchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
  usage: z.object({ prompt_tokens: z.number(), completion_tokens: z.number() }).optional(),
});

export type Reply = { seconds: number; tokensRead: number; tokensWritten: number; valid: boolean };

export type Ask = <Schema extends z.ZodType>(request: { schema: Schema; instructions: string; material: string; temperature?: number }) => Promise<z.infer<Schema>>;

export const createModel =
  (baseUrl: string, onReply: (reply: Reply) => void = () => {}): Ask =>
  async ({ schema, instructions, material, temperature = 0.7 }) => {
    let failure: unknown;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      const startedAt = Date.now();
      const response = await fetch(`${baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
        timeout: false,
        body: JSON.stringify({
          messages: [
            { role: 'system', content: instructions },
            { role: 'user', content: material },
          ],
          temperature,
          max_tokens: maximumTokens,
          chat_template_kwargs: { enable_thinking: false },
          response_format: { type: 'json_schema', json_schema: { name: 'reply', strict: true, schema: z.toJSONSchema(schema) } },
        }),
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
