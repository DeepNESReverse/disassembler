/**
 * Ripley's walk: B12:$9D86 adds the animation frame's dx (the frame record at ($54), bytes 4-5) to her
 * X each time it runs, and $9D4F takes it away walking left. Level 1, Right then Left held: which
 * frame records give her dx (CPU address, the PRG bank there, the PRG file offset, dx), her speed
 * (px per frame) and the animation ($04C0) — the bytes a "walk faster" code has to change.
 * Run: node --experimental-strip-types --no-warnings src/experiments/walk-dx.ts
 */
import { BUTTON } from '../machine.ts';
import { cardState } from '../teleport.ts';

const { m } = cardState(0);
m.frames(280);
const seen = new Map<string, number>();
const nes = m.nes as unknown as { read(a: number): number };
m.hooks.exec = (pc) => {
  if ((pc !== 0x9d86 && pc !== 0x9d4f) || m.bankAt(pc) !== 12) return;
  // only Ripley: X (the slot) is 0 at this point
  const cpu = (m.nes as unknown as { cpu: { x: number } }).cpu;
  if (cpu.x !== 0) return;
  const at = (m.ram[0x54] | (m.ram[0x55] << 8)) + 4;
  const k = `${pc === 0x9d86 ? 'right' : 'left '} anim ${m.ram[0x4c0]} record $${(at - 4).toString(16)} dx byte $${at.toString(16)} bank ${m.bankAt(at)} = ${nes.read(at)}, ${nes.read(at + 1)}`;
  seen.set(k, (seen.get(k) ?? 0) + 1);
};
for (const [pad, n] of [[BUTTON.right, 240], [BUTTON.left, 240]] as const) {
  const x0 = m.ram[0x420] | (m.ram[0x440] << 8);
  for (let f = 0; f < n; f++) m.frame(pad);
  const x1 = m.ram[0x420] | (m.ram[0x440] << 8);
  console.log(pad === BUTTON.right ? 'right' : 'left', `x ${x0} → ${x1}: ${((x1 - x0) / n).toFixed(2)} px a frame`);
}
for (const [k, n] of seen) console.log(' ', k, '×', n);
