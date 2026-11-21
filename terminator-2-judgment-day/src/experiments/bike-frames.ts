// §49: the T-800's bike frames on level 2 ($01C-$020) for the boss's bike art: each frame's sprites as the drawer
// lays them (OAM x/y relative to the slot, tile, attribute: palette and flips) and the CHR place of each tile (the
// bank R2 has on the line — the slot's own, $0548), forced in slot 0 at `at`; then over the TAS's level 2 (9 010-
// 12 400) which palettes the other slots' sprites use, and whether any other frame of the T-800's (slot 0, any
// $04A7/8 outside $01C-$020 anywhere in the TAS) draws one of those CHR tiles. → runs/bike-frames.json.
//   node --experimental-strip-types --no-warnings src/experiments/bike-frames.ts [at]
import { writeFileSync } from 'node:fs';
import { Run } from '../run.ts';

const at = Number(process.argv[2] ?? 10500);
const SITES = new Set([0x81b9, 0x81f7, 0x8259, 0x82a7, 0x831f, 0x835d, 0x83bf, 0x840e, 0x8470, 0x84da, 0x855d, 0x85ac].map((s) => s + 9));
const FRAMES = [0x1c, 0x1d, 0x1e, 0x1f, 0x20];
const chrOf = (m: Run['m'], bank: number, tile: number, ctrl: number) => {
  // (8x8 sprites from table $1000: tiles 00-3F are R2's 1 KB)
  void ctrl;
  return (bank * 0x400 + (tile & 0x3f) * 16) % m.cart.chr.length;
};
// 1) each frame forced in slot 0
const out: Record<string, { bank: number; sprites: { dx: number; dy: number; tile: number; attr: number; chr: number }[] }> = {};
{
  const run = new Run(), m = run.m, r = m.ram;
  let slot = -1, want = -1, laid: number[] = [];
  m.hooks.exec = (pc) => {
    if (m.peek(0x80c6) !== 0xa0 || m.peek(0x80c8) !== 0xb1) return;
    if (pc === 0x80c6) { slot = m.cpu.x; if (slot === 0) { laid = []; if (want >= 0) { const p = 0x8807 + 4 * want; r[0x89] = p & 255; r[0x8a] = p >> 8; } } }
    if (SITES.has(pc) && slot === 0) laid.push(m.cpu.x);
  };
  run.to(at);
  for (const f of FRAMES) {
    want = f; run.to(run.frame + 1);
    const sx = (r[0x427] | (r[0x428] << 8)) - (r[0xc4] | (r[0xc5] << 8)), sy = (r[0x447] | (r[0x448] << 8)) - (r[0xc6] | (r[0xc7] << 8));
    const bank = r[0x548];
    out[f.toString(16)] = {
      bank, sprites: laid.map((o) => ({ dx: r[0x203 + o] - sx, dy: r[0x200 + o] + 1 - sy, tile: r[0x201 + o], attr: r[0x202 + o], chr: chrOf(m, bank, r[0x201 + o], 0) })).filter((s) => s.dy > -200),
    };
    console.log(`frame ${f.toString(16)}: bank ${bank.toString(16)}, ${out[f.toString(16)].sprites.length} sprites, palettes ${[...new Set(out[f.toString(16)].sprites.map((s) => s.attr & 3))]}, tiles ${[...new Set(out[f.toString(16)].sprites.map((s) => s.tile.toString(16)))].join(' ')}`);
  }
}
// 2) over the TAS: the other slots' palettes on level 2, and the T-800's other frames' CHR tiles anywhere
const bikeChr = new Set(Object.values(out).flatMap((f) => f.sprites.map((s) => s.chr)));
const pals = new Map<string, number>(), clash = new Map<string, number>();
{
  const run = new Run(), m = run.m, r = m.ram;
  let slot = -1;
  m.hooks.exec = (pc) => {
    if (m.peek(0x80c6) !== 0xa0 || m.peek(0x80c8) !== 0xb1) return;
    if (pc === 0x80c6) slot = m.cpu.x;
    if (!SITES.has(pc)) return;
    const o = m.cpu.x, tile = m.cpu.a;
    if (slot === 0) {
      const fr = r[0x4a7] | (r[0x4a8] << 8);
      if (!FRAMES.includes(fr) && tile < 0x40) { const c = chrOf(m, r[0x548], tile, 0); if (bikeChr.has(c)) clash.set(`frame ${fr.toString(16)} tile ${tile.toString(16)} bank ${r[0x548].toString(16)}`, (clash.get(`frame ${fr.toString(16)} tile ${tile.toString(16)} bank ${r[0x548].toString(16)}`) ?? 0) + 1); }
    } else if (r[0x6f8] === 1) {
      void o;
      const k = `kind ${r[0x547 + slot].toString(16)}`;
      pals.set(k, (pals.get(k) ?? 0) + 1);
    }
  };
  // (palettes: read at the attribute store — 9 bytes before the tile's; simpler: after each frame, OAM by slot is not
  // kept, so the kinds seen are listed and their palettes read from OAM at the end of each frame below)
  const palByKind = new Map<string, Set<number>>();
  for (let f = 1; f <= 41000; f++) {
    run.to(f);
    if (r[0x6f8] !== 1 || f % 4) continue;
    for (let i = 0; i < 64; i++) if (r[0x200 + i * 4] < 0xef) { const p = r[0x202 + i * 4] & 3; const k = `pal ${p}`; palByKind.set(k, (palByKind.get(k) ?? new Set()).add(r[0x201 + i * 4])); }
  }
  for (const [k, s] of palByKind) console.log(`level 2 OAM ${k}: tiles ${[...s].sort((a, b) => a - b).map((t) => t.toString(16)).join(' ')}`);
}
console.log(`other slots' kinds on level 2: ${[...pals].map(([k, n]) => `${k} x${n}`).join(', ')}`);
console.log(`the T-800's other frames drawing a bike tile: ${clash.size ? [...clash].slice(0, 20).map(([k, n]) => `${k} x${n}`).join('; ') : 'none'}`);
writeFileSync('runs/bike-frames.json', JSON.stringify(out, null, 1));
