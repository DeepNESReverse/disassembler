// The string each area's tile-set record starts with, as `$C7E1-$C7E9` copies it to `$B6` (up to a
// zero), read from FCEUX's RAM once the area is set up: bytes, and as ASCII where printable.
//   node --experimental-strip-types --no-warnings src/experiments/area-names.ts
import { readCapture } from '../capture.ts';

const shown = new Set<number>();
let pending = -1, wait = 0;
for (const c of readCapture()) {
  const a = c.ram[0xa6];
  if (a !== 255 && !shown.has(a) && pending !== a) {
    pending = a;
    wait = 60;
  }
  if (pending === a && --wait === 0) {
    shown.add(a);
    const bytes: number[] = [];
    for (let i = 0xb6; i < 0xc6 && c.ram[i]; i++) bytes.push(c.ram[i]);
    const text = bytes.map((b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.')).join('');
    console.log(
      `area ${String(a).padStart(2)} (frame ${c.frame}): ${bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ')}  "${text}"`
    );
  }
}
