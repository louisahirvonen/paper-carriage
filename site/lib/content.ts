import { buildLibrary } from '../../schema/library';

export const library = buildLibrary({
  days: import.meta.glob('/days/*.json', { eager: true, import: 'default' }),
  trails: import.meta.glob('/trails/*.json', { eager: true, import: 'default' }),
});

export const paperCount = library.trails.reduce((sum, trail) => sum + trail.papers.length, 0);
