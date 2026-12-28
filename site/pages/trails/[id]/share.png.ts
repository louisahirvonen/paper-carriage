import type { APIRoute, GetStaticPaths } from 'astro';
import type { Trail } from '../../../../schema/trail';
import { library } from '../../../lib/content';
import { shareImage } from '../../../lib/shareImage';

export const getStaticPaths = (() =>
  library.trails.map((trail) => ({ params: { id: trail.id }, props: { trail } }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ trail: Trail }> = async ({ props }) =>
  new Response(new Uint8Array(await shareImage(props.trail)), { headers: { 'Content-Type': 'image/png' } });
