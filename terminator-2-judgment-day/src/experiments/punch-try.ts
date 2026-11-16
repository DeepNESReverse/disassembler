/**
 * Faster punches (STATUS §35): the run's pads to `from`, then B tapped every other frame for
 * `frames`, the punch's animation step (`JSR $9EB7` at `$9D9C`) sent to a routine held at $07CB that
 * steps it 1, 2 or 3 times a frame (the extra steps only before the punch's $82); per speed the punches thrown (the
 * arm out), the blows the bikers took (health down) and their falls (state 8) and the T-800's mode at the end.
 *   node --experimental-strip-types --no-warnings src/experiments/punch-try.ts <from> <frames>
 */
import { Cheats } from '../../../alien-3/src/play/cheats.ts';
import { encode, gameGenie } from '../game-genie.ts';
import { SETS } from './gg-try.ts';
import { Run } from '../run.ts';

const from = Number(process.argv[2] ?? 1570);
const frames = Number(process.argv[3] ?? 120);
const AT = 0x07cb;
for (const times of [1, 2, 3]) {
  const run = new Run();
  const m = run.m;
  // FACE=left: that way for 2 frames first.
  for (let f = from; f < from + frames; f++) run.pads[f] = f < from + 2 ? (process.env.FACE === 'left' ? 64 : 128) : f % 2 === 0 ? 2 : 0;
  run.to(from - 1);
  // SETS=a,b: gg-try's sets on too (Genie codes alone).
  const also = (process.env.SETS ?? '').split(',').filter(Boolean).flatMap((n) => SETS[n]);
  if (also.length) gameGenie(m, also);
  if (times > 1) {
    // JSR $9EB7 / BIT $E4 / BMI out … (the extra steps only until the punch's $82 has set $E4's bit 7,
    // the window where the game takes the next press) / JMP $9EB7 / out: RTS.
    const extra = [...Array(times - 2)].flatMap((_, i) => [0x20, 0xb7, 0x9e, 0x24, 0xe4, 0x30, 3 + (times - 3 - i) * 7]);
    const routine = [0x20, 0xb7, 0x9e, 0x24, 0xe4, 0x30, 3 + (times - 2) * 7, ...extra, 0x4c, 0xb7, 0x9e, 0x60];
    new Cheats(m as never).set([{
      id: 'p', name: 'p',
      genie: [encode({ address: 0x9d9d, value: AT & 0xff, compare: 0xb7 }), encode({ address: 0x9d9e, value: AT >> 8, compare: 0x9e })],
      ram: routine.map((value, i) => ({ address: `$${(AT + i).toString(16)}`, value })),
    }] as never);
  }
  // A punch thrown: the arm out (the pose $18 or $1B, once a punch). A blow taken: a biker's health
  // down; its fall: state 8.
  let punches = 0, blows = 0, arm = false;
  const falls: number[] = [];
  const was = new Map<number, string>();
  for (let f = from; f < from + frames; f++) {
    run.to(f);
    const out = m.ram[0xe3] === 0x18 || m.ram[0xe3] === 0x1b;
    if (out && !arm) punches++;
    arm = out;
    for (let y = 2; y < 0x20; y += 2) {
      const k = m.ram[0x547 + y];
      if (k !== 0x0b && k !== 0x0d) { was.delete(y); continue; }
      const s = `${m.ram[0x4e7 + y]}/${m.ram[0x5a8 + y] & 0x7f}`;
      const p = was.get(y);
      if (p && p !== s && s.endsWith('/8') && !p.endsWith('/8')) falls.push(f);
      if (p && p !== s && Number(s.split('/')[0]) < Number(p.split('/')[0])) blows++;
      was.set(y, s);
    }
  }
  console.log(`×${times}: ${punches} punches, ${blows} blows on health, falls at ${falls.join(' ') || 'none'} (${frames} frames); mode ${m.ram[0xe8].toString(16)}, health ${m.ram[0x71b]}`);
}
