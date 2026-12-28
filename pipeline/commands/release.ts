import { Glob } from 'bun';
import { daySchema } from '../../schema/day';
import { buildLibrary } from '../../schema/library';
import { publish } from '../../schema/queued';
import { localDate } from '../edition';
import { nextInQueue } from '../queue';
import { summarise } from './summary';

const read = async (folder: string): Promise<Record<string, unknown>> => {
  const names = [...new Glob('*.json').scanSync({ cwd: folder, onlyFiles: true })];
  return Object.fromEntries(await Promise.all(names.map(async (name) => [name, await Bun.file(`${folder}/${name}`).json()])));
};

const [queue, days, trails] = await Promise.all([read('queue'), read('days'), read('trails')]);
const today = localDate(new Date());
const { due, expired, next } = nextInQueue(queue, Object.values(days).map((day) => daySchema.parse(day)), today);

if (expired.length) await summarise(`Past their use-by date: ${expired.join(', ')}`);
if (due) {
  await summarise(`The next story can go out on ${due}.`);
} else if (!next) {
  await summarise('The queue is empty.');
} else {
  const { trail, day } = publish(next.queued, next.slug, today);
  buildLibrary({ days: { ...days, [`${today}.json`]: day }, trails: { ...trails, [`${trail.id}.json`]: trail } });
  await Bun.write(`trails/${trail.id}.json`, `${JSON.stringify(trail, null, 2)}\n`);
  await Bun.write(`days/${today}.json`, `${JSON.stringify(day)}\n`);
  await Bun.file(`queue/${next.file}`).delete();
  await summarise(`Released “${trail.title}”. Stories left: ${Object.keys(queue).length - 1}.`);
}
