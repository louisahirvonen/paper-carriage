import { formatNumber } from '../lib/guess';
import { type Axis, buildProfile, minimumAnswers, type ProfileSource } from '../lib/profile';
import type { Deck } from './deck';
import { create, find, findAll, richNodes } from './dom';
import { onRecordChange, recordOrEmpty, updateRecord } from './store';

type ProfileData = ProfileSource & { guess: { unit: string; answerLabel: string } | null };

const linkButton = (label: string, onclick: () => void): HTMLButtonElement =>
  create('button', { type: 'button', className: 'text-button', onclick }, label);

function axisView(axis: Axis): HTMLElement {
  const percent = Math.round(50 + axis.position * 50);
  const scale = create('i', { role: 'img', ariaLabel: `${percent} on a scale from 0, ${axis.low}, to 100, ${axis.high}` });
  scale.style.setProperty('--position', `${percent}%`);
  return create(
    'div',
    { className: 'axis' },
    create('b', {}, axis.title),
    scale,
    create('div', { className: 'axis-ends' }, create('span', {}, axis.low), create('span', {}, axis.high)),
    create('p', {}, axis.leaning),
    create(
      'details',
      {},
      create('summary', {}, 'Which answers count here'),
      ...axis.basedOn.map(({ question, answer }) => create('p', {}, `${question} `, create('b', {}, answer))),
    ),
  );
}

export function startProfile({ trailId, element, goTo }: Deck): void {
  const container = element.querySelector<HTMLElement>('[data-profile]');
  if (!container) return;
  const data = JSON.parse(find('[data-profile-data]', container).textContent!) as ProfileData;
  const stance = find('[data-stance]', container);
  const recap = find('[data-recap]', container);
  const asides = findAll('[data-entry][id^="aside-"]');

  const cardOfNextQuestion = (answered: Record<string, number>): number =>
    findAll('[data-card]', element).findIndex((card) =>
      findAll('[data-question]', card).some((question) => !(question.dataset.question! in answered)),
    );

  const readingView = (): HTMLElement => {
    const record = recordOrEmpty(trailId);
    const unopened = asides.find((aside) => !record.asides.includes(aside.id.replace('aside-', '')));
    const guess =
      data.guess && record.guess !== null
        ? `You guessed ${formatNumber(record.guess)} ${data.guess.unit}. The answer: ${data.guess.answerLabel.toLowerCase()}. `
        : '';
    const view = create('p', {}, guess, `You opened ${record.asides.length} of ${asides.length} side stories. `);
    if (unopened) {
      view.append('One you haven’t read: ', create('a', { className: 'hole', href: `#${unopened.id}` }, unopened.dataset.title!));
    }
    return view;
  };

  const show = (): void => {
    const { answers, firstAnswers } = recordOrEmpty(trailId);
    const profile = buildProfile(data, answers, firstAnswers);

    if (profile.answered < minimumAnswers) {
      const progress = profile.answered
        ? `You’ve answered ${profile.answered} of ${profile.total} questions.`
        : 'You haven’t answered any of the questions yet.';
      stance.replaceChildren(
        create('p', {}, `${progress} With three or more, this page can describe where you lean.`),
        create(
          'button',
          { type: 'button', className: 'button is-solid', onclick: () => goTo(cardOfNextQuestion(answers)) },
          'Go to the next question',
        ),
      );
    } else {
      stance.replaceChildren(
        ...profile.axes.map(axisView),
        ...profile.notes.map((note) => create('p', {}, ...richNodes(note))),
      );
    }

    recap.replaceChildren(
      ...(profile.tensions.length ? [create('h3', {}, 'Where your answers pull against each other')] : []),
      ...profile.tensions.map((tension) => create('p', { className: 'tension' }, tension)),
      ...(profile.changed.length ? [create('h3', {}, 'You changed your mind')] : []),
      ...profile.changed.map(({ question, firstAnswer }) =>
        create('p', {}, `${question} You started with “${firstAnswer}”.`),
      ),
      create('h3', {}, 'What you read'),
      readingView(),
      create(
        'p',
        { className: 'text-buttons' },
        linkButton('Back to the start', () => goTo(0)),
        linkButton('Clear my answers', () => updateRecord(trailId, { answers: {}, firstAnswers: {}, decisions: [] })),
      ),
    );
  };

  onRecordChange(show);
  show();
}
