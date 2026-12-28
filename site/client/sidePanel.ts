import { create, find, findAll } from './dom';
import { recordOrEmpty, updateRecord } from './store';

const withItem = (items: string[], item: string): string[] => (items.includes(item) ? items : [...items, item]);

export function startSidePanel(trailId: string): void {
  const dialog = find<HTMLDialogElement>('[data-side-panel]');
  const crumbs = find('[data-crumbs]', dialog);
  const entries = new Map(findAll('[data-entry]', dialog).map((entry) => [entry.id, entry]));
  const titleOf = (id: string): string => entries.get(id)!.dataset.title!;
  let trail: string[] = [];

  const remember = (id: string): void => {
    const { asides, papers } = recordOrEmpty(trailId);
    const [, kind, name] = id.match(/^(aside|paper)-(.+)$/)!;
    updateRecord(trailId, kind === 'aside' ? { asides: withItem(asides, name!) } : { papers: withItem(papers, name!) });
  };

  const show = (): void => {
    const current = trail.at(-1)!;
    for (const [id, entry] of entries) entry.hidden = id !== current;
    crumbs.replaceChildren(
      create('button', { type: 'button', onclick: () => dialog.close() }, 'Story'),
      ...trail.map((id, index) =>
        id === current
          ? create('span', {}, titleOf(id))
          : create('button', { type: 'button', onclick: () => open(trail[index]!) }, titleOf(id)),
      ),
    );
    dialog.setAttribute('aria-label', titleOf(current));
    dialog.scrollTop = 0;
  };

  const open = (id: string): void => {
    const visited = trail.indexOf(id);
    trail = visited < 0 ? [...trail, id] : trail.slice(0, visited + 1);
    remember(id);
    show();
    if (!dialog.open) dialog.showModal();
  };

  document.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    const id = link?.hash.slice(1);
    if (!id || !entries.has(id)) return;
    event.preventDefault();
    open(id);
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => (trail = []));
  find('[data-close]', dialog).addEventListener('click', () => dialog.close());

  const linked = location.hash.slice(1);
  if (entries.has(linked)) open(linked);
}
