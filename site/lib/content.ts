import { buildLibrary } from '../../schema/library';

const published = {
  days: import.meta.glob('/days/*.json', { eager: true, import: 'default' }),
  trails: import.meta.glob('/trails/*.json', { eager: true, import: 'default' }),
};
const drafts = {
  days: import.meta.glob('/drafts/days/*.json', { eager: true, import: 'default' }),
  trails: import.meta.glob('/drafts/trails/*.json', { eager: true, import: 'default' }),
};

export const library = buildLibrary(import.meta.env.MODE === 'drafts' ? drafts : published);

export const paperCount = library.trails.reduce((sum, trail) => sum + trail.papers.length, 0);
