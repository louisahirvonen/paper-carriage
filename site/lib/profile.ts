import { type DimensionId, dimensionIds, dimensions } from '../../schema/dimensions';
import type { Trail } from '../../schema/trail';

export type Answers = Record<string, number>;
export type ProfileSource = {
  questions: {
    id: string;
    text: string;
    options: { text: string; profileNote?: string | undefined }[];
    dimensions: Partial<Record<DimensionId, number[]>>;
  }[];
  tensions: Trail['tensions'];
};

export type Axis = {
  title: string;
  low: string;
  high: string;
  position: number;
  leaning: string;
  basedOn: { question: string; answer: string }[];
};

export type Profile = {
  answered: number;
  total: number;
  axes: Axis[];
  notes: string[];
  tensions: string[];
  changed: { question: string; firstAnswer: string }[];
};

export const minimumAnswers = 3;
const minimumAnswersPerAxis = 2;
const maximumTensions = 2;
const leaningThreshold = 0.34;

export function profileSource(trail: Trail): ProfileSource {
  return {
    questions: trail.questions.map(({ id, text, options, dimensions }) => ({
      id,
      text,
      options: options.map(({ text, profileNote }) => ({ text, profileNote })),
      dimensions,
    })),
    tensions: trail.tensions,
  };
}

export function buildProfile(source: ProfileSource, answers: Answers, firstAnswers: Answers): Profile {
  const answered = source.questions.flatMap((question) => {
    const option = question.options[answers[question.id] ?? -1];
    return option ? [{ question, option, index: answers[question.id]! }] : [];
  });
  const profile: Profile = {
    answered: answered.length,
    total: source.questions.length,
    axes: [],
    notes: [],
    tensions: [],
    changed: [],
  };
  if (answered.length < minimumAnswers) return profile;

  for (const id of dimensionIds) {
    const relevant = answered.filter(({ question }) => question.dimensions[id]);
    if (relevant.length < minimumAnswersPerAxis) continue;
    const position =
      relevant.reduce((sum, { question, index }) => sum + question.dimensions[id]![index]!, 0) / relevant.length;
    const { title, low, high, leanings } = dimensions[id];
    const side = position < -leaningThreshold ? 'low' : position > leaningThreshold ? 'high' : 'middle';
    profile.axes.push({
      title,
      low,
      high,
      position,
      leaning: leanings[side],
      basedOn: relevant.map(({ question, option }) => ({ question: question.text, answer: option.text })),
    });
  }

  profile.notes = answered.flatMap(({ option }) => option.profileNote ?? []);
  profile.tensions = source.tensions
    .filter(({ when }) => Object.entries(when).every(([id, option]) => answers[id] === option))
    .slice(0, maximumTensions)
    .map(({ text }) => text);
  profile.changed = answered.flatMap(({ question, index }) => {
    const first = firstAnswers[question.id];
    const option = first === undefined || first === index ? undefined : question.options[first];
    return option ? [{ question: question.text, firstAnswer: option.text }] : [];
  });
  return profile;
}
