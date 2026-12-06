/**
 * The eight stages as maps: out/levels/maps.json + one PNG a stage (the field, 192 px high: the
 * nametable's rows 6-29 under the status bar), named as the stage cards name them.
 *   node --experimental-strip-types --no-warnings src/maps.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { cardText, stage, NAMES } from './level.ts';
import { render } from './render.ts';
import { isMain } from '../libs/kit/src/game.ts';

export const STAGES = 8;

/** Page level n (1…) of a stage index ($EE). */
export function placeOf(s: number): { n: number } | null {
  return s >= 0 && s < STAGES ? { n: s + 1 } : null;
}

export function build(out = 'out/levels') {
  mkdirSync(out, { recursive: true });
  const levels = [];
  for (let n = 0; n < STAGES; n++) {
    const s = stage(n);
    const { w, h, pixels } = render(s);
    const id = `stage-${String(n).padStart(2, '0')}`;
    writeFileSync(`${out}/${id}.png`, encodePng(pixels, w, h));
    // The name alone: the page puts "Stage n map" before it already.
    const label = NAMES[n];
    levels.push({
      n: n + 1,
      label,
      stage: n,
      name: NAMES[n],
      card: cardText(n),
      w,
      h,
      tops: [0],
      halves: s.route.length,
      pages: s.pages.length,
      pieces: [{ id, label, src: `${id}.png`, x: 0, y: 0, w, h }],
      next: n + 1 < STAGES ? [NAMES[n + 1]] : [],
    });
    console.log(`Stage ${n + 1}, ${label}: ${w}×${h}, ${s.route.length} halves of ${s.pages.length} pages; card ${cardText(n).join(' / ')}`);
  }
  writeFileSync(`${out}/maps.json`, JSON.stringify({ levels }, null, 1) + '\n');
}

if (isMain(import.meta.url)) build();
