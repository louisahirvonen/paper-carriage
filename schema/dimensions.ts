export const dimensions = {
  authority: {
    title: 'Who should draw the line',
    low: 'The labs',
    high: 'Outside authorities',
    leanings: {
      low: 'You lean towards letting labs run their own tests, with the law kept back.',
      middle: 'You sit between trusting labs and policing them.',
      high: 'You lean towards outside authorities setting the limits.',
    },
  },
  timing: {
    title: 'When to act',
    low: 'Once the facts are in',
    high: 'At the first warning',
    leanings: {
      low: 'You’d rather act late and be right.',
      middle: 'You want a clear trigger, such as harm to someone else, before acting.',
      high: 'You’d rather act early and risk a false alarm.',
    },
  },
} as const;

export type DimensionId = keyof typeof dimensions;
export const dimensionIds = Object.keys(dimensions) as [DimensionId, ...DimensionId[]];
