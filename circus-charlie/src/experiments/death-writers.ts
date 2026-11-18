/**
 * Who starts a death (STATUS §8): from each stage's first play frame, a pad script and a set of codes
 * (known-try.ts), every write of a non-zero value to `$000F` (Charlie's state: 0 well) and of `$0000`
 * = 6 (a life lost), with the instruction that wrote it — the ways to die the codes leave open.
 *   node --experimental-strip-types --no-warnings src/experiments/death-writers.ts <set> <script> [frames]
 */
import { Core, parseRom } from '../../libs/nes-explorer/src/core/core.ts';
import { decode, gameGenie } from '../game-genie.ts';
import { romFile } from '../rom.ts';
import { KNOWN, SCRIPTS, stageStarts } from './known-try.ts';

const sets = (process.argv[2] ?? 'none').split(',');
const codes = sets.flatMap((s) => (s === 'none' ? [] : KNOWN[s] ?? [])).map(decode);
const pad = SCRIPTS[process.argv[3] ?? 'jump'];
const frames = Number(process.argv[4] ?? 2000);
const h = (v: number) => `$${v.toString(16).toUpperCase().padStart(4, '0')}`;
for (const s of stageStarts()) {
  const core = new Core(parseRom(romFile()));
  core.load(s.state);
  gameGenie(core, codes);
  const seen = new Map<string, number>();
  const c = core as unknown as { onWrite?: (a: number, v: number, pc: number) => void };
  c.onWrite = (a, v, pc) => {
    if ((a === 0x0f && v) || (a === 0x00 && v === 6)) {
      const k = `${a === 0 ? '$00=6' : `$0F=${v}`} at ${h(pc)}`;
      seen.set(k, (seen.get(k) ?? 0) + 1);
    }
  };
  for (let t = 0; t < frames; t++) {
    core.buttons = pad(t);
    core.runFrame();
  }
  console.log(`stage ${s.stage}: ${[...seen].map(([k, n]) => `${k} ×${n}`).join(', ') || 'none'}`);
}
