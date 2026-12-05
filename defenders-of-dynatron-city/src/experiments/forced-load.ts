/**
 * Every area loaded by the game itself and checked against level.ts. The TAS's street exit at movie
 * frame 4162 (area 30 → 60: `$8FAE`, PRG bank 12, writes `$80`; the load follows at 4194 —
 * `$8CBE LDY $80 … JSR $D351`, and `$BE70` for the CHR banks) is played from a saved state with
 * `$80` replaced by the area under test the moment the exit writes it. After the fade-in the PPU's
 * field is compared with the decoded map at the camera (field-check.ts's compareField: tiles, the
 * palette of each tile, the CHR halves on line 100, the 16 background colours). That the game draws
 * area Y through the tables proves the loader's tables, the metatiles, the attribute maps (also the
 * sewers', in the fixed bank), the CHR halves and the palette (from CHR ROM) for the areas the run
 * never visits. Result (2026-12-05): 42 of 70 whole; the rest are run-time animation (the sewers'
 * colour 14 and row 23, the mall's R1 and palette 3, tile swaps), columns the forced entry has not
 * drawn yet, and the non-field areas 0 (title), 7 / 68 (menu frame), 19 (attribute pointer $0000).
 *   forced-load.ts [area …] [--at 4150] [--after 120]
 */
import { Run } from '../../libs/kit/src/run.ts';
import { saveState, loadState } from '../../libs/kit/src/machine.ts';
import { AREAS } from '../level.ts';
import { compareField, toWithChr } from './field-check.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: number) => (args.includes(k) ? Number(args[args.indexOf(k) + 1]) : d);
const at = opt('--at', 4150);
const after = opt('--after', 120);
const ids = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--')).map(Number);
const list = ids.length ? ids : Array.from({ length: AREAS }, (_, i) => i);

const run = new Run();
run.to(at);
const m = run.m;
const state = saveState(m);
let total = 0, okAll = 0;
for (const id of list) {
  loadState(m, state);
  run.frame = at;
  let hit = 0;
  const was = m.ram[0x80];
  m.hooks.exec = () => {
    // The street's exit writes the next area at $8FAE (PRG bank 12, frame 4162): replaced at once.
    if (!hit && m.ram[0x80] !== was) {
      m.ram[0x80] = id;
      hit++;
    }
  };
  const chr = toWithChr(run, at + after);
  m.hooks.exec = undefined;
  const c = compareField(m, id, chr);
  total++;
  if (c.tiles === c.n && c.pals === c.n && c.chrOk && c.palOk) okAll++;
  console.log(`${hit ? '' : '(not loaded) '}${c.line}`);
}
console.log(`${okAll} of ${total} areas: every tile, palette, CHR half and colour as decoded`);
