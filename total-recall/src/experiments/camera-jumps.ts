// Where the camera jumps inside an area (FCEUX's capture): `$11:$10` moving more than 32 px in one
// frame with the background on and the area the same — a door, a lift, a stair the game takes the
// player through by moving the camera, not scrolling. With each jump the hero before and after
// (screen x `$0270`×2 + (`$02E0`&1), feet `$0250`×2 + 39) and the camera's range between jumps:
// the pieces an area's 128 columns are cut into.
//   node --experimental-strip-types --no-warnings src/experiments/camera-jumps.ts [areas]
import { readCapture } from '../capture.ts';

const only = process.argv[2]?.split(',').map(Number);
type Piece = { area: number; from: number; to: number; min: number; max: number };
const pieces: Piece[] = [];
let prev: { area: number; x: number; hx: number; hy: number; frame: number } | null = null;
for (const c of readCapture()) {
  const r = c.ram;
  const area = r[0xa6];
  if (area === 255 || !(r[0x32] & 0x08)) continue;
  if (only && !only.includes(area)) continue;
  const x = (r[0x11] << 8) | r[0x10];
  const hx = r[0x270] * 2 + (r[0x2e0] & 1), hy = r[0x250] * 2 + 39;
  const last = pieces[pieces.length - 1];
  const jump = prev && prev.area === area && Math.abs(x - prev.x) > 32;
  if (!last || last.area !== area || jump) {
    if (jump)
      console.log(
        `area ${area} frame ${c.frame}: camera ${prev!.x} → ${x}; hero map x ${prev!.x + prev!.hx} y ${prev!.hy} → ${x + hx} y ${hy}`
      );
    pieces.push({ area, from: c.frame, to: c.frame, min: x, max: x });
  } else {
    last.to = c.frame;
    last.min = Math.min(last.min, x);
    last.max = Math.max(last.max, x);
  }
  prev = { area, x, hx, hy, frame: c.frame };
}
console.log('\npieces (camera range → columns in view):');
for (const p of pieces)
  console.log(
    `area ${String(p.area).padStart(2)} frames ${p.from}-${p.to}: camera ${p.min}-${p.max}, columns ${Math.floor(p.min / 16)}-${Math.ceil((p.max + 256) / 16) - 1}`
  );
