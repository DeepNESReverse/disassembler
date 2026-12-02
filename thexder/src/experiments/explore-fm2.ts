/** A first movie to look at the game with: Start on frame 200, then right + B (fire) from 560. */
import { writeFm2 } from '../fm2.ts';
const pads: number[] = [];
for (let f = 0; f < 1400; f++) pads.push(f >= 200 && f < 204 ? 8 : f >= 560 ? 128 | 2 : 0);
writeFm2(process.argv[2] ?? 'fceux/route.fm2', pads, 'explore: Start, then right+B');
