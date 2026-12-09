/**
 * After the TAS's last frame (Willy beaten): every new (instruction → where it went) of the fixed bank's
 * jumps and branches, by frame — to see where the ending turns to the title instead of the staff roll ($BBBE).
 *   node --experimental-strip-types --no-warnings src/experiments/ending-branches.ts [frames, 3000]
 */
import { runAt } from '../state-cache.ts';

const run = runAt(31869);
const m = run.m;
const seen = new Set<string>();
let frame = 31869;
let last = -1;
const cpu = (m.nes as unknown as { cpu: { pc: number } }).cpu;
m.hooks.step = (pc, op) => {
  if (pc < 0xc000) return;
  const isJump = op === 0x20 || op === 0x4c || op === 0x6c || (op & 0x1f) === 0x10;
  if (!isJump) return;
  last = pc;
};
m.hooks.exec = (pc) => {
  if (last >= 0) {
    const k = `${last.toString(16)}>${pc.toString(16)}`;
    if (!seen.has(k)) {
      seen.add(k);
      console.log(frame, k);
    }
    last = -1;
  }
};
const n = Number(process.argv[2] ?? 3000);
for (let i = 0; i < n; i++, frame++) run.to(frame + 1);
void cpu;
