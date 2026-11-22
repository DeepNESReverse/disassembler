/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run (or
 * a new game started from the title), the cheats on, the pads scripted — so a visitor sees at once what
 * a code does (STATUS §9-§10).
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/teenage-mutant-ninja-turtles)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps) with <id>.png, its poster; the areas' starts as stills. The clips go through the player's
 * own Cheats (alien-3/src/play/cheats.ts) with the codes of cheats.json: what is shown is what the
 * codes do. Chip 'n Dale's src/hacks.ts is the model; the run's frames come from the states kept by
 * src/state-cache.ts.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { Cheats, type CheatFile } from '../../alien-3/src/play/cheats.ts';
import { runNear } from './state-cache.ts';

const out = resolve(process.argv[2] ?? 'out/hacks');
mkdirSync(out, { recursive: true });
const file = JSON.parse(readFileSync('cheats.json', 'utf8')) as CheatFile;
const only = process.argv[3]?.split(',');

const A = 1;
/** A pad script: [frames, buttons] in turn; -1 keeps the run's own pads for those frames. */
type Pads = [number, number][];

interface Clip {
  /** The cheats on (with their needs, as the player turns them on). */
  cheats: string[];
  /** The run's frame the clip starts from, the pads from there, and which frames are shown. */
  from: number;
  pads: Pads;
  show: [number, number];
  /** The poster's frame. */
  poster: number;
  /** The lines shown, [first, count]. */
  band: [number, number];
  /** The columns shown, [first, count] (all 256 when not said). */
  cols?: [number, number];
  /** The game above and with the hack below, the same frames, a grey line between. */
  compare?: boolean;
  /** Instead of `compare`: several runs side by side (`side`) or one above the other, each its own cheats. */
  variants?: string[][];
  side?: boolean;
  labels?: string[];
  /** The names at the parts' bottom left corners (the top shows the status bar). */
  labelsBelow?: boolean;
  caption?: string;
}

interface Hack {
  id: string;
  /** cheats.json's cheats it is made of. */
  of: string[];
  name: string;
  gives: string;
  game: string;
  clip?: Clip;
  /** For one FCEUX's Game Genie cannot do alone (a routine held in the console's RAM). */
  fceuxOnly?: string;
}

const HACKS: Hack[] = [
  {
    id: 'area',
    of: ['area-1', 'area-2', 'area-3', 'area-4', 'area-5', 'area-6'],
    name: 'Play any area',
    gives: 'A new game begins in the area you pick, and that area stays: clear it and it starts again. Rune’s RAM code, a cell held, so FCEUX’s cheats (not a bare Game Genie).',
    game: 'Area 1 first, then 2 to 6 in turn.',
    fceuxOnly: 'A RAM cheat: FCEUX › Tools › Cheats… → Address 0048, Value 00-05 → Add.',
  },
  {
    id: 'no-damage',
    of: ['no-damage'],
    name: 'Don’t take most damage',
    gives: 'A hit takes nothing from the turtle’s health bar.',
    game: 'Each hit takes a piece of the bar; with none left the turtle is caught.',
    // The run's own hits in area 1's first sewer, frames 1 416, 1 464 and 1 512 (the bar in the status bar).
    clip: { cheats: ['no-damage'], from: 1380, pads: [[200, -1]], show: [1390, 1530], poster: 1525, band: [0, 240], compare: true },
  },
  {
    id: 'one-hit',
    of: ['one-hit'],
    name: 'Enemies die at one hit',
    gives: 'The first blow ends any enemy.',
    game: 'The bigger enemies take several blows.',
    clip: { cheats: ['one-hit'], from: 1370, pads: [[200, -1]], show: [1380, 1520], poster: 1470, band: [0, 240], compare: true },
  },
  {
    id: 'frozen',
    of: ['frozen'],
    name: 'Enemies frozen',
    gives: 'The enemies and their shots stand where they are.',
    game: 'They walk, jump and shoot.',
    clip: { cheats: ['frozen'], from: 870, pads: [[200, -1]], show: [880, 1000], poster: 960, band: [4, 192], compare: true },
  },
  {
    id: 'sub-weapons',
    of: ['sub-weapons'],
    name: 'Infinite sub-weapons',
    gives: 'A shuriken, a boomerang or a scroll thrown is not counted: the number in the status bar stays.',
    game: 'Each one thrown takes one off the count.',
    clip: { cheats: ['sub-weapons'], from: 25190, pads: [[200, -1]], show: [25200, 25300], poster: 25290, band: [0, 240], compare: true },
  },
  {
    id: 'dam-time',
    of: ['dam-time'],
    name: 'Infinite time underwater',
    gives: 'The dam’s clock stands: all the time in the world for the bombs.',
    game: 'The clock counts down; at 0:00 the turtles drown.',
    clip: { cheats: ['dam-time'], from: 9190, pads: [[400, -1]], show: [9200, 9440], poster: 9400, band: [0, 240], compare: true },
  },
  {
    id: 'one-bomb',
    of: ['one-bomb'],
    name: 'One bomb in the dam',
    gives: 'The first bomb defused counts for all eight.',
    game: 'All eight bombs must be defused before the clock runs out.',
  },
  {
    id: 'shredder',
    of: ['shredder'],
    name: 'Shredder does nothing',
    gives: 'In the last fight Shredder stands still.',
    game: 'He walks and fires.',
    clip: { cheats: ['shredder'], from: 58950, pads: [[300, -1]], show: [58960, 59130], poster: 59110, band: [4, 192], compare: true },
  },
  {
    id: 'walk',
    of: ['walk-3', 'walk-4'],
    name: 'Walks faster',
    gives: 'In the interiors the turtle walks 3.25 or 4.25 px a frame.',
    game: '2.25 px a frame.',
    // Area 1's last interior, where the camera stands at the start: Right held 40 frames.
    clip: {
      cheats: [],
      from: 3345,
      pads: [[45, 128]],
      show: [3346, 3386],
      poster: 3384,
      band: [100, 96],
      variants: [[], ['walk-3'], ['walk-4']],
      labels: ['the game', '×1.44', '×1.9'],
    },
  },
  { id: 'missiles', of: ['missiles-20'], name: '20 missiles a pick-up', gives: 'A pick-up of missiles for the Party Wagon gives 20.', game: '10.' },
  { id: 'rope', of: ['rope-2', 'rope-keep'], name: 'Ropes', gives: 'A pick-up of ropes gives 6; a rope used is not counted.', game: '3 a pick-up, one used each time.' },
  { id: 'weapons-50', of: ['weapons-50'], name: '50 weapons a pick-up', gives: 'A new kind of weapon comes with 50 (the same kind picked again still adds 20).', game: '20.' },
];

