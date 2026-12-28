import { XMLParser } from 'fast-xml-parser';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  textNodeName: '#text',
  parseTagValue: false,
  processEntities: false,
  htmlEntities: false,
  isArray: (name) => ['item', 'entry', 'link', 'url'].includes(name),
});

export type XmlNode = { [name: string]: unknown };

export const parseXml = (xml: string): XmlNode => parser.parse(xml) as XmlNode;

export const child = (node: unknown, name: string): unknown =>
  node && typeof node === 'object' ? (node as XmlNode)[name] : undefined;

export function textOf(node: unknown): string {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return textOf(node[0]);
  return typeof child(node, '#text') === 'string' ? (child(node, '#text') as string) : '';
}

export const listOf = (node: unknown): unknown[] => (Array.isArray(node) ? node : node === undefined ? [] : [node]);

const namedEntities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…' };

const decodeOnce = (value: string): string =>
  value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, entity: string) => {
    if (!entity.startsWith('#')) return namedEntities[entity.toLowerCase()] ?? whole;
    const code = entity[1]?.toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });

export const decodeMarkup = decodeOnce;

export const plainTextOf = (markup: string): string =>
  decodeOnce(decodeOnce(markup).replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
