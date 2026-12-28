import { mkdir } from 'node:fs/promises';
import { readDocument } from '../sources/document';

const folder = '.cache/pages';
await mkdir(folder, { recursive: true });

await Promise.all(
  process.argv.slice(2).map(async (url) => {
    try {
      const file = `${folder}/${Bun.hash(url).toString(36)}.txt`;
      await Bun.write(file, await readDocument(url));
      console.log(`${file}  ${url}`);
    } catch (error) {
      console.log(`Not readable (${error instanceof Error ? error.message : error})  ${url}`);
    }
  }),
);
