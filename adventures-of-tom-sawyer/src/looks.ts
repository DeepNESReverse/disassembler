/**
 * The background CHR bank and palette each screen of each stage is drawn with, taken off the game:
 * on every frame of a run in play, the screen under the camera's middle gets the frame's 4 KB
 * background bank and background palette; each screen keeps the one it had most often (a boss's
 * flashing palette loses to its own); screens no run reached keep their stage's start look
 * (level.ts: the start set's CHR1 and the bank's `$A001` palette). Stages 1-3 change them in places
 * (STATUS §4): the octopus's room `$16000`, the river's end `$6000`, stage 3's boss room `$3000`.
 *   node --experimental-strip-types --no-warnings src/looks.ts → out/levels/looks.json
 * Runs: FCEUX's (`Run`) and the timed one (`DMA=q`, timing-try.ts), which plays into stage 4.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from './run.ts';
import { STAGES } from './level.ts';
import { timedRun } from './experiments/timing-try.ts';

type Look = { chr: number; palette: number[] };
const counts = new Map<string, Map<string, number>>();
const hx = (n: number) => n.toString(16).padStart(2, '0');

function sample(run: Run, from: number, to: number, step = 2) {
  const m = run.m;
  const mm = m as unknown as {
    nes: { mapper: { chrAt(a: number): number } };
    ppu: { palette: Uint8Array; ctrl: number };
    prgOffset(a: number): number;
  };
  // The bank and palette as line 120 is drawn: a HUD split may switch them mid-frame.
  const ppu = m.ppu as unknown as { scanline(l: number): void };
  const scanline = ppu.scanline.bind(ppu);
  let chr120 = -1;
  let pal120: number[] = [];
  ppu.scanline = (line) => {
    scanline(line);
    if (line === 120) {
      chr120 = mm.nes.mapper.chrAt(mm.ppu.ctrl & 0x10 ? 0x1000 : 0);
      pal120 = [...mm.ppu.palette.slice(0, 16)];
    }
  };
  for (let f = from; f <= to; f += step) {
    run.to(f);
    const r = m.ram;
    const stage = STAGES.find((s) => s.n === r[0xb2]);
    if (!stage || !(m.lineMask[120] & 0x08)) continue;
    // The cards' bank (a stage card, the title) at $8000: not the stage's screen.
    if (mm.prgOffset(0x8000) === 0x18000) continue;
    const pal = pal120;
    // A faded or blacked-out palette (a card, a fade) says nothing about the screen.
    if (pal.filter((v) => v === 0x0f).length >= 12) continue;
    const camX = r[0x85] * 256 + r[0x84];
    const camY = r[0x87] * 240 + r[0x86];
    const col = Math.min(stage.cols - 1, Math.floor((camX + 128) / 256));
    const row = Math.min(stage.rows - 1, Math.floor((camY + 120) / 240));
    const chr = chr120;
    const look = `${chr.toString(16)}:${pal.map(hx).join('')}`;
    // Stage 3's boss room (check.ts): bank $3000, the layout's screens 25 and 26 on view.
    const keys = stage.n === 3 && chr === 0x3000 ? ['3:25:0', '3:26:0'] : [`${stage.n}:${col}:${row}`];
    for (const key of keys) {
      let c = counts.get(key);
      if (!c) counts.set(key, (c = new Map()));
      c.set(look, (c.get(look) ?? 0) + 1);
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  sample(new Run(), 200, 4200);
  sample(timedRun('q', 0, 0), 200, 24500);
  const out: Record<string, Record<string, Look>> = {};
  for (const s of STAGES) {
    const per: Record<string, Look> = {};
    for (let row = 0; row < s.rows; row++)
      for (let col = 0; col < s.cols + (s.n === 3 ? 2 : 0); col++) {
        const c = counts.get(`${s.n}:${col}:${row}`);
        if (!c) continue;
        const [best] = [...c].sort((a, b) => b[1] - a[1])[0];
        const [chr, pal] = best.split(':');
        per[`${col},${row}`] = { chr: parseInt(chr, 16), palette: pal.match(/../g)!.map((x) => parseInt(x, 16)) };
      }
    out[s.n] = per;
    console.log(`stage ${s.n}: ${Object.keys(per).length} of ${s.cols * s.rows + (s.n === 3 ? 2 : 0)} screens seen`);
  }
  mkdirSync('out/levels', { recursive: true });
  writeFileSync('out/levels/looks.json', JSON.stringify(out, null, 1));
}
