/**
 * The stages the run plays, off runs/ram-trace.bin (src/experiments/ram-trace.ts): spans of the
 * stage `$0120` while in play (slots 0 and 1 kind $80, as bot.ts `inPlay`), each with its frames,
 * the camera's range `$C9/$CA` and the music asked for (`$0141`).
 *   node --experimental-strip-types --no-warnings src/experiments/stages.ts
 */
import { readFileSync } from 'node:fs';

const big = readFileSync('runs/ram-trace.bin');
const small = readFileSync('runs/ram-trace-frames.bin');
const scrollAt = new Map<number, number>();
for (let o = 0; o + 10 <= small.length; o += 10) scrollAt.set(small.readUInt32LE(o), small.readUInt16LE(o + 4));

type Span = { stage: number; from: number; to: number; min: number; max: number; startScroll: number; music: Set<number>; records: number };
const spans: Span[] = [];
let cur: Span | null = null;
let last = -1;
for (let o = 0; o + 2052 <= big.length; o += 2052) {
  const f = big.readUInt32LE(o);
  const r = big.subarray(o + 4, o + 2052);
  const inPlay = r[0x37b] === 0x80 && r[0x37c] === 0x80;
  const st = r[0x120];
  if (!inPlay) {
    cur = null;
    last = f;
    continue;
  }
  if (!cur || cur.stage !== st) {
    cur = { stage: st, from: f, to: f, min: Infinity, max: -Infinity, startScroll: scrollAt.get(f) ?? -1, music: new Set(), records: 0 };
    spans.push(cur);
  }
  cur.to = f;
  cur.records++;
  if (r[0x141] & 0x80) cur.music.add(r[0x141] & 0x7f);
  for (let g = Math.max(last + 1, f - 29); g <= f; g++) {
    const s = scrollAt.get(g);
    if (s === undefined) continue;
    cur.min = Math.min(cur.min, s);
    cur.max = Math.max(cur.max, s);
  }
  last = f;
}
const h = (n: number) => n.toString(16);
for (const s of spans) {
  if (s.records < 3) continue;
  console.log(
    `stage ${String(s.stage).padStart(2)}  frames ${String(s.from).padStart(6)}-${String(s.to).padStart(6)}  camera ${h(s.min)}..${h(s.max)} (${Math.ceil((s.max + 256) / 128)} columns)  start ${h(s.startScroll)}  music ${[...s.music].map(h).join(' ')}`,
  );
}
