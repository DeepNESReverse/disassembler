/**
 * The objects alive on given movie frames: 30 slots, arrays at stride 30 as the spawner `$80CA` fills
 * them — `$037B,X` the kind ($FF empty), `$0579,X` the type, `$053D,X` the script, `$04E3,X` flags,
 * `$03B7/$03D5,X` the world x, `$044D/$046B,X` the y; the screen x is the world x minus the scroll
 * `$C9/$CA`.
 *   HOLD=312:28 POLL_WIN=7 VBLANK_STRADDLE=1 node --experimental-strip-types --no-warnings src/experiments/objects-now.ts <frame> …
 */
import { Run } from '../run.ts';

export interface Obj {
  slot: number;
  kind: number;
  type: number;
  script: number;
  flags: number;
  x: number;
  y: number;
}

export function objectsOf(ram: Uint8Array): Obj[] {
  const scroll = ram[0xc9] | (ram[0xca] << 8);
  const out: Obj[] = [];
  for (let s = 0; s < 30; s++) {
    if (ram[0x37b + s] === 0xff) continue;
    const wx = ram[0x3b7 + s] | (ram[0x3d5 + s] << 8);
    out.push({ slot: s, kind: ram[0x37b + s], type: ram[0x579 + s], script: ram[0x53d + s], flags: ram[0x4e3 + s], x: wx - scroll, y: ram[0x44d + s] | (ram[0x46b + s] << 8) });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const frames = process.argv.slice(2).map(Number).sort((a, b) => a - b);
  const run = new Run();
  const h = (v: number) => v.toString(16).padStart(2, '0');
  for (const f of frames) {
    run.to(f);
    const r = run.m.ram;
    console.log(`frame ${f} scroll ${(r[0xc9] | (r[0xca] << 8)).toString(16)} crosshair ${r[0x32b]},${r[0x32c]} punisher x ${r[0x32f]}`);
    for (const o of objectsOf(r)) console.log(`  slot ${o.slot}: kind ${h(o.kind)} type ${h(o.type)} script ${h(o.script)} flags ${h(o.flags)} at ${o.x},${o.y}`);
  }
}
