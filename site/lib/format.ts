const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' });
  return (isoDate: string): string => formatter.format(new Date(isoDate)).replace(',', '');
};

export const longDate = format({ weekday: 'long', day: 'numeric', month: 'long' });
export const fullDate = format({ day: 'numeric', month: 'long', year: 'numeric' });
export const weekday = format({ weekday: 'long' });

const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

export const minutesInWords = (minutes: number): string =>
  `${words[minutes] ?? minutes} minute${minutes === 1 ? '' : 's'}`;

export const storyCount = (count: number): string =>
  count === 0 ? 'No new stories' : `${count} ${count === 1 ? 'story' : 'stories'}`;
