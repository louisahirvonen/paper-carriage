import { find, findAll } from './dom';

export function startShelf(): void {
  const shelf = find('[data-shelf]');
  const buttons = findAll('[data-filter]', shelf);
  const days = findAll('[data-day]', shelf);
  const nothing = find('[data-nothing]', shelf);

  const apply = (filter: string): void => {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
    for (const day of days) {
      const rows = findAll('[data-trail]', day);
      for (const row of rows) row.hidden = filter !== 'all' && row.dataset.progress !== filter;
      day.hidden = filter !== 'all' && rows.every((row) => row.hidden);
    }
    nothing.hidden = days.some((day) => !day.hidden);
  };

  for (const button of buttons) button.addEventListener('click', () => apply(button.dataset.filter!));
}
