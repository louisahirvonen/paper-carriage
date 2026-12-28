import { findAll, selectOne } from './dom';
import { onRecordChange, recordOrEmpty, updateRecord } from './store';
import { votes } from './votes';

export function startQuestions(trailId: string): void {
  for (const question of findAll('[data-question]')) {
    const id = question.dataset.question!;
    const options = findAll('[data-option]', question);
    const responses = findAll('[data-response]', question);
    const beforehand = findAll('[data-before-answer]', question);
    const afterwards = findAll('[data-after-answer]', question);

    const show = (): void => {
      const answer = recordOrEmpty(trailId).answers[id];
      selectOne(options, responses, answer);
      for (const element of beforehand) element.hidden = answer !== undefined;
      for (const element of afterwards) element.hidden = answer === undefined;
      options.forEach((option, index) => {
        for (const label of findAll('[data-yours]', option)) label.hidden = index !== answer;
      });
    };

    const showShares = async (): Promise<void> => {
      const shares = await votes.shares(trailId, id);
      if (!shares || recordOrEmpty(trailId).answers[id] === undefined) return;
      options.forEach((option, index) => {
        option.style.setProperty('--share', `${shares[index]}%`);
        for (const label of findAll('[data-share]', option)) label.textContent = `${shares[index]}% of readers`;
      });
    };

    options.forEach((option, index) =>
      option.addEventListener('click', async () => {
        const { answers, firstAnswers } = recordOrEmpty(trailId);
        updateRecord(trailId, {
          answers: { ...answers, [id]: index },
          firstAnswers: { [id]: index, ...firstAnswers },
        });
        await votes.record(trailId, id, index);
        await showShares();
      }),
    );

    onRecordChange(show);
    show();
    void showShares();
  }
}
