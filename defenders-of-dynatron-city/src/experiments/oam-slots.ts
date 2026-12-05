/**
 * Probe: the sprites of one frame and the slot the drawer (bank 3 `$BCC6-$BE95`) laid each for
 * (`$03A0 + $6F − 1`), with the slot's kind, anchor and animation — to check src/objects-table.ts.
 *   node --experimental-strip-types --no-warnings src/experiments/oam-slots.ts <frame>
 */
import { Run } from '../../libs/kit/src/run.ts';
const f = Number(process.argv[2]);
const run = new Run();
run.to(f - 2);
const m = run.m;
const h = (n: number, w = 2) => n.toString(16).padStart(w, '0');
let building = new Map<number, string>(), shown = new Map<number, string>();
m.hooks.write = (a) => {
  if (a === 0x4014) return void ((shown = building), (building = new Map()));
  if (a < 0x200 || a >= 0x300 || (a & 3) !== 0) return;
  const off = m.prgOffset(m.cpu.pc);
  const r = m.ram;
  const slot = r[0x3a0 + r[0x6f] - 1];
  building.set(a & 0xff, off >= 0x7cc6 && off <= 0x7e95 ? `slot ${h(slot)} kind ${h(r[0x600 + slot])} x ${r[0x620 + slot] | (r[0x640 + slot] << 8)} cam ${r[0x13] | (r[0x14] << 8)} anim ${h(r[0x6c0 + slot])} frm ${h(r[0x6e0 + slot])}` : `pc ${h(m.cpu.pc, 4)}`);
};
run.to(f);
const oam = (m.nes as unknown as { oam: Uint8Array }).oam;
for (let i = 0; i < 256; i += 4) if (oam[i] < 0xef) console.log(h(i), 'y', oam[i] + 1, 'x', oam[i + 3], 't', h(oam[i + 1]), 'a', h(oam[i + 2]), shown.get(i) ?? '?');
