import { find, findAll, prefersStillness } from './dom';
import { onRecordChange, recordOf, recordOrEmpty, updateRecord } from './store';

export type Deck = { trailId: string; element: HTMLElement; goTo(card: number): void };

export function startDeck(): Deck {
  const element = find('[data-deck]');
  const trailId = element.dataset.deck!;
  const cards = findAll('[data-card]', element);
  const segments = findAll('[data-segment]');
  const back = find<HTMLButtonElement>('[data-back]');
  const next = find('[data-next]');
  const last = cards.length - 1;

  const saved = recordOf(trailId);
  let current = saved && !saved.finished ? Math.min(saved.card, last) : 0;

  const scrollTo = (card: number, behavior: ScrollBehavior): void =>
    element.scrollTo({ left: card * element.clientWidth, behavior });

  const goTo = (card: number): void =>
    scrollTo(Math.max(0, Math.min(last, card)), prefersStillness ? 'instant' : 'smooth');

  const show = (): void => {
    segments.forEach((segment, index) => {
      segment.classList.toggle('is-passed', index <= current);
      if (index === current) segment.setAttribute('aria-current', 'step');
      else segment.removeAttribute('aria-current');
    });
    back.disabled = current === 0;
    next.textContent = current === last ? 'Finish' : 'Next';
    const record = recordOrEmpty(trailId);
    updateRecord(trailId, {
      card: current,
      furthestCard: Math.max(record.furthestCard, current),
      finished: record.finished || current === last,
    });
  };

  element.addEventListener('scroll', () => {
    const card = Math.round(element.scrollLeft / element.clientWidth);
    if (card === current) return;
    current = card;
    show();
  });
  new ResizeObserver(() => scrollTo(current, 'instant')).observe(element);

  back.addEventListener('click', () => goTo(current - 1));
  next.addEventListener('click', () => {
    if (current === last) location.assign(find<HTMLAnchorElement>('[data-leave]').href);
    else goTo(current + 1);
  });
  document.addEventListener('click', (event) => {
    const target = (event.target as Element).closest<HTMLElement>('[data-go-to]');
    if (target) goTo(Number(target.dataset.goTo));
  });
  document.addEventListener('keydown', (event) => {
    if ((event.target as Element).matches('input') || document.querySelector('dialog[open]')) return;
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    goTo(current + step);
  });

  const revealLaterNotes = (): void => {
    const seen = recordOrEmpty(trailId).furthestCard + 1;
    for (const note of findAll('[data-unlock-at]')) note.hidden = seen < Number(note.dataset.unlockAt);
  };
  onRecordChange(revealLaterNotes);

  scrollTo(current, 'instant');
  show();
  return { trailId, element, goTo };
}
