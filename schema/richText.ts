export type LinkKind = 'aside' | 'source';

export type RichToken =
  | { kind: 'text' | 'strong' | 'strike'; text: string }
  | { kind: LinkKind; text: string; id: string };

const pattern = /\*\*(.+?)\*\*|~~(.+?)~~|\[([^\]]+)\]\((aside|source):([a-z0-9-]+)\)/g;

export function parseRichText(input: string): RichToken[] {
  const tokens: RichToken[] = [];
  let end = 0;
  for (const match of input.matchAll(pattern)) {
    if (match.index > end) tokens.push({ kind: 'text', text: input.slice(end, match.index) });
    const [whole, strong, strike, label, kind, id] = match;
    if (strong) tokens.push({ kind: 'strong', text: strong });
    else if (strike) tokens.push({ kind: 'strike', text: strike });
    else tokens.push({ kind: kind as LinkKind, text: label!, id: id! });
    end = match.index + whole.length;
  }
  if (end < input.length) tokens.push({ kind: 'text', text: input.slice(end) });
  return tokens;
}

export function plainText(input: string): string {
  return parseRichText(input)
    .map((token) => token.text)
    .join('');
}
