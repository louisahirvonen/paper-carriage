import { comparable } from './text';

const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const month = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const dayFirst = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${month}\\b`, 'g');
const monthFirst = new RegExp(`\\b${month}\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b(?!,?\\d)`, 'g');
const isoDate = /\b20\d{2}-(\d{2})-(\d{2})\b/g;

const numberWords = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const scales: Record<string, number> = { hundred: 1e2, thousand: 1e3, k: 1e3, million: 1e6, m: 1e6, mn: 1e6, billion: 1e9, bn: 1e9, b: 1e9, trillion: 1e12, tn: 1e12 };
const numeral = /(?<![\p{L}\d])(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:\s?(hundred|thousand|million|billion|trillion|bn|mn|tn|[kmb])\b)?/giu;
const spelled = new RegExp(`\\b(${numberWords.slice(2).join('|')})\\b(?: (hundred|thousand|million|billion|trillion)\\b)?`, 'gi');

const capitalised = String.raw`\p{Lu}[\p{L}\p{N}’'&-]*`;
const name = new RegExp(`${capitalised}(?:(?: (?:of|the|for|and|de|von|van))* ${capitalised})*`, 'gu');
const sentenceStart = /(?:^|[.!?:;]["”’)]?\s+|["“‘(]|\n)$/u;
const ordinaryOpeners = new Set(
  `a about after again all already also although an and another any anyone as asked at because before both but by companies during each earlier either even every everyone few first for four from half has have he her here his how however i if in instead is it its last later many members more most much neither never next no nobody none nor not nothing now of on once one only or other others our out over people reporting researchers she since so some someone something soon still such than that the their them then there these they this those though three through to today two under until unlike up we what when where whether which while who whoever why with within without you your yes`.split(' '),
);
const familiarNames = new Set(['ai', 'eu', 'us', 'uk']);
const calendarWords = new Set([...months, 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);

export type Facts = { dates: string[]; numbers: number[]; names: string[] };

const monthNumber = (written: string): number => months.findIndex((full) => full.startsWith(written.slice(0, 3).toLowerCase())) + 1;
const formatDate = (day: string | number, monthIndex: number): string => {
  const full = months[monthIndex - 1] ?? '';
  return `${Number(day)} ${full.charAt(0).toUpperCase()}${full.slice(1)}`;
};

function takeDates(text: string): { dates: string[]; rest: string } {
  const dates: string[] = [];
  const take = (date: string): string => {
    dates.push(date);
    return ' ';
  };
  const rest = text
    .replace(isoDate, (_, monthIndex: string, day: string) => take(formatDate(day, Number(monthIndex))))
    .replace(dayFirst, (_, day: string, written: string) => take(formatDate(day, monthNumber(written))))
    .replace(monthFirst, (_, written: string, day: string) => take(formatDate(day, monthNumber(written))));
  return { dates, rest };
}

function numbersIn(text: string): number[] {
  const numerals = [...text.matchAll(numeral)].map(
    ([, whole, fraction = '', scale]) => Number(`${whole!.replaceAll(',', '')}${fraction}`) * (scale ? scales[scale.toLowerCase()]! : 1),
  );
  const words = [...text.matchAll(spelled)].map(([, word, scale]) => numberWords.indexOf(word!.toLowerCase()) * (scale ? scales[scale.toLowerCase()]! : 1));
  return [...new Set([...numerals, ...words].map((value) => Number(value.toPrecision(12))))];
}

export type OrdinaryWords = Set<string>;

export const ordinaryWordsIn = (texts: string[]): OrdinaryWords =>
  new Set(texts.flatMap((text) => text.match(/(?<![\p{L}\p{N}’'-])\p{Ll}{2,}/gu) ?? []));

function namesIn(text: string, ordinaryWords: OrdinaryWords): string[] {
  const isOrdinary = (word: string) => ordinaryOpeners.has(word) || (word !== 'new' && ordinaryWords.has(word));
  const names: string[] = [];
  for (const match of text.matchAll(name)) {
    const words = match[0].replace(/[’']s$/, '').split(' ');
    if (sentenceStart.test(text.slice(0, match.index)) && isOrdinary(words[0]!.toLowerCase())) words.shift();
    while (words.length && /^(of|the|for|and|de|von|van)$/.test(words[0]!)) words.shift();
    const found = words.join(' ');
    if (found.length > 1 && !calendarWords.has(found.toLowerCase()) && !familiarNames.has(found.toLowerCase())) names.push(found);
  }
  return [...new Set(names)];
}

export function factsIn(text: string, ordinaryWords: OrdinaryWords = new Set()): Facts {
  const { dates, rest } = takeDates(text);
  return { dates: [...new Set(dates)], numbers: numbersIn(rest), names: namesIn(rest, ordinaryWords) };
}

const significantWords = (name: string): string[] =>
  name.split(/[\s-]+/).map((word) => comparable(word).replace(/'s$/, '')).filter((word) => word.length > 1 && !/^(of|the|for|and|de|von|van)$/.test(word));

export function unsupportedFacts(text: string, support: string, ordinaryWords?: OrdinaryWords): string[] {
  const [stated, known] = [factsIn(text, ordinaryWords), factsIn(support)];
  const knownWords = new Set(comparable(support).match(/[\p{L}\p{N}&]+/gu));
  const isKnownName = (candidate: string) => significantWords(candidate).every((word) => (word.match(/[\p{L}\p{N}&]+/gu) ?? []).every((part) => knownWords.has(part) || knownWords.has(part.replace(/s$/, ''))));
  return [
    ...stated.dates.filter((date) => !known.dates.includes(date)),
    ...stated.numbers.filter((number) => !known.numbers.includes(number)).map(String),
    ...stated.names.filter((candidate) => !isKnownName(candidate)),
  ];
}
