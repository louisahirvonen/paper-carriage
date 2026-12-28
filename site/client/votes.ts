export type VoteCounter = {
  record(trailId: string, questionId: string, option: number): Promise<void>;
  shares(trailId: string, questionId: string): Promise<number[] | null>;
};

export const votes: VoteCounter = {
  record: async () => {},
  shares: async () => null,
};
