/**
 * The run's course through the areas (STATUS §8): every stay in an area — from the frame `$9C22`
 * loads it to the next load — with the world and level, the page it was entered at (`$0751` when
 * `$0752` says a pipe or a vine led there) and the camera's range while in play.
 *   node --experimental-strip-types --no-warnings src/area-visits.ts   → out/levels/visits.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from './run.ts';

export interface Visit {
  area: number;
  world: number;
  level: number;
  /** Movie frames: the load, and the last frame before the next load. */
  from: number;
  to: number;
  /** `$0752` at the load (0 the level's start, 1 a pipe's way down, 2 a pipe's or vine's exit…) and `$0751`. */
  entry: number;
  entryPage: number;
  /** The camera's least and greatest x while the area was in play (`$0770 = 1`, `$0772 = 3`). */
  camMin: number;
  camMax: number;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const run = new Run();
  const m = run.m;
  const visits: Visit[] = [];
  let cur: Visit | null = null;
  m.hooks.exec = (p) => {
    if (p !== 0x9c22) return;
    if (cur) cur.to = run.frame;
    cur = {
      area: m.ram[0x750] & 0x7f,
      world: m.ram[0x75f],
      level: m.ram[0x75c],
      from: run.frame + 1,
      to: -1,
      entry: m.ram[0x752],
      entryPage: m.ram[0x751],
      camMin: Infinity,
      camMax: -Infinity,
    };
    visits.push(cur);
  };
  const last = run.pads.length - 1;
  for (let f = 1; f <= last; f++) {
    run.to(f);
    if (cur && m.ram[0x770] === 1 && m.ram[0x772] === 3) {
      const cam = m.ram[0x71a] * 256 + m.ram[0x71c];
      cur.camMin = Math.min(cur.camMin, cam);
      cur.camMax = Math.max(cur.camMax, cam);
    }
  }
  if (cur) (cur as Visit).to = last;
  mkdirSync('out/levels', { recursive: true });
  writeFileSync('out/levels/visits.json', JSON.stringify(visits, null, 1));
  for (const v of visits) {
    console.log(
      `${v.world + 1}-${v.level + 1} area $${v.area.toString(16)} frames ${v.from}-${v.to} entry ${v.entry}/page ${v.entryPage} camera ${v.camMin}-${v.camMax}`,
    );
  }
}