/** The page's groups. */
const GROUP_OF: Record<string, string> = {
  area: 'Areas',
  'no-damage': 'The turtles',
  walk: 'The turtles',
  'sub-weapons': 'The turtles',
  missiles: 'The turtles',
  rope: 'The turtles',
  'weapons-50': 'The turtles',
  'one-hit': 'Enemies',
  frozen: 'Enemies',
  shredder: 'Enemies',
  'dam-time': 'Area 2 — the dam',
  'one-bomb': 'Area 2 — the dam',
};
const GROUPS = ['Areas', 'The turtles', 'Area 2 — the dam', 'Enemies', 'Other'];

const byId = new Map(file.cheats.map((c) => [c.id, c]));
const withNeeds = (ids: string[]) => {
  const on = new Set<string>();
  const add = (id: string) => {
    if (on.has(id)) return;
    on.add(id);
    for (const n of byId.get(id)?.needs ?? []) add(n);
  };
  ids.forEach(add);
  return [...on];
};

/**
 * The frames of a clip: the run to `from`, the cheats on, the pads, the NES pictures. A clip from a
 * new game (`from` 100, before the title's Start is taken on frame 147) has its pads scripted.
 */
function frames(c: Clip, each: (f: number, px: Uint32Array) => void) {
  const run = runNear(c.from);
  let f = c.from + 1;
  for (const [n, b] of c.pads) for (let i = 0; i < n; i++, f++) if (b >= 0) run.pads[f] = b;
  new Cheats(run.m as never).set(withNeeds(c.cheats).map((id) => byId.get(id)!));
  for (let g = c.from + 1; g <= c.show[1]; g++) {
    run.to(g);
    if (g >= c.show[0]) each(g, run.m.ppu.pixels.subarray(0, WIDTH * 240) as Uint32Array);
  }
}

const rgb = (px: Uint32Array, scale: number, W: number, H: number) => {
  const b = Buffer.alloc(W * scale * H * scale * 3);
  for (let y = 0; y < H * scale; y++)
    for (let x = 0; x < W * scale; x++) {
      const p = px[((y / scale) | 0) * W + ((x / scale) | 0)];
      const o = (y * W * scale + x) * 3;
      b[o] = (p >> 16) & 0xff;
      b[o + 1] = (p >> 8) & 0xff;
      b[o + 2] = p & 0xff;
    }
  return b;
};

