import { Glob } from 'bun';
import type { Reply } from '../pipeline/model';
import type { Draft } from '../pipeline/write/draft';
import type { Extraction } from '../pipeline/write/extract';

export type Result = {
  story: string;
  model: string;
  unread: string[];
  claims: Extraction;
  outdated: string[];
  draft: Draft;
  replies: Reply[];
  extractionReplies: number;
};

const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);
const share = (part: number, whole: number): string => (whole ? `${Math.round((100 * part) / whole)}%` : 'none');
const isVoiceProblem = (problem: string): boolean => /^(Contrast by denial|Question answered|Hype|Says why)/.test(problem);
const isUnsupported = (problem: string): boolean => problem.startsWith('Goes beyond');

export function scoreModel(results: Result[]): Record<string, string | number> {
  const accepted = sum(results.map(({ claims }) => claims.accepted.length));
  const rejected = results.flatMap(({ claims }) => claims.rejected);
  const madeUpEvidence = rejected.filter(({ problems }) => problems.some((problem) => problem.includes('its evidence is not in'))).length;
  const [first, final] = [results.flatMap(({ draft }) => draft.first), results.flatMap(({ draft }) => draft.final)];
  const clean = (cards: typeof first) => cards.filter(({ problems }) => problems.length === 0).length;
  const replies = results.flatMap((result) => result.replies);
  const minutes = results.map((result) => sum(result.replies.map((reply) => reply.seconds)) / 60);
  return {
    'Stories finished': results.length,
    'Claims kept': accepted,
    'Claims rejected by code': share(rejected.length, accepted + rejected.length),
    'Evidence not in the source': share(madeUpEvidence, accepted + rejected.length),
    'Cards clean on first draft': share(clean(first), first.length),
    'Cards clean after one rewrite': share(clean(final), final.length),
    'Stories with 3 or more clean cards': share(results.filter(({ draft }) => clean(draft.final) >= 3).length, results.length),
    'Cards breaking a voice rule': share(first.filter(({ problems }) => problems.some(isVoiceProblem)).length, first.length),
    'Cards with an unsupported sentence, first draft': share(first.filter(({ problems }) => problems.some(isUnsupported)).length, first.length),
    'Cards with an unsupported sentence, final': share(final.filter(({ problems }) => problems.some(isUnsupported)).length, final.length),
    'Valid JSON on the first try': share(replies.filter((reply) => reply.valid).length, replies.length),
    'Minutes per story, median': Math.round([...minutes].sort((a, b) => a - b)[Math.floor(minutes.length / 2)] ?? 0),
    'Minutes per story, slowest': Math.round(Math.max(0, ...minutes)),
    'Tokens written per second': Math.round((10 * sum(replies.map((reply) => reply.tokensWritten))) / Math.max(1, sum(replies.map((reply) => reply.seconds)))) / 10,
  };
}

export async function loadResults(folder: string): Promise<Map<string, Result[]>> {
  const byModel = new Map<string, Result[]>();
  for (const path of new Glob('**/*.json').scanSync(folder)) {
    if (path.endsWith('support-check.json')) continue;
    const result = (await Bun.file(`${folder}/${path}`).json()) as Result;
    byModel.set(result.model, [...(byModel.get(result.model) ?? []), result]);
  }
  return byModel;
}

export function scoreTable(byModel: Map<string, Result[]>): string {
  const models = [...byModel.keys()].sort();
  const scores = models.map((model) => scoreModel(byModel.get(model)!));
  const rows = Object.keys(scores[0] ?? {}).map((measure) => `| ${measure} | ${scores.map((score) => score[measure]).join(' | ')} |`);
  return [`| Measure | ${models.join(' | ')} |`, `|---|${models.map(() => '---').join('|')}|`, ...rows].join('\n');
}

if (import.meta.main) console.log(scoreTable(await loadResults(process.argv[2] ?? 'evals/output')));
