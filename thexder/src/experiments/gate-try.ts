/** At level 1's gate (column $75, row $1C; the pads to it in runs/route-stuck.json): A tapped and A held. */
import { readFileSync } from 'node:fs';
import { Run } from '../run.ts';
import { BUTTON as K, saveState, loadState } from '../machine.ts';
const run = new Run(); run.to(559); const m = run.m; m.nes.beforeVblank = undefined; m.atFrameStart = undefined;
for (const p of JSON.parse(readFileSync('runs/route-stuck.json', 'utf8'))) m.frame(p);
const s0 = saveState(m);
const tiles = () => { const o = m.ppu.snapshot().oam; const t = new Set<number>(); for (let i = 0; i < 64; i++) if (o[i * 4] < 0xef) t.add(o[i * 4 + 1]); return [...t].sort((a, b) => a - b).map((v) => v.toString(16)).join(' '); };
loadState(m, s0);
for (let i = 0; i < 16; i++) { m.frame(i % 8 < 2 ? K.A : 0); console.log(i, 'AD', m.ram[0xad].toString(16), 'B2', m.ram[0xb2].toString(16), 'BA..', [...m.ram.subarray(0xba, 0xcc)].map((v) => v.toString(16)).join(' '), '|', tiles()); }
for (const [n, fn] of [['A2/8', (i: number) => (i % 8 < 2 ? K.A : 0)], ['RA2/8', (i: number) => K.right | (i % 8 < 2 ? K.A : 0)], ['A held', () => K.A], ['A2/16', (i: number) => (i % 16 < 2 ? K.A : 0)]] as [string, (i: number) => number][]) {
  loadState(m, s0); let t = 0; for (let i = 0; i < 1200; i++) { m.frame(fn(i)); if (!t && !tiles().includes('30') && !tiles().includes('34')) t = i; }
  console.log(n, 'gate gone at', t, 'pos', m.ram[0x3d].toString(16), m.ram[0x3c].toString(16), 'e', m.ram[0xd8], '|', tiles());
}
