/**
 * RAM cells that count something during a stretch of the FCEUX capture: few changes, small values —
 * each printed with the frames it changes on and its values (Mighty Final Fight's; Terminator 2's
 * bombs held and laid: the status bar's HOLDING / DEPOSIT).
 *
 *   node --experimental-strip-types --no-warnings libs/kit/src/experiments/counters.ts <from> <to> [max changes, 30] [--maxv 20] [--skip 100-1ff,200-2ff] [--capture file]
 *
 *   from, to   movie frames of the capture
 *   max        a cell changing more often is left out (30); one changing once is left out too
 *   --maxv     a cell that ever holds more than this is left out (20; MAXV= as before)
 *   --skip     hex ranges not looked at (the stack and the sprite page: 100-1ff,200-2ff); cells
 *              below $10 are always left out
 * From mighty-final-fight (the copy most games have, unchanged).
 */
import { readCapture } from '../capture.ts';
import { cellsOf } from '../game.ts';
import { capturePath, need, opt, positional } from './args.ts';

const [fromS, toS, mostS] = positional();
need(fromS && toS, 'counters.ts <from> <to> [max changes, 30] [--maxv 20] [--skip 100-1ff,200-2ff]');
const from = Number(fromS);
const to = Number(toS);
const most = Number(mostS ?? 30);
const maxv = Number(opt('maxv') ?? process.env.MAXV ?? 20);
const skip = cellsOf((opt('skip') ?? '100-1ff,200-2ff').split(',').filter(Boolean));
const changes = new Map<number, [number, number][]>();
let prev: Uint8Array | null = null;
for (const c of readCapture(capturePath())) {
  if (c.frame < from) continue;
  if (c.frame > to) break;
  if (prev)
    for (let a = 0x10; a < 0x800; a++) {
      if (skip.has(a)) continue;
      if (c.ram[a] !== prev[a]) {
        const l = changes.get(a) ?? [];
        l.push([c.frame, c.ram[a]]);
        changes.set(a, l);
      }
    }
  prev = c.ram.slice();
}
for (const [a, l] of [...changes].sort((p, q) => p[0] - q[0])) {
  if (l.length > most || l.length < 2) continue;
  if (l.some(([, v]) => v > maxv)) continue;
  console.log(`$${a.toString(16).padStart(4, '0')} ×${l.length}: ${l.map(([f, v]) => `${f}:${v}`).join(' ')}`);
}
