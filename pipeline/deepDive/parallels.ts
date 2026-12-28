import { type Parallel, parallelsSchema } from '../../schema/parallel';

export const loadParallels = async (): Promise<Parallel[]> => parallelsSchema.parse(await Bun.file('parallels.json').json());
