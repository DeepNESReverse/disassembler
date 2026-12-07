/**
 * The scene graph (STATUS §5b): every per-column object record (`$B3D6,X×2`, X = `$0502` = 2 × scene,
 * loaded by `$D1EE` into `$0600,c` / `$0700,c`) whose kind's handler starts another scene, entered on the
 * headless NES, and where the scene it leads to puts the hero.
 *
 * The kinds tried (handler `$E279 + 2 × kind`, trigger mask `$E2EF,kind`):
 * - `$0C` (`$E49B`, mask `$1D`): byte 1 bit 7 clear and byte 3 = 0 → `$E4C6` `STA $0500` = byte 2 at once;
 *   no pad — walking into the column is enough.
 * - `$0F` door (`$E516`, mask `$01`): Up with the feet row (`$05E1` >> 3) within one of byte 1 & `$1F`
 *   (`$E5C9`) → `$0589` = byte 2 (→ `$0500` after the timer `$0513`).
 * - `$25` hole (`$E845`, mask `$01`): byte 2 = 0 → this scene + 1 (`$E849-$E84F`); the pad held
 *   (`$038D|$038E`) exactly Down (`$04` in the game's own order, `$E858`) → `$0589` = byte 2,
 *   `$0513` = byte 3 (the timer).
 * - `$1C` (`$E721`, `$0500` = this scene + 1) and `$27` (`$E88D`: Up, `$0514`, `JMP $D319`) — tried too.
 * Kinds `$16`/`$1D` (in-map doors, `$E4DC`/`$E629`: the camera moves) are not scene changes.
 *
 * Per record: from a saved state taken 30 frames after the scene is up (intoLevel: a cave by writing
 * its number to `$0500`, a level through its briefing), the hero walks (Right or Left, B every other
 * frame) to 3 columns before the record's column (`$0508`), then into it, and holds the kind's pad 90
 * frames, then 90 more with B every 16 frames (the jump changes the feet row); from the left first,
 * then from the right. When the walk cannot reach the column in 1 500 frames the hero is put there by a
 * poke (the camera `$03E2:$03E1`, `$03FC`, the hero's x `$05E0`) — marked "poke". After a hit the run
 * goes on until `$0501` is the new scene and prints where the hero lands (`$0508`, the camera).
 *   node --experimental-strip-types --no-warnings src/experiments/caves-graph.ts [scenes 1-14, e.g. 7,8] [--kinds 0c,0f,1c,25,27]
 */
import { saveState, loadState } from '../../libs/kit/src/machine.ts';
import { intoLevel } from '../visit.ts';
import { bank0 } from '../level.ts';
import { opt, positional } from '../../libs/kit/src/experiments/args.ts';

const scenes = (positional()[0] ?? '1,2,3,4,5,6,7,8,9,10,11,12,13,14').split(',').map(Number);
const kinds = (opt('kinds') ?? '0c,0f,1c,25,27').split(',').map((k) => parseInt(k, 16));
const PAD: Record<number, number> = { 0x0c: 0, 0x0f: 0x10, 0x1c: 0, 0x25: 0x20, 0x27: 0x10 }; // NES order: Up $10, Down $20
const NAME: Record<number, string> = { 0x0c: '$0C exit', 0x0f: '$0F door', 0x1c: '$1C', 0x25: '$25 hole', 0x27: '$27' };
const hx = (v: number, n = 2) => v.toString(16).padStart(n, '0');
const scene = (v: number) => (v & 0x80 ? `text $${hx(v)}` : String(v));

