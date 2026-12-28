import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';
import { extractText, getDocumentProxy } from 'unpdf';
import { looksLikeInstructions } from '../verify/instructions';
import { FetchError, fetchAllowed } from './http';

const largestDocument = 20_000_000;
const shortestText = 300;

const tidy = (text: string): string =>
  text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');

export function textOfPage(html: string): string {
  const { document } = parseHTML(html);
  if (!document?.documentElement) return '';
  for (const block of document.querySelectorAll('p, li, h1, h2, h3, h4, td, th, blockquote, br')) block.append('\n');
  const article = new Readability(document as unknown as Document).parse();
  return tidy(article?.textContent ?? '');
}

async function textOfPdf(bytes: Uint8Array): Promise<string> {
  const { text } = await extractText(await getDocumentProxy(bytes), { mergePages: false });
  return tidy(text.join('\n'));
}

export const removeInstructions = (text: string): string =>
  text
    .split('\n')
    .filter((paragraph) => !looksLikeInstructions(paragraph))
    .join('\n');

export async function readDocument(url: string): Promise<string> {
  const response = await fetchAllowed(url);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > largestDocument) throw new FetchError('The document is too large');
  const isPdf = new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-';
  const text = removeInstructions(isPdf ? await textOfPdf(bytes) : textOfPage(new TextDecoder().decode(bytes)));
  if (text.length < shortestText) throw new FetchError('The page has no readable text');
  return text;
}