const rows: Record<string, unknown>[] = [];
for (const h of HACKS) {
  const cheats = h.of.map((id) => byId.get(id)!);
  const row: Record<string, unknown> = {
    id: h.id,
    group: GROUP_OF[h.id] ?? 'Other',
    name: h.name,
    gives: h.gives,
    game: h.game,
    needs: [...new Set(cheats.flatMap((c) => c.needs ?? []))].filter((n) => !h.of.includes(n)),
    codes: cheats.map((c) => ({
      id: c.id,
      name: c.name,
      ...(c.pick ? { pick: c.pick } : {}),
      ...(c.needs?.length ? { needs: c.needs } : {}),
      genie: c.genie ?? [],
      ...(c.ram ? { ram: c.ram.map((r) => `${String(r.address).replace('$', '')}:${r.value.toString(16).toUpperCase().padStart(2, '0')}`) } : {}),
    })),
    ...(h.fceuxOnly ? { fceuxOnly: h.fceuxOnly } : {}),
  };
  const c = h.clip;
  const gap = 2;
  const cols = c?.cols?.[1] ?? 256;
  const runs = c ? (c.variants ?? (c.compare ? [c.cheats.filter((id) => !h.of.includes(id)), c.cheats] : [c.cheats])) : [];
  const n = runs.length;
  const W = c?.side ? n * cols + (n - 1) * gap : cols;
  const H = c ? (c.side ? c.band[1] : n * c.band[1] + (n - 1) * gap) : 0;
  if (c && (!only || only.includes(h.id))) {
    const scale = 2;
    const [left] = c.cols ?? [0, 256];
    const cut = (px: Uint32Array) => {
      const o = new Uint32Array(cols * c.band[1]);
      for (let y = 0; y < c.band[1]; y++) for (let x = 0; x < cols; x++) o[y * cols + x] = px[(c.band[0] + y) * 256 + left + x];
      return o;
    };
    // Each run's frames, the band cut; laid together, a grey line between.
    const shots = runs.map((on) => {
      const list: Uint32Array[] = [];
      let poster = new Uint32Array(0);
      frames({ ...c, cheats: on }, (f, px) => {
        list.push(cut(px));
        if (f === c.poster) poster = cut(px);
      });
      return { list, poster };
    });
    const lay = (parts: Uint32Array[]) => {
      const o = new Uint32Array(W * H).fill(0x9090a0);
      parts.forEach((p, k) => {
        for (let y = 0; y < c.band[1]; y++)
          for (let x = 0; x < cols; x++) {
            const X = c.side ? k * (cols + gap) + x : x;
            const Y = c.side ? y : k * (c.band[1] + gap) + y;
            o[Y * W + X] = p[y * cols + x];
          }
      });
      return o;
    };
    writeFileSync(resolve(out, `${h.id}.png`), encodePng(lay(shots.map((s) => s.poster)), W, H, 1));
    const ff = spawnSync(
      'ffmpeg',
      ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W * scale}x${H * scale}`, '-r', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', resolve(out, `${h.id}.mp4`)],
      { input: Buffer.concat(shots[0].list.map((_, i) => rgb(lay(shots.map((s) => s.list[i])), scale, W, H))), maxBuffer: 1 << 30 },
    );
    if (ff.status) throw new Error(`ffmpeg: ${ff.stderr}`);
    console.log(`${h.id}: ${c.show[1] - c.show[0] + 1} frames`);
  }
  if (c)
    Object.assign(row, {
      clip: `${h.id}.mp4`,
      poster: `${h.id}.png`,
      width: W,
      height: H,
      ...(c.caption ? { caption: c.caption } : {}),
      // Each run's name at its part's top (or bottom) left corner, in % of the clip.
      ...(n > 1
        ? {
            panes: (c.labels ?? ['the game', 'with it']).map((label, k) => {
              const leftPct = c.side ? (100 * k * (cols + gap)) / W : 0;
              const at = c.side ? 0 : (100 * (c.labelsBelow ? n - 1 - k : k) * (c.band[1] + gap)) / H;
              return { label, left: leftPct, ...(c.labelsBelow ? { bottom: at } : { top: at }) };
            }),
          }
        : {}),
    });
  rows.push(row);
}

/** Each area's start as its cheat begins it: the title's own presses of the run, then nothing. */
const AREA_STILLS = [1, 2, 3, 4, 5, 6].map((a) => [`area-${a}`, `area ${a}`] as const);
if (!only || only.includes('area')) {
  for (const [id] of AREA_STILLS)
    frames({ cheats: [id], from: 100, pads: [[900, 0]], show: [560, 560], poster: 560, band: [0, 240] }, (_f, px) =>
      writeFileSync(resolve(out, `${id}.png`), encodePng(px.subarray(0, 240 * 256), 256, 240, 1)),
    );
}
Object.assign(rows.find((r) => r.id === 'area')!, { stills: AREA_STILLS.map(([id, label]) => ({ src: `${id}.png`, label, width: 256, height: 240 })) });

writeFileSync(
  resolve(out, 'hacks.json'),
  JSON.stringify(
    {
      game: file.game,
      for: file.for,
      fceux: 'FCEUX: Tools › Cheats… → type a code into the Game Genie field → Add, for every code. For the USA cartridge.',
      hacks: [...rows].sort((p, q) => GROUPS.indexOf(String(p.group)) - GROUPS.indexOf(String(q.group))),
    },
    null,
    1,
  ) + '\n',
);
console.log(`out: ${out}`);
