import { type Storyline, storylinesSchema } from '../schema/storyline';

export const loadStorylines = async (): Promise<Storyline[]> => storylinesSchema.parse(await Bun.file('storylines.json').json());
