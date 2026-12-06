/**
 * Every pipe of level 1's sewer on the headless NES (STATUS §5, src/sewer.ts): into the sewer by the
 * street's own manhole path, then for each record of table 6 (bank 5 `$9BB9`) whose target is not the
 * street (`/$C0`), Harry stood at that record's from column on a screen the game drew there itself, and
 * the ladder climbed — Up and Down apart — with the warp (`$DF96`) watched. Writes
 * out/levels/pipes-checked.json.
 *
 * - Into the sewer: on street A, Up runs `$AFC5-$AFEC`, which goes to the sewer entry `$DEA0` when the
 *   object under Harry is a manhole (`$043B,X` = $8B); the bot makes that byte $8B at `$AFE5` and gives
 *   the entry's column check (`$DEB0`) street column $03A (record `$9BDD`: sewer $00E ← street $03A).
 *   From there on the game's own code runs: Harry at the foot of the entry's ladder (column $00E).
 * - To a column: the camera moved under Harry does not move what he collides with (the climb stops where
 *   the entry screen's ladders end whatever the column), so the bot fires one warp (`$9BB9`, from the
 *   entry screen: Harry's column made $00C, y $A0, Down) and puts the column wanted into the camera at
 *   `$E009`, right after `$DFF6-$E007` set it; the game then scrolls the screen in and puts Harry there
 *   as after any warp: camera = column − 8, his x ≈ $80, his column (`$CC4E`) = the column.
 * - On the pipe: Harry put at heights $18-$B0 and let come to rest (40 frames, no keys: on a floor, or
 *   held on a ladder; the game's own arrival height too); from every distinct rest, Up or Down held up to
 *   250 frames. A height Harry cannot stay at drops him when a key
 *   is pressed, so a warp from a fall is told apart by the code that led to it (below): a fall counts
 *   only from the height the game itself stood him at (Down there steps him off into a shaft: a drop).
 *   Where nothing fires he is walked 4-48 frames left or right first (the ladder a column aside).
 * - Which code went to `$DF96` is kept (`via`): the climb's edge checks `$C1C7` (Up, y < $10) and `$C1F9`
 *   (Down, y $B4-$C7), or `$BD00` (a fall below $B4 in the sewer) — only the climb the way pressed counts.
 * - A warp: `$DFF6` runs with `$02/$03` on the record taken (bank 5 at $8000); "after" is read once the
 *   camera has stood still 20 frames past 120: his world column = `$E6` + (x + (`$06` & 15)) / 16.
 *
 *   node --experimental-strip-types --no-warnings src/experiments/pipe-bot.ts [record hex …]
 */
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { Visit, BUTTON } from '../visit.ts';
import { saveState, loadState } from '../../libs/kit/src/machine.ts';
import { pipes } from '../sewer.ts';

const v = new Visit(1);
const m = v.m, r = m.ram;
const e6 = () => r[0xe6] | (r[0xe7] << 8);
const fine = () => r[6] & 15;
const hcol = () => (e6() + ((r[0x23] + fine()) >> 4)) & 0xffff;
const hex = (n: number, w = 3) => n.toString(16).padStart(w, '0');

/** The way into `$DF96`: the climb's own edge checks (`$C1C7` Up past y $10, `$C1F9` Down past $B4) or
 * another (`$BD00`: falling below $B4 in the sewer; `$BA93`). */
const VIA: Record<number, string> = { 0xc1c7: 'climb up', 0xc1f9: 'climb down', 0xbd00: 'fall', 0xba93: 'ba93' };
let via = '';
let entering = true;
let taken = -1;
let overCamera = -1;
m.hooks.exec = (p) => {
  if (entering) {
    if (p === 0xafe5) r[0x43b + m.cpu.x] = 0x8b;
    if (p === 0xdeb0) { r[0] = 0x3a; r[1] = 0; entering = false; }
    return;
  }
  if (VIA[p] && !via) via = VIA[p];
  if (p === 0xdff6 && taken < 0) taken = r[2] | (r[3] << 8);
  if (p === 0xe009 && overCamera >= 0) { r[0xe6] = overCamera & 255; r[0xe7] = overCamera >> 8; overCamera = -1; }
};
v.press(BUTTON.up, 2).wait(150);
if (r[0xca] !== 2) throw new Error(`not in the sewer: $CA ${r[0xca]}`);
const entered = { e6: hex(e6()), x: r[0x23], y: r[0x45], col: hex(hcol()) };
const s0 = saveState(m);
type State = ReturnType<typeof saveState>;

/** Past a warp: the camera stands ~40 frames before the screen scrolls in (~60 more), so 120 frames,
 * then until the camera has stood still 20 frames (at most 400). */
function settle() {
  v.wait(120);
  let last = e6(), still = 0;
  for (let f = 0; f < 400 && still < 20; f++) { v.wait(1); if (e6() === last) still++; else (still = 0), (last = e6()); }
}
const where = () => ({ e6: hex(e6()), x: r[0x23], y: r[0x45], fine: fine(), col: hex(hcol()), ca: r[0xca] });

/** Harry stood at column `col` by the game's own warp redraw. */
function standAt(col: number): State {
  loadState(m, s0);
  const e = (0x00c - (hcol() - e6())) & 0xffff;
  r[0xe6] = e & 255; r[0xe7] = e >> 8;
  r[0x45] = r[0xc1] = 0xa0;
  taken = -1; overCamera = col;
  for (let f = 0; f < 60 && taken < 0; f++) v.press(BUTTON.down, 1);
  if (taken !== 0x9bb9) throw new Error(`the carrier warp took $${hex(taken, 4)}`);
  settle();
  return saveState(m);
}

