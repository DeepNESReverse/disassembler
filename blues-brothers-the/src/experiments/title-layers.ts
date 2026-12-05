/** The title screen's layers on frame 320 after Start at 200-202: runs/title-sprites.png, runs/title-bg.png. */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { BUTTON, Machine } from '../../libs/kit/src/machine.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
import { game } from '../../libs/kit/src/game.ts';
const m = new Machine(romFile(), game().machine);
for (let f = 0; f < 320; f++) m.frame(f >= 200 && f < 203 ? BUTTON.start : 0);
const s = m.ppu.snapshot() as unknown as Record<string, Uint32Array>;
console.log(Object.keys(s).join(' '));
writeFileSync('runs/title-sprites.png', encodePng(Array.from(s.sprites, (c) => (c > 0xffffff ? 0x202020 : c)), WIDTH, HEIGHT, 1));
const oam = (m.nes as unknown as { oam: Uint8Array }).oam;
const rows: string[] = [];
for (let i = 0; i < 64; i++) if (oam[i * 4] < 0xef) rows.push(`${i}:${oam[i * 4 + 3]},${oam[i * 4]}`);
console.log(rows.join(' '));
