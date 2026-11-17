/**
 * The object slots on a frame: 14 of them (X 0-13, `$037B,X` the kind, $FF empty — the loop at
 * `$81AB`). Prints, for each array of 14 from `$037B` on (base + 14·k), the values of the slots in
 * use, so the arrays that hold the screen x/y can be matched with the sprites in the picture
 * (also listed, from the OAM page the NMI sends).
 *   HOLD=312:28 POLL_WIN=7 VBLANK_STRADDLE=1 node --experimental-strip-types --no-warnings src/experiments/object-slots.ts <frame>
 */
import { Run } from '../run.ts';

const at = Number(process.argv[2] ?? 1200);
const run = new Run();
let oamPage = 7;
run.m.hooks.write = (a, v) => {
  if (a === 0x4014) oamPage = v;
};
run.to(at);
const r = run.m.ram;
const used = [...Array(14).keys()].filter((x) => r[0x37b + x] !== 0xff);
const hex = (v: number) => v.toString(16).padStart(2, '0');
console.log(`frame ${at}, slots in use: ${used.join(' ')}`);
for (let base = 0x37b; base + 14 <= 0x700; base += 14) {
  const vals = used.map((x) => hex(r[base + x]));
  if (vals.every((v) => v === '00')) continue;
  console.log(`$${base.toString(16).padStart(4, '0')}: ${vals.join(' ')}`);
}
const sprites: string[] = [];
for (let i = 0; i < 64; i++) {
  const o = (oamPage << 8) + i * 4;
  if (r[o] >= 0xef) continue;
  sprites.push(`${r[o + 3]},${r[o]}`);
}
console.log(`sprites (x,y): ${sprites.join(' ')}`);
