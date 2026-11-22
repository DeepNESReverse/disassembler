/**
 * The RAM cells that change between two frames of the FCEUX capture (`$00-$0F` and the stack left
 * out), with both values.
 *   node --experimental-strip-types --no-warnings src/experiments/frame-diff.ts <frame a> <frame b>
 */
import { readCapture } from '../capture.ts';

const [a, b] = process.argv.slice(2).map(Number);
let ra: Uint8Array | null = null;
for (const c of readCapture()) {
  if (c.frame === a) ra = c.ram.slice();
  if (c.frame === b && ra) {
    const out: string[] = [];
    for (let i = 0x10; i < 0x800; i++) {
      if (i >= 0x100 && i < 0x200) continue;
      if (ra[i] !== c.ram[i]) out.push(`$${i.toString(16).padStart(4, '0')} ${ra[i].toString(16)}->${c.ram[i].toString(16)}`);
    }
    console.log(out.join('  '));
    break;
  }
}
