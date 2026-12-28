import { parseRichText } from '../../schema/richText';

export function find<T extends HTMLElement>(selector: string, root: ParentNode = document): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element ${selector}`);
  return element;
}

export const findAll = <T extends HTMLElement>(selector: string, root: ParentNode = document): T[] => [
  ...root.querySelectorAll<T>(selector),
];

export function create<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  properties: Partial<HTMLElementTagNameMap[Tag]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[Tag] {
  const element = Object.assign(document.createElement(tag), properties);
  element.append(...children);
  return element;
}

export const richNodes = (text: string): (Node | string)[] =>
  parseRichText(text).map((token) => (token.kind === 'strong' ? create('b', {}, token.text) : token.text));

export function selectOne(buttons: HTMLElement[], panels: HTMLElement[], selected: number | undefined): void {
  buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === selected)));
  panels.forEach((panel, index) => (panel.hidden = index !== selected));
}

export const prefersStillness = matchMedia('(prefers-reduced-motion: reduce)').matches;
