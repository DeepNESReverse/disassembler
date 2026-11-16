/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run,
 * the cheats on, the pads scripted — so a visitor sees at once what a code does.
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir>   (e.g. ~/xrom/public/hacks/terminator-2-judgment-day)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps — small and sharp) with <id>.png, its poster (the frame that shows it best, 256 × 240), and
 * for the poses two stills of the T-800. The clips go through the player's own Cheats
 * (alien-3/src/play/cheats.ts) with the codes of cheats.json: what is shown is what the codes do.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { Cheats, type CheatFile } from '../../alien-3/src/play/cheats.ts';
import { Run } from './run.ts';

const out = resolve(process.argv[2] ?? 'out/hacks');
mkdirSync(out, { recursive: true });
const file = JSON.parse(readFileSync('cheats.json', 'utf8')) as CheatFile;
const only = process.argv[3]?.split(',');

const R = 128, L = 64, B = 2, A = 1;
/** A pad script: [frames, buttons] in turn. */
type Pads = [number, number][];
const taps = (frames: number, held = 0): Pads => Array.from({ length: Math.ceil(frames / 12) }, () => [[2, held | B], [10, held]] as Pads).flat();

interface Clip {
  /** The cheats on (with their needs, as the player turns them on). */
  cheats: string[];
  /** The run's frame the clip starts from, the pads from there, and which frames are shown. */
  from: number;
  pads: Pads;
  show: [number, number];
  /** The poster's frame. */
  poster: number;
  /** The lines shown, [first, count]: the band where it happens (the sky above is empty). */
  band: [number, number];
  /** The columns shown, [first, count] (all 256 when not said): the action's, a little larger. */
  cols?: [number, number];
}

interface Hack {
  id: string;
  /** cheats.json's cheats it is made of. */
  of: string[];
  name: string;
  gives: string;
  game: string;
  clip?: Clip;
  fceuxOnly?: string;
}

const HACKS: Hack[] = [
  {
    id: 'gun',
    of: ['gun'],
    name: 'A gun from the first screen',
    gives: 'B fires instead of punching, on every level — pick below which gun he holds.',
    game: 'Level 1 is fists only — the first gun waits at the end of the bar.',
    clip: { cheats: ['gun', 'ammo', 'pose-big'], from: 1535, pads: [[3, R], ...taps(150)], show: [1536, 1690], poster: 1560, band: [88, 128] },
  },
  {
    id: 'ammo',
    of: ['ammo'],
    name: 'Rounds never run out',
    gives: 'The count of rounds stays where it is: every shot is free, and the gun is never taken away.',
    game: 'A gun comes with a few dozen rounds; when the last is fired, the T-800 is back to his fists.',
    clip: { cheats: ['ammo'], from: 13070, pads: [[2, R], ...taps(200)], show: [13072, 13250], poster: 13150, band: [16, 200] },
  },
  {
    id: 'pose',
    of: ['pose-big', 'pose-bar'],
    name: 'Which gun he holds',
    gives: 'The T-800 holds Cyberdyne’s big gun, or the bar’s shotgun at the shoulder — one or the other.',
    game: 'Fists until the bar; its shotgun at the shoulder until Cyberdyne.',
  },
  {
    id: 'level-1',
    of: ['level-1'],
    name: 'Level 1’s enemies die of one shot',
    gives: 'Every biker and thug of the truck stop and the bar falls to a single bullet, from any distance.',
    game: 'Level 1’s enemies only ever feel a fist: a shot goes through them, and a biker in a white vest takes six punches.',
    clip: { cheats: ['gun', 'ammo', 'pose-big', 'level-1'], from: 1800, pads: [[2, R], [10, 0], ...taps(110)], show: [1802, 1900], poster: 1846, band: [88, 128] },
  },
  {
    id: 'boss',
    of: ['boss'],
    name: 'The bar’s boss takes bullets',
    gives: 'Each shot takes a point of his health — seven bring him down, from across the bar.',
    game: 'He only takes a punch, and only from close up.',
    clip: { cheats: ['gun', 'ammo', 'pose-big', 'level-1', 'boss'], from: 8478, pads: [[3, R], ...taps(130)], show: [8480, 8600], poster: 8560, band: [56, 128] },
  },
  {
    id: 'biker',
    of: ['biker'],
    name: 'The biker on a motorbike can be shot',
    gives: 'One bullet and he blinks out, like any enemy the game kills.',
    game: 'He cannot be hurt at all: he runs the T-800 down, rides off and comes back — you can only jump him.',
    clip: { cheats: ['gun', 'ammo', 'pose-big', 'biker'], from: 6690, pads: [[2, R], [12, 0], ...taps(24), [60, 0]], show: [6700, 6772], poster: 6712, band: [156, 60], cols: [111, 145] },
  },
  {
    id: 'jump-shot',
    of: ['jump-shot'],
    name: 'Shoot in the jump',
    gives: 'B fires in the air too, and the jump goes on along its arc.',
    game: 'B does nothing in the air.',
    clip: { cheats: ['gun', 'ammo', 'pose-big', 'jump-shot'], from: 1700, pads: [[8, A], [2, A | B], [2, A], [8, 0], [2, B], [60, 0]], show: [1700, 1760], poster: 1712, band: [72, 144] },
    fceuxOnly: 'Besides its three Genie codes it keeps a small routine in the console’s RAM, in cells the game never uses: the Lua script does it; by hand, add the 23 address:value cheats too (Tools › Cheats). A Game Genie alone cannot do it.',
  },
  {
    id: 'power',
    of: ['power'],
    name: 'The strongest shot, five at once',
    gives: 'Every gun fires as Cyberdyne’s at full power, five bullets in the air at a time.',
    game: 'The power grows with what the T-800 picks up; the bar’s shotgun fires two at a time.',
    clip: { cheats: ['gun', 'ammo', 'pose-big', 'power'], from: 1535, pads: [[3, R], ...taps(150)], show: [1536, 1690], poster: 1575, band: [88, 128] },
  },
];

