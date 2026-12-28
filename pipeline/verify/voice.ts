import { plainText } from '../../schema/richText';

const rules: [string, RegExp][] = [
  ['Contrast by denial', /\b(?:it|this|that)(?:[’']s| is| was)(?: not|n[’']t)\b[^.?!]{1,80}[,;–—-]\s*(?:it|this|that)(?:[’']s| is| was)\b|\b(?:is|was|are) (?:an? |the )?[\w-]+(?: [\w-]+)?, not (?:an? |the )?[\w-]+[.!]/i],
  ['Question answered by the next sentence', /(?:^|[.!?]\s+)(?:\S+\s+){0,4}\S+\?\s+(?:It|They|Because|No|Yes|Nobody|None|The|A)\b/],
  ['Hype', /\b(groundbreaking|game[- ]chang\w+|revolutionary|unprecedented|chilling|stunning|alarming|changes everything)\b/i],
  ['Says why it matters', /\b(this (?:matters|shows|highlights|underscores)|worth noting|important(?:ly)?,|the lesson is|raises (?:important|serious) questions)\b/i],
];

export const checkVoice = (copy: string): string[] =>
  rules.flatMap(([name, pattern]) => {
    const found = plainText(copy).match(pattern)?.[0].trim();
    return found ? [`${name}: “${found}”`] : [];
  });
