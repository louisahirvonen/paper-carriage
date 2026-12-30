import type { ObjectId } from '../../schema/cards';

const files = import.meta.glob<string>('../art/objects/*.svg', { eager: true, query: '?raw', import: 'default' });

export function objectArt(id: ObjectId | 'papers'): string {
  const svg = files[`../art/objects/${id}.svg`];
  if (!svg) throw new Error(`No drawing for object ${id}`);
  return svg;
}
