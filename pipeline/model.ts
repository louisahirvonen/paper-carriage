import { z } from 'zod';

const attempts = 2;
const timeoutMs = 20 * 60_000;
const maximumTokens = 2_500;

const replySchema = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) });

export type Ask = <Schema extends z.ZodType>(request: { schema: Schema; instructions: string; material: string }) => Promise<z.infer<Schema>>;

export const createModel =
  (baseUrl: string): Ask =>
  async ({ schema, instructions, material }) => {
    let failure: unknown;
    for (let attempt = 1; attempt <= attempts; attempt++) {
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
          temperature: 0.7,
          max_tokens: maximumTokens,
          chat_template_kwargs: { enable_thinking: false },
          response_format: { type: 'json_schema', json_schema: { name: 'reply', strict: true, schema: z.toJSONSchema(schema) } },
        }),
      });
      if (!response.ok) throw new Error(`The model server answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
      try {
        return schema.parse(JSON.parse(replySchema.parse(await response.json()).choices[0]!.message.content));
      } catch (error) {
        failure = error;
      }
    }
    throw new Error('The model gave no usable reply', { cause: failure });
  };
