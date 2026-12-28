import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import satori from 'satori';
import sharp from 'sharp';
import type { Trail } from '../../schema/trail';
import { objectArt } from './art';
import { wallColour } from './colours';
import { siteName } from './site';

const size = { width: 1200, height: 630 };
const fontPath = createRequire(import.meta.url).resolve('@fontsource/young-serif/files/young-serif-latin-400-normal.woff2');
const font = { name: 'Young Serif', data: await readFile(fontPath) };

const box = (style: Record<string, string | number>, children: unknown) => ({
  type: 'div',
  props: { style: { display: 'flex', ...style }, children },
});

export async function shareImage(trail: Trail): Promise<Buffer> {
  const art = `data:image/svg+xml;base64,${Buffer.from(objectArt(trail.object)).toString('base64')}`;
  const layout = box(
    { width: '100%', height: '100%', padding: 72, gap: 48, alignItems: 'center', color: '#1c1413', backgroundColor: wallColour(trail.date) },
    [
      box({ width: 668, flexDirection: 'column', gap: 28 }, [
        box({ fontSize: 30 }, siteName),
        box({ fontSize: 76, lineHeight: 1.05 }, trail.title),
        box({ fontSize: 32 }, trail.question),
      ]),
      { type: 'img', props: { src: art, width: 340, height: 340, style: { objectFit: 'contain' } } },
    ],
  );
  const svg = await satori(layout as Parameters<typeof satori>[0], { ...size, fonts: [font] });
  return sharp(Buffer.from(svg)).png().toBuffer();
}
