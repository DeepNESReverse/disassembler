/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run,
 * the cheats on, the pads scripted — so a visitor sees at once what a code does (STATUS §10-§11).
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/ducktales)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps) with <id>.png, its poster; the zone starts as stills. The clips go through the player's
 * own Cheats (alien-3/src/play/cheats.ts) with the codes of cheats.json: what is shown is what the
 * codes do. Chip 'n Dale's src/hacks.ts is the model.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { Cheats, type CheatFile } from '../../alien-3/src/play/cheats.ts';
import { runAt } from './state-cache.ts';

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

/** Transylvania's start: Scrooge lands at x 128 with the camera at 0 by movie frame 5 240. */
const TRANS = 5200;
const HACKS: Hack[] = [
  {
    id: 'hp',
    of: ['hp'],
    name: 'Infinite hit points',
    gives: 'A hit never takes a dot of HP away: Scrooge keeps all three.',
    game: 'Three dots of HP; each hit takes one, and with none left Scrooge loses a life.',
    // The run's own hit on the Moon, frame 18 634: the game drops to two dots.
    clip: { cheats: ['hp'], from: 18590, pads: [[200, -1]], show: [18610, 18720], poster: 18698, band: [0, 240], compare: true, labelsBelow: true },
  },
  {
    id: 'lives',
    of: ['lives', 'lives-9'],
    name: 'Lives',
    gives: 'Infinite lives: a life lost is not counted. Or a new game that starts with 9.',
    game: 'A new game starts with 2 lives in reserve; each life lost is one fewer.',
  },
  {
    id: 'fast',
    of: ['fast-2', 'fast-4'],
    name: 'Move faster',
    gives: 'Scrooge walks twice or four times as fast.',
    game: 'He walks 1.5 px a frame.',
    // Transylvania's start, Left held from where he lands: the camera stands at the level's left edge.
    clip: {
      cheats: [],
      from: TRANS,
      pads: [[40, 0], [80, 64]],
      show: [5240, 5300],
      poster: 5270,
      band: [120, 120],
      variants: [[], ['fast-2'], ['fast-4']],
      labels: ['the game', '×2', '×4'],
    },
  },
  {
    id: 'jump',
    of: ['jump-5', 'jump-6'],
    name: 'Higher jumps',
    gives: 'Scrooge’s jump goes up 83 or 108 px for 59.',
    game: 'A jump goes 59 px up.',
    // The Amazon: the run's own pads to frame 230, then A held 25 frames (the codes on from frame 100,
    // before Scrooge's start sets the jump's speed).
    clip: {
      cheats: [],
      from: 100,
      pads: [[130, -1], [25, 1], [60, 0]],
      show: [232, 290],
      poster: 258,
      band: [48, 192],
      cols: [64, 128],
      variants: [[], ['jump-5'], ['jump-6']],
      side: true,
      labels: ['the game', 'higher', 'highest'],
    },
  },
  {
    id: 'air-jump',
    of: ['air-jump'],
    name: 'Jump in midair',
    gives: 'A pressed again in the air jumps again.',
    game: 'One jump, and no other till he lands.',
    clip: { cheats: ['air-jump'], from: 228, pads: [[14, 1], [10, 0], [14, 1], [50, 0]], show: [230, 300], poster: 280, band: [48, 192], cols: [48, 160], compare: false, variants: [[], ['air-jump']], side: true, labels: ['the game', 'with it'] },
  },
  {
    id: 'freeze-time',
    of: ['freeze-time'],
    name: 'Freeze the timer',
    gives: 'The level’s time never runs down.',
    game: 'Each level gives some time; it counts down a second at a time, and at zero Scrooge loses a life.',
    clip: { cheats: ['freeze-time'], from: 290, pads: [[300, -1]], show: [300, 480], poster: 470, band: [0, 48], compare: true },
  },
  {
    id: 'slow',
    of: ['slow'],
    name: 'Slow motion',
    gives: 'The whole game runs at half speed: Scrooge, the enemies, the camera.',
    game: 'Full speed.',
    clip: { cheats: ['slow'], from: TRANS, pads: [[40, 0], [120, 64]], show: [5240, 5330], poster: 5300, band: [120, 120], compare: true },
  },
];

/** The page's groups: Scrooge's own, the game. */
const GROUP_OF: Record<string, string> = {
  hp: 'Scrooge',
  lives: 'Scrooge',
  fast: 'Scrooge',
  jump: 'Scrooge',
  'air-jump': 'Scrooge',
  'freeze-time': 'Other',
  slow: 'Other',
};
const GROUPS = ['Scrooge', 'Other'];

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

/** The frames of a clip: the run to `from` (runs/states/, src/state-cache.ts), the cheats on, the pads, the NES pictures. */
function frames(c: Clip, each: (f: number, px: Uint32Array) => void) {
  const run = runAt(c.from);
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
