/**
 * How the run shows each screen of each map: the background palette and CHR banks on the frames
 * the camera has the screen in view (line 120's, in play) -> out/levels/looks.json.
 *   node --experimental-strip-types --no-warnings src/looks.ts
 *
 * A map's palette is not one: the 16 bytes in its data block are only where it starts. Map $0B
 * fades out and loads another palette from the PRG partway (frame 9985, `$0B4A8`), and some maps
 * cycle colours every few frames (`$A10C`). So a screen gets the palette and banks the run showed it
 * with most (`looks.json`: per map, per screen index `sy * width + sx`, the palette and banks with
 * their frame counts); render.ts draws each screen with its own. Frames drawn with other CHR banks
 * than the map's own are left out (the end-of-level card, the last boss).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from './run.ts';
import { MAPS, mapData } from './level.ts';

const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number };
let slots: number[] = [];
let pal: number[] = [];
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (l) => {
  scanline(l);
  if (l === 120) {
    const base = ppu.ctrl & 0x10 ? 0x1000 : 0;
    slots = [0, 1, 2, 3].map((i) => m.nes.mapper.chrAt!(base + i * 0x400));
    pal = [...m.ppu.palette.slice(0, 16)];
  }
};

type Count = Map<string, number>;
const seen: Map<number, Count>[] = Array.from({ length: MAPS }, () => new Map());
const add = (c: Count, k: string) => c.set(k, (c.get(k) ?? 0) + 1);
let cam = { x: 0, y: 0, map: -1 };
for (let f = 100; f < run.pads.length; f++) {
  run.to(f);
  // The camera the frame was drawn with: the RAM before the frame (STATUS §5, check.ts).
  const shownCam = cam;
  const r = m.ram;
  cam = { x: (r[0x6d1] << 8) | r[0x6d0], y: (r[0x6cf] << 8) | r[0x6ce], map: r[0x6cd] };
  if ((m.lineMask[120] & 0x08) === 0 || shownCam.map < 0 || shownCam.map >= MAPS) continue;
  if (pal.every((v) => v === 0x0f)) continue; // faded to black
  const d = mapData(shownCam.map);
  // Only frames drawn with the map's own CHR: the level's end card (banks 0, $1D-$1F) and the
  // last boss's crane (map 9, $58-$5B) show other pictures while the map cell stays.
  if (slots.some((s, i) => s >> 10 !== d.chrBank + i)) continue;
  const key = `${pal.map((v) => v.toString(16).padStart(2, '0')).join('')}/${slots.map((s) => (s >> 10).toString(16)).join(',')}`;
  for (let sy = Math.floor(shownCam.y / 240); sy <= Math.floor((shownCam.y + 239) / 240) && sy < d.height; sy++) {
    for (let sx = Math.floor(shownCam.x / 256); sx <= Math.floor((shownCam.x + 255) / 256) && sx < d.width; sx++) {
      const i = sy * d.width + sx;
      if (!seen[shownCam.map].has(i)) seen[shownCam.map].set(i, new Map());
      add(seen[shownCam.map].get(i)!, key);
    }
  }
}

const out: Record<string, Record<string, { palette: number[]; banks: number[]; frames: number; others: number }>> = {};
for (let map = 0; map < MAPS; map++) {
  const screens = seen[map];
  if (!screens.size) continue;
  const looks = new Set<string>();
  out[map.toString(16).padStart(2, '0')] = {};
  for (const [i, c] of [...screens].sort((p, q) => p[0] - q[0])) {
    const [[best, n]] = [...c].sort((p, q) => q[1] - p[1]);
    let all = 0;
    for (const v of c.values()) all += v;
    const [p, b] = best.split('/');
    out[map.toString(16).padStart(2, '0')][i] = {
      palette: p.match(/../g)!.map((h) => parseInt(h, 16)),
      banks: b.split(',').map((h) => parseInt(h, 16)),
      frames: n,
      others: all - n,
    };
    looks.add(best);
  }
  console.log(`map ${map.toString(16).padStart(2, '0')}: ${screens.size} screens seen, ${looks.size} looks: ${[...looks].join(' | ')}`);
}
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/looks.json', JSON.stringify(out));
