/**
 * The capture's course: which level/area the run is in on each frame, as FCEUX played the TAS
 * (fceux/movie_capture.play.txt), and which RAM cell holds it when that is not known yet.
 *
 *   node --experimental-strip-types --no-warnings libs/kit/src/experiments/capture-areas.ts [cell hex …] [--capture file]
 *   … capture-areas.ts --find [--min 4] [--max 80]
 *   … capture-areas.ts --seen 240:34,480:33,1200:32,…
 *
 * - Cells given (default: game.json `maps.levelCell`): every frame any of them changes, with all
 *   their values, then the frame count and the lag frames (Total Recall's area `$A6`, Front Line's
 *   world/level/area/mode, Predator's stage `$0D` and mode `$0511`).
 * - `--find` (or no cell given and no `maps.levelCell`): cells that look like a stage counter —
 *   between `--min` and `--max` changes over the whole run, mostly going up, at least 4 values
 *   (Adventures of Tom Sawyer).
 * - `--seen frame:value,…`: the value a picture of the run shows (a floor, a stage number) on some
 *   frames; prints the cells whose value in the capture is a one-to-one function of it (Die Hard:
 *   the floor in the HUD, `$0065` = floor − 29).
 *
 * Merged from die-hard, adventures-of-tom-sawyer, total-recall and front-line's capture-areas.ts.
 */
import { readCapture } from '../capture.ts';
import { capturePath, flag, hexList, levelCell, opt, positional } from './args.ts';

const path = capturePath();
const hex4 = (a: number) => `$${a.toString(16).padStart(4, '0').toUpperCase()}`;
const given = hexList(positional().join(','));
const seenArg = opt('seen');
const level = levelCell();
const cells = given.length ? given : level !== undefined && !flag('find') && !seenArg ? [level] : [];

if (seenArg) {
  // Per cell, the value seen for each shown value; a cell is it when every shown value has one cell
  // value and no two shown values share one.
  const at = new Map(seenArg.split(',').map((p) => p.split(':').map(Number) as [number, number]));
  const seen = Array.from({ length: 0x800 }, () => new Map<number, number>());
  const bad = new Array(0x800).fill(false);
  for (const c of readCapture(path)) {
    const shown = at.get(c.frame);
    if (shown === undefined) continue;
    for (let a = 0; a < 0x800; a++) {
      const v = seen[a].get(shown);
      if (v === undefined) seen[a].set(shown, c.ram[a]);
      else if (v !== c.ram[a]) bad[a] = true;
    }
  }
  for (let a = 0; a < 0x800; a++) {
    const vals = [...seen[a].values()];
    if (bad[a] || new Set(vals).size !== vals.length) continue;
    console.log(`${hex4(a)}  ${[...seen[a]].sort((x, y) => x[0] - y[0]).map(([s, v]) => `${s}:${v}`).join(' ')}`);
  }
} else if (cells.length) {
  let last = '';
  let lag = 0;
  let n = 0;
  let end = 0;
  for (const c of readCapture(path)) {
    n++;
    end = c.frame;
    if (c.lagged) lag++;
    const now = cells.map((a) => c.ram[a].toString(16).padStart(2, '0')).join(' ');
    if (now !== last) console.log(`frame ${c.frame}: ${cells.map((a, i) => `${hex4(a)}=${now.split(' ')[i]}`).join(' ')}`);
    last = now;
  }
  console.log(`${n} frames, last ${end}, ${lag} lagged`);
} else {
  const min = Number(opt('min') ?? 4);
  const max = Number(opt('max') ?? 80);
  const changes = new Map<number, [number, number][]>();
  let prev: Uint8Array | null = null;
  let last = 0;
  for (const c of readCapture(path)) {
    if (prev)
      for (let a = 0; a < 0x800; a++)
        if (c.ram[a] !== prev[a]) {
          let l = changes.get(a);
          if (!l) changes.set(a, (l = []));
          l.push([c.frame, c.ram[a]]);
        }
    prev = c.ram.slice();
    last = c.frame;
  }
  const rows = [...changes]
    .filter(([a, l]) => a >= 0x10 && (a < 0x100 || a >= 0x200) && l.length >= min && l.length <= max)
    .map(([a, l]) => ({
      a,
      n: l.length,
      ups: l.filter(([, v], i) => i === 0 || v > l[i - 1][1]).length,
      vals: new Set(l.map(([, v]) => v)).size,
    }))
    .filter((r) => r.ups >= r.n * 0.6 && r.vals >= 4)
    .sort((x, y) => y.vals - x.vals);
  console.log('last frame', last);
  for (const r of rows.slice(0, 30)) console.log(`${hex4(r.a)} changes ${r.n} up ${r.ups} values ${r.vals}`);
}
