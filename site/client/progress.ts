import { find, findAll } from './dom';
import { onRecordChange, recordOf, reloadRecords } from './store';

type Progress = 'unread' | 'started' | 'read';

function progressOf(trailId: string): Progress {
  const record = recordOf(trailId);
  if (!record) return 'unread';
  return record.finished ? 'read' : 'started';
}

function describe(trailId: string, cardCount: number): string {
  const record = recordOf(trailId);
  if (!record) return 'Unread';
  return record.finished ? 'Read' : `Card ${record.card + 1} of ${cardCount}`;
}

function showTrail(element: HTMLElement): void {
  const trailId = element.dataset.trail!;
  const cardCount = Number(element.dataset.cards);
  element.dataset.progress = progressOf(trailId);
  for (const status of findAll('[data-status]', element)) status.textContent = describe(trailId, cardCount);
  for (const bar of findAll('[data-bar]', element)) {
    bar.hidden = element.dataset.progress !== 'started';
    bar.style.setProperty('--read', String(((recordOf(trailId)?.furthestCard ?? 0) + 1) / cardCount));
  }
}

function showUnreadCount(element: HTMLElement): void {
  const unread = element.dataset.unreadOf!.split(' ').filter((id) => progressOf(id) === 'unread').length;
  element.textContent = `, ${unread || 'none'} unread`;
}

function showSuggestion(list: HTMLElement): void {
  const suggestions = findAll('[data-suggest]', list);
  const next = suggestions.find((item) => progressOf(item.dataset.suggest!) === 'unread');
  for (const item of suggestions) item.hidden = item !== next;
  find('[data-nothing-left]', list).hidden = next !== undefined;
}

function showPapers(): void {
  const papers = findAll('[data-paper]');
  let picked = 0;
  for (const paper of papers) {
    const [trailId, paperId] = paper.dataset.paper!.split('/') as [string, string];
    paper.hidden = !recordOf(trailId)?.papers.includes(paperId);
    if (!paper.hidden) picked++;
  }
  for (const count of findAll('[data-papers-picked]')) count.textContent = String(picked);
  for (const note of findAll('[data-papers-note]')) note.hidden = (note.dataset.papersNote === 'some') !== picked > 0;
}

function showToday(): void {
  const today = new Date().toLocaleDateString('sv-SE');
  for (const label of findAll('[data-today]')) label.hidden = label.dataset.today !== today;
}

export function showProgress(): void {
  findAll('[data-trail]').forEach(showTrail);
  findAll('[data-unread-of]').forEach(showUnreadCount);
  findAll('[data-suggestions]').forEach(showSuggestion);
  showPapers();
  showToday();
}

export function startProgress(): void {
  showProgress();
  onRecordChange(showProgress);
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    reloadRecords();
    showProgress();
  });
}
