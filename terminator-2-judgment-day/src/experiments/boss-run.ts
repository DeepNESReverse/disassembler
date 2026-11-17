/**
 * Level 1 played through with cheats.json's cheats named (STATUS §38: every enemy the bar's boss —
 * does the screen unlock wave by wave?). The run's pads to `from` (the title, Start, or a start code's
 * scenes), then a simple player: the nearest enemy in reach — turn to it and fire (B every 6 frames);
 * none — walk right. Every 120 frames the area `$D1`, the level index `$06F8`, the wave `$F8`, its
 * bikers still to come `$0744`, the camera's stop `$03D0/1`, the T-800's x and the enemies' kinds.
 *   node --experimental-strip-types --no-warnings src/experiments/boss-run.ts [frames] [cheat,…] [from]
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Cheats, type CheatFile } from '../../../alien-3/src/play/cheats.ts';
import { Run } from '../run.ts';

const frames = Number(process.argv[2] ?? 9000);
const ids = (process.argv[3] ?? 'boss-all,gun,ammo,level-1,boss,immortal').split(',');
const from = Number(process.argv[4] ?? 1250);
const file = JSON.parse(readFileSync('cheats.json', 'utf8')) as CheatFile;
const run = new Run();
const m = run.m;
new Cheats(m as never).set(file.cheats.filter((c) => ids.includes(c.id)));
const ENEMY = [0x0a, 0x0b, 0x0d, 0x24];
const R = 128, L = 64, B = 2, START = 8;
const word = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
let facing = R;
for (let f = 1; f <= frames; f++) {
  if (f >= from) {
    const me = word(0x427);
    let near = 0, best = 1e9;
    for (let x = 2; x < 0x20; x += 2) {
      if (!ENEMY.includes(m.ram[0x547 + x])) continue;
      const d = word(0x427 + x) - me;
      if (Math.abs(d) < Math.abs(best)) best = d, near = x;
    }
    let pad = 0;
    // BEHIND=24: one behind him only turned to when that close (else he walks on, right).
    const reach = best < 0 && process.env.BEHIND ? Number(process.env.BEHIND) : Number(process.env.REACH ?? 120);
    // JUMP=30: one that close ahead is jumped over (a shot point-blank flies past him).
    if (near && process.env.JUMP && best > 0 && best < Number(process.env.JUMP)) pad = R | (f % 20 < 12 ? 1 : 0), facing = R;
    else if (near && Math.abs(best) < reach) {
      const want = best < 0 ? L : R;
      if (want !== facing) pad = want, facing = want; // one frame's press turns him
      else pad = f % 6 < 2 ? B : 0;
    } else pad = R, facing = R;
    // A start code's scenes (the hospital's portrait) wait for Start.
    if (process.env.PRESS_TO && f < Number(process.env.PRESS_TO) && f % 30 < 2) pad = START;
    run.pads[f] = pad;
  }
  run.to(f);
  // SHOTS=1900,1960: the NES picture of those frames -> runs/boss-run-<frame>.png.
  if (process.env.SHOTS?.split(',').map(Number).includes(f)) {
    const px = m.ppu.pixels, b = Buffer.alloc(256 * 240 * 3);
    for (let i = 0; i < 256 * 240; i++) b[i * 3] = (px[i] >> 16) & 255, b[i * 3 + 1] = (px[i] >> 8) & 255, b[i * 3 + 2] = px[i] & 255;
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '256x240', '-i', '-', `runs/boss-run-${f}.png`], { input: b });
  }
  if (f % 120 === 0 || m.ram[0xd1] !== (globalThis as { last?: number }).last) {
    (globalThis as { last?: number }).last = m.ram[0xd1];
    const en = [];
    for (let x = 2; x < 0x20; x += 2) if (ENEMY.includes(m.ram[0x547 + x]) || m.ram[0x547 + x] === 8) en.push(`${m.ram[0x547 + x].toString(16)}@${word(0x427 + x)}h${m.ram[0x4e7 + x]}s${m.ram[0x5a8 + x].toString(16)}`);
    console.log(`${f}: area ${m.ram[0xd1]} idx ${m.ram[0x6f8]} wave ${m.ram[0xf8]} left ${m.ram[0x744]} stop ${word(0x3d0)} x ${word(0x427)} mode ${m.ram[0xe8].toString(16)} hero ${m.ram[0x5a8].toString(16)} | ${en.join(' ')}`);
  }
}
