/**
 * Other enemies in an area's spawn list (the user's ask, 2026-11-17): every entry of area `$D1`
 * whose kind's handler (byte 1 of the kind, -> `$0547,X`) is one of `from` gets the kind address
 * `to` instead (bytes 5-6 of the 7-byte entry, STATUS §15), as Game Genie codes on the list's bank
 * (bank 6 at $8000). The run's pads to `pads` (the title, Start), then right held (HOLD), B tapped
 * every 12 frames, immortal; per 60 frames the slots' kinds, and a picture every `every` frames ->
 * runs/swap-<name>-<frame>.png.
 *   SWAP=6:0b,0d,0a:8037 node --experimental-strip-types --no-warnings src/experiments/swap-try.ts <name> [frames] [every] [pads]
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { Cheats, type CheatFile } from '../../../alien-3/src/play/cheats.ts';
import { gameGenie, type Code } from '../game-genie.ts';
import { objectsOf } from '../objects.ts';
import { Run } from '../run.ts';
import { SETS } from './gg-try.ts';

const name = process.argv[2] ?? 'try';
const frames = Number(process.argv[3] ?? 3000);
const every = Number(process.argv[4] ?? 200);
const padsTo = Number(process.argv[5] ?? 1250);
const codes: Code[] = [];
for (const s of (process.env.SWAP ?? '').split(';').filter(Boolean)) {
  const [area, from, to] = s.split(':');
  const kinds = from.split(',').map((h) => parseInt(h, 16));
  const k = parseInt(to, 16);
  for (const p of objectsOf(Number(area))) {
    if (!kinds.includes(p.kindBytes[1])) continue;
    const cpu = 0x8000 + (p.at - 0xc000);
    codes.push({ address: cpu + 5, value: k & 255, compare: p.kind & 255 }, { address: cpu + 6, value: k >> 8, compare: p.kind >> 8 });
  }
}
console.log(`${codes.length / 2} entries swapped`);
const run = new Run();
const m = run.m;
for (let f = padsTo; f < frames; f++) run.pads[f] = process.env.PRESS && f < Number(process.env.PRESS_TO ?? 1e9) && f % 30 < 2 ? Number(process.env.PRESS) : Number(process.env.HOLD ?? 128) | (f % Number(process.env.TAP ?? 12) < 2 ? 2 : 0);
gameGenie(m, [...codes, ...(process.env.START ? [{ address: 0x8014, value: Number(process.env.START), compare: 0x00 }] : []), ...SETS.immortal, ...(process.env.GG ? process.env.GG.split(',').map((s) => { const [a, v, c] = s.split(':').map((h) => parseInt(h, 16)); return { address: a, value: v, compare: c }; }) : []), ...(process.env.EXTRA ? process.env.EXTRA.split(',').flatMap((s) => SETS[s]) : [])]);
mkdirSync('runs', { recursive: true });
// RAM=07AD:88B1…,07F4:BD… — cells held as the players hold them (written before every frame).
const held = (process.env.RAM ?? '').split(',').filter(Boolean).flatMap((s) => {
  const [a, bytes] = s.split(':');
  return (bytes.match(/../g) ?? []).map((b, i) => [parseInt(a, 16) + i, parseInt(b, 16)] as const);
});
// CHEATS=boss-all,immortal — cheats.json's own, through the player's Cheats (as the Play button keeps them).
if (process.env.CHEATS) {
  const file = JSON.parse(readFileSync('cheats.json', 'utf8')) as CheatFile;
  const ids = process.env.CHEATS.split(',');
  new Cheats(m as never).set(file.cheats.filter((c) => ids.includes(c.id)));
}
for (let f = 1; f < frames; f++) {
  for (const [a, v] of held) m.ram[a] = v;
  run.to(f);
  if (f % Number(process.env.LOG ?? 60) === 0) {
    const slots: string[] = [];
    for (let x = 2; x < 0x20; x += 2) if (m.ram[0x547 + x]) slots.push(`${m.ram[0x547 + x].toString(16)}@${m.ram[0x427 + x] | (m.ram[0x428 + x] << 8)}:${m.ram[0x5a8 + x].toString(16)}`);
    console.log(`${f}: area ${m.ram[0xd1]} idx ${m.ram[0x6f8]} x ${m.ram[0x427] | (m.ram[0x428] << 8)} health ${m.ram[0x71b]} | ${slots.join(' ')}`);
  }
  if (f >= padsTo && f % every === 0) {
    const px = m.ppu.pixels, b = Buffer.alloc(256 * 240 * 3);
    for (let i = 0; i < 256 * 240; i++) { b[i * 3] = (px[i] >> 16) & 255; b[i * 3 + 1] = (px[i] >> 8) & 255; b[i * 3 + 2] = px[i] & 255; }
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '256x240', '-i', '-', `runs/swap-${name}-${f}.png`], { input: b });
  }
}
