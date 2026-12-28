import type { Answers } from '../lib/profile';

export type TrailRecord = {
  card: number;
  furthestCard: number;
  finished: boolean;
  guess: number | null;
  answers: Answers;
  firstAnswers: Answers;
  decisions: number[];
  asides: string[];
  papers: string[];
};

const storageKey = 'paper-carriage';

const emptyRecord = (): TrailRecord => ({
  card: 0,
  furthestCard: 0,
  finished: false,
  guess: null,
  answers: {},
  firstAnswers: {},
  decisions: [],
  asides: [],
  papers: [],
});

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function restoreRecord(saved: unknown): TrailRecord {
  const record = emptyRecord();
  if (!isObject(saved)) return record;
  const matching = Object.entries(record).flatMap(([key, fallback]) => {
    const value = saved[key];
    const matches =
      key === 'guess'
        ? typeof value === 'number'
        : typeof value === typeof fallback && Array.isArray(value) === Array.isArray(fallback) && value !== null;
    return matches ? [[key, value]] : [];
  });
  return { ...record, ...Object.fromEntries(matching) };
}

export function parseRecords(json: string | null): Record<string, TrailRecord> {
  try {
    const saved: unknown = JSON.parse(json ?? '{}');
    if (!isObject(saved)) return {};
    return Object.fromEntries(Object.entries(saved).map(([id, record]) => [id, restoreRecord(record)]));
  } catch {
    return {};
  }
}

function load(): Record<string, TrailRecord> {
  try {
    return parseRecords(localStorage.getItem(storageKey));
  } catch {
    return {};
  }
}

let records = load();
const listeners = new Set<() => void>();

export const recordOf = (trailId: string): TrailRecord | undefined => records[trailId];
export const recordOrEmpty = (trailId: string): TrailRecord => records[trailId] ?? emptyRecord();

export function updateRecord(trailId: string, change: Partial<TrailRecord>): void {
  records = { ...records, [trailId]: { ...recordOrEmpty(trailId), ...change } };
  try {
    localStorage.setItem(storageKey, JSON.stringify(records));
  } catch {}
  for (const listener of listeners) listener();
}

export const onRecordChange = (listener: () => void): void => {
  listeners.add(listener);
};

export function reloadRecords(): void {
  records = load();
}
