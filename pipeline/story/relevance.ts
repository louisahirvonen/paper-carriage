import type { Item } from '../sources/item';

const labsAndProducts = /\b(OpenAI|Anthropic|DeepMind|ChatGPT|Claude|Gemini|Copilot|Grok|Nvidia)\b/i;
const mentionsAi = /\b(AI|A\.I\.|artificial intelligence|artificiell intelligens|chatbots?|LLMs?|language models?|deepfakes?|AGI)\b/i;

const startsWithAny = (stems: string[]) => new RegExp(`\\b(?:${stems.join('|')})`, 'gi');
const governance = startsWithAny([
  'laws?\\b', 'lawsuit', 'lawmaker', 'legislat', 'bills?\\b', 'AI Act', 'regulat', 'enforce', 'court', 'judges?\\b', 'su(?:e|es|ed|ing)\\b',
  'ban(?:s|ned)?\\b', 'fine[ds]\\b', 'penalt', 'commission', 'parliament', 'congress', 'senat', 'veto', 'treaty', 'export control',
  'watchdog', 'guidance', 'standards?\\b', 'sandbox', 'liab', 'oversight', 'illegal', 'smuggl', 'prosecut', 'indict', 'chip export', 'tillsyn', 'förordning', 'vägled', 'sanktion',
]);
const safety = startsWithAny([
  'safety', 'safeguard', 'guardrail', 'danger', 'harm', 'misuse', 'attack', 'intrusion', 'incident', 'breach', 'escap', 'evad', 'decept',
  'conceal', 'alignment', 'evaluat', 'monitorab', 'jailbreak', 'loss of control', 'self-improv', 'risk',
]);
const commentary =
  /\b(letters?|editorial|opinion|podcast|manifesto|predictions?|lessons|webinar|roundtable|seminars?|round-?up|most[- ]read|year in review|\d{4} review|what to expect|(?:\w+ )?questions\b.*|\d+ charts)\b/i;

const cyberattack = /\b(cyber[- ]?(?:attack|incident|breach|security incident)|hack(?:s|ed|ers?|ing)?\b|(?:data |security )?breach|ransomware|intrusion|break-in|breaks into|attack)/i;
const publicAuthority =
  /\b(regulators?|regulations?|laws?|legislation|lawmakers?|bill|AI Act|parliament|congress|senate|minister|commissioner|watchdog|data protection authority)\b/i;

const titleWeight = 2;
const strongMatch = 8;

const matches = (text: string): number =>
  [governance, safety].reduce((sum, terms) => sum + new Set(text.toLowerCase().match(terms)).size, 0);

export const mentionsAny = (copy: string, keywords: string[]): boolean =>
  keywords.some((keyword) => new RegExp(`\\b${keyword}(?:s|es)?\\b`, 'i').test(copy));

export const isMainlyAboutAi = (item: Pick<Item, 'title'>): boolean => mentionsAi.test(item.title) || labsAndProducts.test(item.title);

export const isCommentary = (item: Pick<Item, 'title'>): boolean => commentary.test(item.title);

export const isOrdinaryCyberattack = (title: string, copy: string): boolean =>
  cyberattack.test(title) && !publicAuthority.test(copy) && !labsAndProducts.test(copy);

export function relevanceOf(item: Item): number {
  if (!mentionsAi.test(`${item.title} ${item.summary}`)) return 0;
  const inTitle = matches(item.title);
  return inTitle ? Math.min(1, (inTitle * titleWeight + matches(item.summary)) / strongMatch) : 0;
}
