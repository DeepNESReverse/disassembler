/**
 * The two heroes the run does not play, for the Objects chapter (STATUS §7): the run to frame 312 (the
 * select screen just left), `$34` set to 0 (Cody) or 2 (Haggar), the TAS's pads played on to `AT`; slot
 * 0's sprites drawn as objects-table.ts draws a slot (the drawer's `$EB18` names the slot, the banks
 * set after the frame) → out/levels/kinds/h00.png, h02.png, and their rows added to kinds.json (run
 * after objects-table.ts).
 *   node --experimental-strip-types --no-warnings src/hero-pictures.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { TRANSPARENT } from '../libs/nes/src/ppu.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from './run.ts';
import { saveState, loadState } from './machine.ts';
import { NAMES } from './kind-names.ts';

const AT = 560;
const run = new Run();
const m = run.m;
let drawing = -1;
const owner = new Int8Array(64).fill(-1);
const sent = new Int8Array(64);
const page = new Uint8Array(256);
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  if (p === 0xeb18) drawing = m.nes.cpu.x;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x200 && a < 0x300) owner[(a - 0x200) >> 2] = drawing;
  if (a === 0x4014) {
    page.set(m.ram.subarray(0x200, 0x300));
    sent.set(owner);
    owner.fill(-1);
  }
};
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const CHR = (m.cart as unknown as { chr: Uint8Array }).chr;
run.to(312);
const at = saveState(m);
const kinds = JSON.parse(readFileSync('out/levels/kinds.json', 'utf8'));
kinds.objects = kinds.objects.filter((o: { img: string }) => o.img !== 'kinds/h00.png' && o.img !== 'kinds/h02.png');
for (const n of [0, 2]) {
  loadState(m, at);
  run.frame = 312;
  m.ram[0x34] = n;
  run.to(AT);
  const banks = [4, 5, 6, 7].map((i) => mapper.chrAt(i * 0x400));
  const pal = m.ppu.palette;
  const list = [...Array(64).keys()].filter((i) => sent[i] === 0 && page[i * 4] < 0xef);
  const xs = list.map((i) => page[i * 4 + 3]);
  const ys = list.map((i) => page[i * 4] + 1);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) + 8 - x0, h = Math.max(...ys) + 8 - y0;
  const px = new Uint32Array(w * h).fill(TRANSPARENT);
  for (const i of [...list].reverse()) {
    const [y, tile, attr, x] = [page[i * 4] + 1, page[i * 4 + 1], page[i * 4 + 2], page[i * 4 + 3]];
    for (let r = 0; r < 8; r++) {
      const row = attr & 0x80 ? 7 - r : r;
      const a = 0x1000 + tile * 16 + row;
      const lo = CHR[banks[(a - 0x1000) >> 10] + (a & 0x3ff)], hi = CHR[banks[(a + 8 - 0x1000) >> 10] + ((a + 8) & 0x3ff)];
      for (let c = 0; c < 8; c++) {
        const bit = attr & 0x40 ? c : 7 - c;
        const v = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        if (v) px[(y - y0 + r) * w + x - x0 + c] = NES_RGB[pal[0x10 + (attr & 3) * 4 + v] & 0x3f];
      }
    }
  }
  const id = `h0${n}`;
  writeFileSync(`out/levels/kinds/${id}.png`, encodePng(px, w, h, 1));
  kinds.objects.push({
    kind: n,
    id: `hero ${n}`,
    name: NAMES[id],
    group: 'hero',
    item: false,
    worth: null,
    count: 0,
    sections: [],
    note: `not played in the run: $34 = ${n} put in on the select screen (frame 312), drawn on frame ${AT}`,
    img: `kinds/${id}.png`,
    w,
    h,
  });
  console.log(`${id} ${NAMES[id]}: ${list.length} sprites, ${w}×${h}`);
}
// The three heroes first, in the character's order (Cody 0, Guy 1, Haggar 2).
type Row = { group: string; kind: number };
kinds.objects.sort((a: Row, b: Row) => Number(b.group === 'hero') - Number(a.group === 'hero') || (a.group === 'hero' ? a.kind - b.kind : 0));
writeFileSync('out/levels/kinds.json', JSON.stringify(kinds, null, 1) + '\n');
