import { type Day, daySchema } from './day';
import { type Trail, trailSchema } from './trail';

export type Edition = Omit<Day, 'trailIds'> & { trails: Trail[] };

export type Library = { editions: Edition[]; trails: Trail[] };

function parseAll<T>(files: Record<string, unknown>, parse: (content: unknown) => T): T[] {
  return Object.entries(files).map(([path, content]) => {
    try {
      return parse(content);
    } catch (cause) {
      throw new Error(`Invalid content in ${path}`, { cause });
    }
  });
}

export function buildLibrary(files: { days: Record<string, unknown>; trails: Record<string, unknown> }): Library {
  const trails = new Map(parseAll(files.trails, (file) => trailSchema.parse(file)).map((trail) => [trail.id, trail]));
  const days = parseAll(files.days, (file) => daySchema.parse(file)).sort((a, b) => b.date.localeCompare(a.date));

  const find = (id: string, referrer: string): Trail => {
    const trail = trails.get(id);
    if (!trail) throw new Error(`${referrer} refers to unknown trail ${id}`);
    return trail;
  };

  const editions = days.map(({ trailIds, ...day }) => {
    const dayTrails = trailIds.map((id) => find(id, `Day ${day.date}`));
    if (dayTrails.some((trail) => trail.date !== day.date)) throw new Error(`Day ${day.date} lists a trail from another day`);
    if (new Set(dayTrails.map((trail) => trail.object)).size < dayTrails.length) {
      throw new Error(`Day ${day.date} uses the same object twice`);
    }
    const known = new Set(dayTrails.flatMap((trail) => trail.claims.map((claim) => claim.id)));
    const missing = day.claimIds.find((id) => !known.has(id));
    if (missing) throw new Error(`Day ${day.date} refers to unknown claim ${missing}`);
    return { ...day, trails: dayTrails };
  });

  for (const trail of trails.values()) {
    for (const card of trail.cards) if (card.nextTrail) find(card.nextTrail.trailId, `Trail ${trail.id}`);
  }

  return { editions, trails: editions.flatMap((edition) => edition.trails) };
}
