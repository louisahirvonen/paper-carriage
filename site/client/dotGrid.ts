import { type Mark } from '../../schema/cards';
import { markColours } from '../lib/colours';
import { prefersStillness } from './dom';

export type DotGroup = { upTo: number; mark: Mark };

const dotsPerFrame = 220;
const running = new WeakMap<HTMLCanvasElement, number>();

function columnsFor(total: number, width: number, height: number): number {
  let columns = Math.ceil(Math.sqrt((total * width) / height));
  while (Math.ceil(total / columns) * (width / columns) > height) columns++;
  return columns;
}

export function drawDots(
  canvas: HTMLCanvasElement,
  options: { total: number; groups: DotGroup[]; restColour: string; dotSize: number; animate?: boolean },
): void {
  const { total, groups, restColour, dotSize, animate = false } = options;
  const { clientWidth: width, clientHeight: height } = canvas;
  const context = canvas.getContext('2d');
  if (!context || !width || !height) return;

  cancelAnimationFrame(running.get(canvas) ?? 0);
  const density = devicePixelRatio || 1;
  canvas.width = width * density;
  canvas.height = height * density;
  context.scale(density, density);

  const columns = columnsFor(total, width, height);
  const cell = width / columns;
  let drawn = 0;
  const draw = (): void => {
    const end = animate && !prefersStillness ? Math.min(total, drawn + dotsPerFrame) : total;
    for (; drawn < end; drawn++) {
      const group = groups.find(({ upTo }) => drawn < upTo);
      context.fillStyle = group ? markColours[group.mark] : restColour;
      context.fillRect((drawn % columns) * cell, Math.floor(drawn / columns) * cell, cell * dotSize, cell * dotSize);
    }
    if (drawn < total) running.set(canvas, requestAnimationFrame(draw));
  };
  draw();
}

export function clearDots(canvas: HTMLCanvasElement): void {
  cancelAnimationFrame(running.get(canvas) ?? 0);
  canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
}
