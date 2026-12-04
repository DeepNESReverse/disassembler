// Each area's record (`$C720,X` → `$CA21`, its address kept in `$7B/$7C` by `$C886`), as the bus
// shows it with the area's bank in place: the 25-byte header (`$8C-$A4`), `$B3`, then the ascending
// section list `$C89A-$C8B0` takes `$B1/$B2` from, up to its end byte (bit 7 set), the lists
// `$C8BE-$C8F3` skip, and where the block stream begins (`$C8F4`'s X:Y).
//   node --experimental-strip-types --no-warnings src/experiments/area-record.ts
import { readCapture } from '../capture.ts';
import { Run } from '../run.ts';
import { stopAtAreaStart } from '../columns.ts';

const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const firsts = new Map<number, number>();
for (const c of readCapture()) if (!firsts.has(c.ram[0xa6])) firsts.set(c.ram[0xa6], c.frame);
for (const [area, from] of firsts) {
  if (area === 255) continue;
  const run = new Run();
  if (stopAtAreaStart(run, from, area) < 0) continue;
  const m = run.m;
  const peek = (a: number) => m.peek(a);
  const base = m.ram[0x7b] | (m.ram[0x7c] << 8);
  // The stream's start: what `$CA96` got in X:Y is the pointer `$44/$45` minus what it read since.
  let i = 25;
  const b3 = peek(base + i);
  const sections: number[] = [];
  for (i = 26; !(peek(base + i) & 0x80) && i < 80; i++) sections.push(peek(base + i));
  const end = peek(base + i);
  const rest: string[] = [];
  for (let j = i + 1; j < i + 40; j++) rest.push(h(peek(base + j)));
  console.log(
    `area ${String(area).padStart(2)} record $${h(base, 4)} (bank ${m.nes.mapper.bankAt(0x8000)}): $B3 ${h(b3)}, sections ${sections.join(' ')} end ${h(end)}; then ${rest.join(' ')}`
  );
}
