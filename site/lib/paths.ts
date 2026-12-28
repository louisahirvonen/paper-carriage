import type { Edition } from '../../schema/library';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export const path = (to: string): string => `${base}${to}`;
export const trailPath = (trailId: string): string => path(`/trails/${trailId}/`);
export const editionPath = (edition: Edition, newest: Edition | undefined): string =>
  edition === newest ? path('/') : path(`/days/${edition.date}/`);