interface Try { way: 'up' | 'down'; from: { y: number }; fired: boolean; via?: string; nudged?: string; record?: string; climbed?: number;
  after?: ReturnType<typeof where> }


function climb(sF: State, way: 'up' | 'down', y: number | null): Try | null {
  loadState(m, sF);
  const stood = r[0x45];
  if (y !== null) { r[0x45] = r[0xc1] = y; v.wait(40); }
  const rest = r[0x45];
  if (rest < 0x10 || rest >= 0xb4) return null;
  taken = -1; via = '';
  const key = way === 'up' ? BUTTON.up : BUTTON.down, sign = way === 'up' ? -1 : 1;
  let lastY = rest, still = 0, gone = 0;
  for (let f = 0; f < 250 && taken < 0; f++) {
    v.press(key, 1);
    if (taken >= 0) break;
    const d = r[0x45] - lastY;
    if (d * sign > 0) (gone += Math.abs(d)), (still = 0);
    else if (++still > 24) break;
    lastY = r[0x45];
  }
  if (process.env.DEBUG) console.log('  try', way, y, 'rest', rest, 'gone', gone, 'taken', taken.toString(16), via, 'y', r[0x45]);
  if (taken < 0) return { way, from: { y: rest }, fired: false, climbed: gone };
  const rec = taken, how = via;
  settle();
  // A drop: Down where the game itself stood him, and he fell (`$BCBD` finds no floor, `$BCE2`) past $B4.
  const drop = way === 'down' && how === 'fall' && rest === stood;
  return { way, from: { y: rest }, fired: how === 'climb ' + way || drop, via: how, record: '$' + hex(rec, 4), climbed: gone, after: where() };
}

const only = process.argv.slice(2).map((x) => parseInt(x, 16));
const inner = pipes.filter((p) => (p.toFlags & 0xe0) !== 0xc0 && (!only.length || only.includes(p.at)));
const stands = new Map<number, { s: State; at: ReturnType<typeof where> }>();
const results = [];
for (const p of inner) {
  if (!stands.has(p.from)) { const s = standAt(p.from); stands.set(p.from, { s, at: where() }); }
  const { s: sF, at } = stands.get(p.from)!;
  const tries: Try[] = [];
  for (const way of ['up', 'down'] as const) {
    const seen = new Set<number>();
    let got: Try | null = null, any: Try | null = null;
    for (const y of [null, 0x18, 0x30, 0x48, 0x60, 0x78, 0x90, 0xa8, 0xb0]) {
      const t = climb(sF, way, y);
      if (!t || seen.has(t.from.y)) continue;
      seen.add(t.from.y);
      if (!any || (t.record && !any.record)) any = t;
      if (t.fired) { got = t; break; }
    }
    tries.push(got ?? any ?? { way, from: { y: -1 }, fired: false });
  }
  if (!tries.some((t) => t.fired && t.record === '$' + hex(p.at, 4)))
    for (const [k, n] of [['left', 4], ['right', 4], ['left', 8], ['right', 8], ['left', 16], ['right', 16], ['left', 32], ['right', 32], ['left', 48], ['right', 48]] as const) {
      loadState(m, sF);
      v.press(BUTTON[k], n).wait(20);
      const sN = saveState(m), col = hcol();
      const hit = (['up', 'down'] as const).map((way) => climb(sN, way, null)).find((t) => t?.fired && t.record === '$' + hex(p.at, 4));
      if (hit) { tries.push({ ...hit, nudged: `${k} ${n} (col ${hex(col)})` }); break; }
    }
  const own = '$' + hex(p.at, 4);
  const row = {
    record: own, from: hex(p.from), fromFlags: p.fromFlags, to: hex(p.to), toFlags: p.toFlags,
    stoodAt: at,
    fired: tries.some((t) => t.fired && t.record === own),
    ways: [...new Set(tries.filter((t) => t.fired && t.record === own).map((t) => t.way))],
    tries,
  };
  results.push(row);
  console.log(own, row.from, '→', row.to, p.fromFlags ? `/${hex(p.fromFlags, 2)}` : '   ', 'stood', at.col, at.y, '|',
    tries.map((t) => `${t.way}: ${t.fired ? `${t.record} after col ${t.after!.col} y ${t.after!.y}` : t.record ? `(${t.via} ${t.record})` : 'no warp'}`).join(' | '));
}
mkdirSync('out/levels', { recursive: true });
// With records named, their rows replace those of the file already there.
const file = 'out/levels/pipes-checked.json';
if (only.length && existsSync(file)) {
  const old = JSON.parse(readFileSync(file, 'utf8')).records as { record: string }[];
  results.unshift(...old.filter((o) => !results.some((x) => x.record === o.record)) as typeof results);
  results.sort((x, y) => parseInt(x.record.slice(1), 16) - parseInt(y.record.slice(1), 16));
}
writeFileSync(file, JSON.stringify({
  how: 'src/experiments/pipe-bot.ts: sewer entered by the street manhole $03A (record $9BDD); per record Harry stood at its from column by a warp whose camera was set at $E009 (the game scrolls the screen in), then Up and Down held from his rests (heights $18-$B0 let settle 40 frames); fired = $DFF6 took this record after a climb the way pressed (via $C1C7/$C1F9), or a drop (Down from the height the game stood him at, via the fall $BD00); nudged = walked aside first; after = 120 frames, then camera still 20 frames, col = $E6 + (x + ($06 & 15)) / 16',
  entered,
  records: results,
}) + '\n');
console.log(`${results.length} records, ${results.filter((x) => x.fired).length} fired; ${file}`);
