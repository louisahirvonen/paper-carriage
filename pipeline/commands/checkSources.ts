import { collect } from '../sources/collect';
import { loadSources } from '../sources/config';
import { summarise } from './summary';

const checkedDays = 30;
const until = new Date();
const from = new Date(until);
from.setUTCDate(from.getUTCDate() - checkedDays);

const sources = await loadSources();
const { items, reports } = await collect(sources, { from, until });

const rows = sources.map((source, index) => {
  const report = reports[index]!;
  const newest = items
    .filter((item) => item.source.id === source.id)
    .map((item) => item.publishedAt.toISOString().slice(0, 10))
    .sort()
    .at(-1);
  return `| ${source.id} | ${source.kind} | ${report.error ? `❌ ${report.error}` : report.found} | ${newest ?? ''} |`;
});
const failed = reports.filter((report) => report.error);

await summarise(
  [
    `## ${sources.length - failed.length} of ${sources.length} sources work`,
    '',
    `| Source | Kind | Items in ${checkedDays} days | Newest |`,
    '|---|---|---|---|',
    ...rows,
  ].join('\n'),
);
if (failed.length) process.exitCode = 1;
