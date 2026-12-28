import { describeGuess, formatNumber, guessFromSlider } from '../lib/guess';
import { create, find, findAll, selectOne } from './dom';
import { clearDots, drawDots, type DotGroup } from './dotGrid';
import { onRecordChange, recordOrEmpty, updateRecord } from './store';

const redrawOnResize = (canvas: HTMLCanvasElement, draw: () => void): void =>
  new ResizeObserver(draw).observe(canvas);

function startTabs(): void {
  for (const group of findAll('[data-tabs]')) {
    const buttons = findAll('[data-tab]', group);
    const panels = findAll('[data-tab-panel]', group);
    buttons.forEach((button, index) => button.addEventListener('click', () => selectOne(buttons, panels, index)));
    selectOne(buttons, panels, 0);
  }
}

function startDotStages(): void {
  for (const card of findAll('[data-dot-stages]')) {
    const canvas = find<HTMLCanvasElement>('canvas', card);
    const { total, stages } = JSON.parse(card.dataset.dotStages!) as { total: number; stages: DotGroup[][] };
    let stage = 0;
    const draw = (): void =>
      drawDots(canvas, { total, groups: stages[stage]!, restColour: '#4a3a37', dotSize: 0.7 });
    findAll('[data-tab]', card).forEach((button, index) =>
      button.addEventListener('click', () => {
        stage = index;
        draw();
      }),
    );
    redrawOnResize(canvas, draw);
  }
}

function startGuess(trailId: string): void {
  for (const card of findAll('[data-guess]')) {
    const { answer, groups } = JSON.parse(card.dataset.guess!) as { answer: number; groups: DotGroup[] };
    const slider = find<HTMLInputElement>('input', card);
    const canvas = find<HTMLCanvasElement>('canvas', card);

    const draw = (animate: boolean): void => {
      if (recordOrEmpty(trailId).guess === null) return clearDots(canvas);
      drawDots(canvas, { total: answer, groups, restColour: '#ffffff', dotSize: 0.78, animate });
    };
    const show = (): void => {
      const { guess } = recordOrEmpty(trailId);
      find('[data-ask]', card).hidden = guess !== null;
      find('[data-reveal]', card).hidden = guess === null;
      find('[data-caption-before]', card).hidden = guess !== null;
      find('[data-caption-after]', card).hidden = guess === null;
      if (guess !== null) find('[data-verdict]', card).textContent = describeGuess(guess, answer);
    };

    const value = (): number => guessFromSlider(Number(slider.value));
    const showValue = (): void => {
      const label = formatNumber(value());
      find('output', card).textContent = label;
      slider.setAttribute('aria-valuetext', label);
    };
    slider.addEventListener('input', showValue);
    find('[data-submit]', card).addEventListener('click', () => {
      updateRecord(trailId, { guess: value() });
      show();
      draw(true);
    });
    showValue();
    show();
    redrawOnResize(canvas, () => draw(false));
  }
}

function startDecisions(trailId: string): void {
  for (const card of findAll('[data-decisions]')) {
    const choices = findAll('[data-choice]', card);
    const summary = find('[data-summary]', card);

    const show = (): void => {
      const marked = recordOrEmpty(trailId).decisions.filter((index) => choices[index]);
      choices.forEach((choice, index) => {
        const isMarked = marked.includes(index);
        choice.setAttribute('aria-pressed', String(isMarked));
        find('[data-yours]', choice).hidden = !isMarked;
      });
      const earliest = choices[Math.min(...marked)];
      if (!earliest) return summary.replaceChildren();
      const remarks = marked.toSorted((a, b) => a - b).flatMap((index) => choices[index]!.dataset.remark ?? []);
      summary.replaceChildren(
        `You’d have changed ${marked.length} of ${choices.length}, starting with `,
        create('b', {}, earliest.dataset.date!),
        `. ${[...remarks, 'Nobody can say what would have followed.'].join(' ')}`,
      );
    };

    choices.forEach((choice, index) =>
      choice.addEventListener('click', () => {
        const { decisions } = recordOrEmpty(trailId);
        updateRecord(trailId, {
          decisions: decisions.includes(index) ? decisions.filter((item) => item !== index) : [...decisions, index],
        });
      }),
    );
    onRecordChange(show);
    show();
  }
}

export function startCards(trailId: string): void {
  startTabs();
  startDotStages();
  startGuess(trailId);
  startDecisions(trailId);
}
