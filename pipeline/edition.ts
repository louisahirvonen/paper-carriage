import type { Period } from './sources/item';

const timeZone = 'Europe/Stockholm';
const collectedDays = 3;
const middayHour = 12;

export function shiftDate(date: string, days: number): string {
  const shifted = new Date(date);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

export const localDate = (now: Date): string => now.toLocaleDateString('sv-SE', { timeZone });

export function editionFor(now: Date): string {
  const today = localDate(now);
  const hour = Number(now.toLocaleTimeString('sv-SE', { timeZone, hour: '2-digit' }));
  return hour >= middayHour ? shiftDate(today, 1) : today;
}

export function periodUntil(until: Date): Period {
  const from = new Date(until);
  from.setUTCDate(from.getUTCDate() - collectedDays);
  return { from, until };
}
