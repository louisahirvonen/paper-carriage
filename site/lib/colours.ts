import type { Mark } from '../../schema/cards';

export const markColours: Record<Mark, string> = {
  red: '#ff5533',
  ink: '#1c1413',
  pink: '#ff9db8',
  rust: '#c8321a',
  grey: '#8a7a76',
  white: '#ffffff',
};

const wallColours = ['#ff9d7a', '#a9d8ff', '#ffc4d6', '#ffd94d'];
const millisecondsPerDay = 86_400_000;

export function wallColour(isoDate: string): string {
  const dayNumber = Date.parse(isoDate) / millisecondsPerDay;
  return wallColours[dayNumber % wallColours.length]!;
}
