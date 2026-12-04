/**
 * The frames src/art.py cuts the game's art from: FCEUX's run on this NES (STATUS §3) at frame 700,
 * stage 1's deck, its sprite layer alone (Tom standing) → <dir>/sprites.png. The title is
 * src/shots.ts': `src/shots.ts runs/art "wait 360, shot title"`.
 *   node --experimental-strip-types --no-warnings src/art-frames.ts runs/art
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';

const dir = resolve(process.argv[2] ?? 'runs/art');
mkdirSync(dir, { recursive: true });
const run = new Run();
run.to(700);
writeFileSync(resolve(dir, 'sprites.png'), encodePng(run.m.ppu.sprites, WIDTH, HEIGHT, 1));
