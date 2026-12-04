// The camera per area over FCEUX's capture: `$11:$10`, the field's x (the NMI's split `$C057-$C070`
// writes `$10` to $2005 and `$11 & 1` into PPUCTRL), its least and greatest over the area's frames
// with the background on (`$32`, the PPUMASK the NMI writes, bit 3: the camera keeps the last
// area's value through the black set-up), and the right edge that puts in view (+ 256), in pixels
// and in 16-px columns.
//   node --experimental-strip-types --no-warnings src/experiments/capture-camera.ts
import { readCapture } from '../capture.ts';

const byArea = new Map<number, { min: number; max: number; from: number; to: number }>();
for (const c of readCapture()) {
  const a = c.ram[0xa6];
  if (a === 255 || !(c.ram[0x32] & 0x08)) continue;
  const x = (c.ram[0x11] << 8) | c.ram[0x10];
  const r = byArea.get(a) ?? { min: Infinity, max: -Infinity, from: c.frame, to: c.frame };
  r.min = Math.min(r.min, x);
  r.max = Math.max(r.max, x);
  r.to = c.frame;
  byArea.set(a, r);
}
for (const [a, r] of byArea)
  console.log(
    `area ${String(a).padStart(2)} frames ${r.from}-${r.to}: camera ${r.min}-${r.max}, right edge ${r.max + 256} px = column ${(r.max + 256) / 16}`
  );