const byId = new Map(file.cheats.map((c) => [c.id, c]));
const withNeeds = (ids: string[]) => {
  const on = new Set<string>();
  const add = (id: string) => { if (on.has(id)) return; on.add(id); for (const n of byId.get(id)?.needs ?? []) add(n); };
  ids.forEach(add);
  return [...on];
};

/** The frames of a clip: the run to `from`, the cheats on, the pads, the NES pictures. */
function frames(c: Clip, each: (f: number, px: Uint32Array) => void) {
  const run = new Run();
  let f = c.from;
  for (const [n, b] of c.pads) for (let i = 0; i < n; i++) run.pads[f++] = b;
  run.to(c.from);
  new Cheats(run.m as never).set(withNeeds(c.cheats).map((id) => byId.get(id)!));
  for (let g = c.from + 1; g <= c.show[1]; g++) {
    run.to(g);
    if (g >= c.show[0]) each(g, run.m.ppu.pixels.subarray(0, WIDTH * 240) as Uint32Array);
  }
}

const rgb = (px: Uint32Array, scale: number, [top, lines]: [number, number], [left, cols]: [number, number] = [0, 256]) => {
  const W = cols * scale, H = lines * scale, b = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = px[(top + ((y / scale) | 0)) * 256 + left + ((x / scale) | 0)], o = (y * W + x) * 3;
    // The NES picture's pixels are 0xRRGGBB.
    b[o] = (p >> 16) & 0xff, b[o + 1] = (p >> 8) & 0xff, b[o + 2] = p & 0xff;
  }
  return b;
};

const rows: Record<string, unknown>[] = [];
for (const h of HACKS) {
  const cheats = h.of.map((id) => byId.get(id)!);
  const row: Record<string, unknown> = {
    id: h.id,
    name: h.name,
    gives: h.gives,
    game: h.game,
    needs: [...new Set(cheats.flatMap((c) => c.needs ?? []))].filter((n) => !h.of.includes(n)),
    codes: cheats.map((c) => ({ id: c.id, name: c.name, ...(c.pick ? { pick: c.pick } : {}), ...(c.needs?.length ? { needs: c.needs } : {}), genie: c.genie ?? [], ...(c.ram ? { ram: c.ram.map((r) => `${String(r.address).replace('$', '')}:${r.value.toString(16).toUpperCase().padStart(2, '0')}`) } : {}) })),
    ...(h.fceuxOnly ? { fceuxOnly: h.fceuxOnly } : {}),
  };
  if (h.clip && (!only || only.includes(h.id))) {
    const c = h.clip;
    const scale = 2;
    const ff = spawnSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${(c.cols?.[1] ?? 256) * scale}x${c.band[1] * scale}`, '-r', '60', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', resolve(out, `${h.id}.mp4`),
    ], {
      input: (() => {
        const parts: Buffer[] = [];
        frames(c, (f, px) => {
          parts.push(rgb(px, scale, c.band, c.cols));
          if (f === c.poster) {
            const [left, cols] = c.cols ?? [0, 256], cut = new Uint32Array(cols * c.band[1]);
            for (let y = 0; y < c.band[1]; y++) for (let x = 0; x < cols; x++) cut[y * cols + x] = px[(c.band[0] + y) * 256 + left + x];
            writeFileSync(resolve(out, `${h.id}.png`), encodePng(cut, cols, c.band[1], 1));
          }
        });
        return Buffer.concat(parts);
      })(),
      maxBuffer: 1 << 30,
    });
    if (ff.status) throw new Error(`ffmpeg: ${ff.stderr}`);
    console.log(`${h.id}: ${c.show[1] - c.show[0] + 1} frames`);
  }
  if (h.clip) Object.assign(row, { clip: `${h.id}.mp4`, poster: `${h.id}.png`, width: h.clip.cols?.[1] ?? 256, height: h.clip.band[1] });
  rows.push(row);
}

// The poses: the T-800 a moment after a shot with each gun, cut round him, ×1.
if (!only || only.includes('pose')) {
  for (const [id, cheat] of [['pose-big', 'pose-big'], ['pose-bar', 'pose-bar']] as const) {
    frames({ cheats: ['gun', 'ammo', cheat], from: 1535, pads: [[3, R], [2, B], [10, 0]], show: [1544, 1544], poster: 1544, band: [0, 240] }, (_f, px) => {
      const run = px;
      // The T-800 stands by the truck's cab on the truck stop's first screen.
      const x0 = 64, y0 = 136, w = 56, h = 48, cut = new Uint32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cut[y * w + x] = run[(y0 + y) * 256 + x0 + x];
      writeFileSync(resolve(out, `${id}.png`), encodePng(cut, w, h, 1));
    });
  }
}
Object.assign(rows.find((r) => r.id === 'pose')!, { stills: [{ src: 'pose-big.png', label: 'Cyberdyne’s big gun', width: 56, height: 48 }, { src: 'pose-bar.png', label: 'the bar’s shotgun', width: 56, height: 48 }] });

writeFileSync(resolve(out, 'hacks.json'), JSON.stringify({
  game: file.game,
  for: file.for,
  fceux: 'FCEUX: Tools › Cheats… → type a code into the Game Genie field → Add, for every code. For the USA cartridge.',
  hacks: rows,
}, null, 1) + '\n');
console.log(`out: ${out}`);
