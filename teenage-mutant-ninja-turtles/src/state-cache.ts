/**
 * The run at a frame from a state kept on disk (runs/states/<frame>.json.gz, gitignored), so that an
 * experiment late in the movie does not replay it from power-on: `await runAt(f)` is `new Run();
 * run.to(f)`, the first time saved. The state is every plain field of the machine, the NES, its CPU,
 * the MMC1, the PPU and FCEUX's DMC (machine.ts), typed arrays as base64.
 *   node --experimental-strip-types --no-warnings src/state-cache.ts --all   — keep one every STEP frames
 *   node --experimental-strip-types --no-warnings src/state-cache.ts <frame>   — save it, then check:
 *   from the loaded state, 300 frames of RAM against the FCEUX capture (as sync.ts --at240 does not:
 *   at line 241, `$22` left out).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { Run } from './run.ts';

type Rec = Record<string, unknown>;
const KINDS: Record<string, new (n: number) => ArrayBufferView> = { Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float64Array, Float32Array, Uint8ClampedArray };

function partsOf(run: Run): Rec[] {
  const m = run.m as unknown as Rec;
  const nes = m.nes as Rec;
  return [m, nes, nes.cpu as Rec, nes.mapper as Rec, m.ppu as Rec, m.dmc as Rec];
}

function enc(v: unknown): unknown {
  // JSON has no Infinity (the NES's vblankAt / nmiAt between frames).
  if (typeof v === 'number' && !Number.isFinite(v)) return { n: String(v) };
  if (ArrayBuffer.isView(v)) return { t: v.constructor.name, b: Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString('base64') };
  if (Array.isArray(v)) return { a: v.map(enc) };
  return v;
}

function dec(v: unknown): unknown {
  if (v && typeof v === 'object' && 'n' in v) return Number((v as { n: string }).n);
  if (v && typeof v === 'object' && 't' in v) {
    const { t, b } = v as { t: string; b: string };
    const raw = Buffer.from(b, 'base64');
    const C = KINDS[t];
    const out = new C(raw.length / (C as unknown as { BYTES_PER_ELEMENT: number }).BYTES_PER_ELEMENT) as unknown as Uint8Array;
    new Uint8Array(out.buffer).set(raw);
    return out;
  }
  if (v && typeof v === 'object' && 'a' in v) return (v as { a: unknown[] }).a.map(dec);
  return v;
}

export function saveRun(run: Run): Buffer {
  const parts = partsOf(run).map((o) => {
    const rec: Rec = {};
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'function' || v === undefined) continue;
      if (typeof v === 'object' && v !== null && !ArrayBuffer.isView(v) && !Array.isArray(v)) continue;
      if (k === 'writes' || k === 'beforeVblank' || k === 'pads' || k === 'pads2') continue;
      rec[k] = enc(v);
    }
    return rec;
  });
  return gzipSync(JSON.stringify({ frame: run.frame, parts }));
}

export function loadRun(run: Run, data: Buffer) {
  const { frame, parts } = JSON.parse(gunzipSync(data).toString()) as { frame: number; parts: Rec[] };
  for (const [i, o] of partsOf(run).entries()) {
    for (const [k, raw] of Object.entries(parts[i])) {
      const v = dec(raw);
      const cur = o[k];
      if (ArrayBuffer.isView(cur) && ArrayBuffer.isView(v)) (cur as Uint8Array).set(v as Uint8Array);
      else o[k] = v;
    }
  }
  run.frame = frame;
}

/** The run after movie frame f, from runs/states/<f>.json.gz if kept (else played and kept). */
export function runAt(f: number): Run {
  const run = new Run();
  const path = new URL(`../runs/states/${f}.json.gz`, import.meta.url);
  if (existsSync(path)) loadRun(run, readFileSync(path));
  else {
    run.to(f);
    mkdirSync(new URL('../runs/states/', import.meta.url), { recursive: true });
    writeFileSync(path, saveRun(run));
  }
  return run;
}

/** The run after movie frame f, from the nearest kept state before it (`STEP` apart, made by
 *  `state-cache.ts --all`), else from power-on. */
export const STEP = 2500;
export function runNear(f: number): Run {
  for (let k = Math.floor(f / STEP) * STEP; k > 0; k -= STEP) {
    const path = new URL(`../runs/states/${k}.json.gz`, import.meta.url);
    if (!existsSync(path)) continue;
    const run = new Run();
    loadRun(run, readFileSync(path));
    run.to(f);
    return run;
  }
  const run = new Run();
  run.to(f);
  return run;
}

if (import.meta.url === `file://${process.argv[1]}` && process.argv[2] === '--all') {
  const run = new Run();
  mkdirSync(new URL('../runs/states/', import.meta.url), { recursive: true });
  for (let k = STEP; k < run.pads.length; k += STEP) {
    run.to(k);
    writeFileSync(new URL(`../runs/states/${k}.json.gz`, import.meta.url), saveRun(run));
  }
  console.log('states kept every', STEP);
} else if (import.meta.url === `file://${process.argv[1]}`) {
  const f = Number(process.argv[2]);
  runAt(f);
  const run = runAt(f);
  const { readCapture } = await import('./capture.ts');
  const want = new Map<number, Uint8Array>();
  for (const c of readCapture()) {
    if (c.frame > f + 300) break;
    if (c.frame > f) want.set(c.frame, c.ram.slice());
  }
  // FCEUX's frame ends as line 240 starts (sync.ts --at240): the RAM is taken there.
  let bad = 0;
  const ram240 = new Uint8Array(0x800);
  const ppu = run.m.ppu as unknown as { scanline(l: number): void };
  const scanline = ppu.scanline.bind(ppu);
  ppu.scanline = (l) => {
    if (l === 240) ram240.set(run.m.ram);
    scanline(l);
  };
  for (let g = f + 1; g <= f + 300; g++) {
    run.to(g);
    const w = want.get(g)!;
    for (let a = 0x10; a < 0x800; a++) if ((a < 0x100 || a >= 0x200) && a !== 0x22 && ram240[a] !== w[a]) {
      bad++;
      if (bad < 6) console.log(`frame ${g}: $${a.toString(16)} ${ram240[a].toString(16)} / ${w[a].toString(16)}`);
    }
  }
  console.log(`from the state at ${f}: ${bad} cells apart over 300 frames`);
}