const rows: string[] = ['| scene | col | record | kind | pad | how | → | frame | lands at |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- |'];
for (const s of scenes) {
  const width = bank0(0xa4b9 + s) || 64;
  const ptr = bank0(0xb3d6 + 2 * s) | (bank0(0xb3d7 + 2 * s) << 8);
  const recs: { col: number; r: number[] }[] = [];
  for (let c = 0; c < width; c++) {
    const r = [0, 1, 2, 3].map((i) => bank0(ptr + 4 * c + i));
    if (r[0] && kinds.includes(r[0] & 0x7f)) recs.push({ col: c, r });
  }
  if (!recs.length) { console.log(`scene ${s}: no record of kinds ${kinds.map((k) => hx(k)).join(',')}`); continue; }
  const run = intoLevel(s, { walk: false });
  const m = run.m;
  const ram = m.ram;
  let f = s > 6 ? 30 : 470; // a cave is up from about frame 40 (visit.ts `direct`), a level on 480
  while (ram[0x501] !== s && f < 3000) run.to(++f);
  run.to((f += 30));
  const start = saveState(m);
  const f0 = f;
  console.log(`scene ${s}: up, state on frame ${f0}: col ${ram[0x508]}, camera ${ram[0x3e2] * 256 + ram[0x3e1]}; ${recs.length} record(s)`);
  let pad = 0;
  const prev = m.nes.beforeVblank!;
  m.nes.beforeVblank = () => { prev(); m.nes.buttons = pad; };
  const base589 = ram[0x589]; // what the scene starts with (the title's $81 stays there)
  const fired = () => ram[0x500] !== 0 || ram[0x589] !== base589;
  const maxCam = Math.max(0, (width - 32) * 8);
  const poke = (col: number) => {
    const cam = Math.min(maxCam, Math.max(0, col * 8 + 4 - 0x80));
    ram[0x3e2] = cam >> 8; ram[0x3e1] = cam & 0xff; ram[0x3fc] = cam & 0xff;
    ram[0x5e0] = col * 8 + 4 - cam; ram[0xb5] = ram[0x5e0];
  };
  /** Walk until `$0508` = col (B every other frame); false after `limit` frames. */
  const walkTo = (col: number, limit: number, stopOnFire: boolean) => {
    for (let k = 0; k < limit; k++) {
      if (ram[0x508] === col) return true;
      if (fired()) return stopOnFire; // on the way to the start column another record fired: not this one
      pad = (ram[0x508] < col ? 0x80 : 0x40) | (f % 2 ? 0x02 : 0);
      run.to(++f);
    }
    return ram[0x508] === col;
  };
  for (const { col, r } of recs) {
    const k = r[0] & 0x7f;
    let result = '';
    let how = '';
    for (const side of [-3, 3]) {
      if (result) break;
      for (const poked of [false, true]) {
        if (result) break;
        loadState(m, start);
        run.frame = f = f0;
        const from = Math.min(width - 1, Math.max(0, col + side));
        if (poked) { poke(from); run.to(++f); }
        else if (!walkTo(from, 1500, false)) { if (process.env.DEBUG) console.log(`  walk to ${from} failed: f ${f} col ${ram[0x508]} $0589 ${hx(ram[0x589])} $0500 ${hx(ram[0x500])}`); continue; }
        if (!walkTo(col, 300, true)) { if (!poked) continue; poke(col); run.to(++f); }
        for (let t = 0; t < 180 && !fired(); t++) {
          pad = PAD[k] === 0 ? (side < 0 ? 0x80 : 0x40) : t >= 90 && t % 16 < 2 ? 0x02 : PAD[k];
          if (PAD[k] === 0 && ram[0x508] !== col) pad = ram[0x508] < col ? 0x80 : 0x40;
          run.to(++f);
        }
        if (process.env.DEBUG) console.log(`  try col ${col} side ${side} poke ${poked}: f ${f} col ${ram[0x508]} feet ${hx(ram[0x5e1])} $0589 ${hx(ram[0x589])} $0500 ${hx(ram[0x500])}`);
        if (fired()) {
          how = `${poked ? 'poke' : 'walk'} from ${side < 0 ? 'left' : 'right'}, feet $${hx(ram[0x5e1])} col ${ram[0x508]}`;
          const at = f;
          const next = ram[0x500] || ram[0x589];
          let land = '';
          pad = 0;
          for (let t = 0; t < 900; t++) {
            run.to(++f);
            if (ram[0x501] === next && ram[0x501] !== s || (next === s && t > 30 && ram[0x500] === 0)) {
              run.to((f += 40));
              land = `scene ${scene(ram[0x501])}: col ${ram[0x508]}, x $${hx(ram[0x5e0])} feet $${hx(ram[0x5e1])}, camera ${ram[0x3e2] * 256 + ram[0x3e1]} (+${f - at})`;
              break;
            }
          }
          result = `${scene(next)} | ${at} | ${land || `$0500=${hx(ram[0x500])} $0589=${hx(ram[0x589])} $0501=${hx(ram[0x501])}`}`;
        }
      }
    }
    rows.push(`| ${s} | ${col} | \`${r.map((v) => hx(v)).join(' ')}\` | ${NAME[k]} | ${PAD[k] === 0x10 ? 'Up' : PAD[k] === 0x20 ? 'Down' : 'walk'} | ${how || 'not entered'} | ${result || '— | | '} |`);
    console.log(rows[rows.length - 1]);
  }
}
console.log('\n' + rows.join('\n'));
