// §45: enemies knocked down by walking into them, not killed. Level 1's bikers have the game's own fall-and-get-up,
// given when the T-800 lands on one from a jump (`LDA #$05 / JSR $B8FA`: the body over it, $04E8 bit 7, while
// $E8 = 2 — then health off and the state): on foot (kind $0B, handler $98E8, bank 0) state $0C at $9960 (its
// handler $99E4 waits for the animation, $BAD5 in bank 9, then walks again; no blow lands meanwhile), in a vest
// (kind $0D, handler $B0A8, bank 1) state $11 at $B0CD. Here, there, every frame one is touched ($04E8 bit 7) in a
// state that takes blows (the kind's own table: $99D5 / $B16A) it gets that state the way the kind's setter does
// ($9BEC / $B3D1: $05A8 the state, $05A7 0, $0567/$0568 the animation from its tables), its health kept.
// From `from` with PAD held (default right) for `frames`: each one's state, health and picture as they change;
// screens at SHOTS → runs/knock-down-<frame>.png. OFF=1: the game as it is.
//   PAD=128 SHOTS=1604,1620 node --experimental-strip-types --no-warnings src/experiments/knock-down.ts [from] [frames]
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { Run } from '../run.ts';

/** Per kind: the site (its `LDA #$05` before `JSR $B8FA`), the state down, the animation tables, the blows table. */
export const KNOCK: Record<number, { at: number; down: number; lo: number; hi: number; takes: number; swing?: number }> = {
  0x0b: { at: 0x9960, down: 0x0c, lo: 0x99bb, hi: 0x99c8, takes: 0x99d5, swing: 5 },
  0x0d: { at: 0xb0cd, down: 0x11, lo: 0xb17c, hi: 0xb18e, takes: 0xb16a },
};
const from = Number(process.argv[2] ?? 1600), frames = Number(process.argv[3] ?? 300);
const pad = Number(process.env.PAD ?? 0x80), on = process.env.OFF !== '1';
const shots = new Set((process.env.SHOTS ?? '').split(',').filter(Boolean).map(Number));
const run = new Run(), m = run.m, r = m.ram;
for (let f = from; f <= from + frames + 1; f++) run.pads[f] = pad;
const knocks: string[] = [];
m.hooks.exec = (pc) => {
  if (!on || run.frame < from) return;
  const x = m.cpu.x, k = KNOCK[r[0x547 + x]];
  if (!k || pc !== k.at || m.peek(pc) !== 0xa9 || m.peek(pc + 1) !== 0x05 || m.peek(pc + 2) !== 0x20) return;
  const s = r[0x5a8 + x] & 0x7f;
  // (touched, not down already, in a state that takes blows — a thug's swing too — and not just come: state 0)
  if (!(r[0x4e8 + x] & 0x80) || s === k.down || s === 0 || (m.peek(k.takes + s) !== 0 && s !== k.swing)) return;
  r[0x5a8 + x] = k.down; r[0x5a7 + x] = 0;
  const hi = m.peek(k.hi + k.down);
  if (hi) { r[0x568 + x] = hi; r[0x567 + x] = m.peek(k.lo + k.down); }
  knocks.push(`${run.frame} kind ${r[0x547 + x].toString(16)} from state ${s.toString(16)}`);
};
run.to(from - 1);
const last = new Map<number, string>();
for (let f = from; f <= from + frames; f++) {
  run.to(f);
  for (let x = 2; x < 0x20; x += 2) {
    const kind = r[0x547 + x];
    if (!KNOCK[kind] && !last.has(x)) continue;
    const k = KNOCK[kind] ? `kind ${kind.toString(16)} state ${(r[0x5a8 + x] & 0x7f).toString(16)} health ${r[0x4e7 + x]} picture ${(r[0x4a7 + x] | (r[0x4a8 + x] << 8)).toString(16)}` : 'gone';
    if (last.get(x) !== k) { console.log(`${f} slot ${x.toString(16)}: ${k}`); last.set(x, k); }
    if (k === 'gone') last.delete(x);
  }
  if (shots.has(f)) writeFileSync(`runs/knock-down-${f}.png`, encodePng((m.ppu as unknown as { snapshot(): { pixels: Uint32Array } }).snapshot().pixels, 256, 240, 1));
}
console.log(`knocked: ${knocks.length}${knocks.length ? ` — ${knocks.slice(0, 12).join('; ')}` : ''}`);
