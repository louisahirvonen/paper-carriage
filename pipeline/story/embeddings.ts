import { env, pipeline } from '@huggingface/transformers';

const model = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';
const revision = '2c4055b12046f11709e9df2c122e59ffbdc2f900';
const batchSize = 32;

env.cacheDir = '.cache/models';

export type Vector = number[];
export type Embed = (texts: string[]) => Promise<Vector[]>;

export const similarity = (a: Vector, b: Vector): number => a.reduce((sum, value, index) => sum + value * b[index]!, 0);

export async function createEmbedder(): Promise<Embed> {
  const extract = await pipeline('feature-extraction', model, { revision, dtype: 'q8' });
  return async (texts) => {
    const vectors: Vector[] = [];
    for (let start = 0; start < texts.length; start += batchSize) {
      const output = await extract(texts.slice(start, start + batchSize), { pooling: 'mean', normalize: true });
      vectors.push(...(output.tolist() as Vector[]));
    }
    return vectors;
  };
}
