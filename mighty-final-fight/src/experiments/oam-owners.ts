/**
 * The sprite memory on a frame of the run with the slot the drawer wrote each sprite for (the drawer's
 * `$EB18`, X = the slot), set beside the PPU's own sprite memory, and the sprite CHR banks (STATUS §6).
 *   node --experimental-strip-types --no-warnings src/experiments/oam-owners.ts <frame>
 */
import { Run } from '../run.ts';

const f = Number(process.argv[2]);
const run = new Run();
const m = run.m;
let drawing = -1;
const owner = new Int8Array(64).fill(-1);
const sent = new Int8Array(64);
const page = new Uint8Array(256);
const writers = new Map<number, string>();
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
  if (p === 0xeb18) drawing = m.nes.cpu.x;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x200 && a < 0x300) {
    owner[(a - 0x200) >> 2] = drawing;
    writers.set((a - 0x200) >> 2, `$${pc.toString(16)}`);
  }
  if (a === 0x4014) {
    page.set(m.ram.subarray(0x200, 0x300));
    sent.set(owner);
    owner.fill(-1);
  }
};
run.to(f);
const oam = (m.nes as unknown as { oam: Uint8Array }).oam;
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
console.log(`sprite banks ${[4, 5, 6, 7].map((i) => (mapper.chrAt(i * 0x400) >> 10).toString(16)).join(' ')}`);
const h = (v: number) => v.toString(16).padStart(2, '0');
for (let i = 0; i < 64; i++) {
  if (oam[i * 4] >= 0xef && page[i * 4] >= 0xef) continue;
  const same = [0, 1, 2, 3].every((k) => oam[i * 4 + k] === page[i * 4 + k]);
  console.log(`#${i}: y ${oam[i * 4]} tile ${h(oam[i * 4 + 1])} attr ${h(oam[i * 4 + 2])} x ${oam[i * 4 + 3]} slot ${sent[i]} ${same ? '' : `(page: ${[0, 1, 2, 3].map((k) => h(page[i * 4 + k])).join(' ')})`} ${writers.get(i) ?? ''}`);
}
