/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run (or
 * a zone started from the title), the cheats on, the pads scripted — so a visitor sees at once what
 * a code does (STATUS §10-§11).
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/chip-n-dale-s-rescue-rangers)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps) with <id>.png, its poster; the zone starts as stills. The clips go through the player's
 * own Cheats (alien-3/src/play/cheats.ts) with the codes of cheats.json: what is shown is what the
 * codes do. RoboCop 3's src/hacks.ts is the model.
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

/** A zone's start: the title's Start is taken on frame 85; Chip stands at x 24 from frame 240. */
const ZONE0 = 84;
const HACKS: Hack[] = [
  {
    id: 'start',
    of: ['zone-a', 'zone-b', 'zone-c', 'zone-d', 'zone-e', 'zone-f', 'zone-g', 'zone-h', 'zone-i', 'zone-j'],
    name: 'Start in any zone',
    gives: 'A new game begins in the zone you pick — the three the map lets you skip (A, C, E) too. After it the map takes you on as in the game.',
    game: 'Always zone 0 first, then the map.',
  },
  {
    id: 'energy',
    of: ['energy'],
    name: 'Infinite energy',
    gives: 'A hit never takes a heart away: Chip keeps all three.',
    game: 'Three hearts; each hit takes one, and with none left Chip loses a life.',
    // The run's own hits on the wires of zone 0, frames 2 042 and 2 242: the game drops to one heart.
    clip: { cheats: ['energy'], from: 1990, pads: [[400, -1]], show: [2010, 2290], poster: 2260, band: [0, 240], compare: true, labelsBelow: true },
  },
  {
    id: 'invincible',
    of: ['invincible'],
    name: 'Invincible after the first hit',
    gives: 'After the first hit Chip blinks for good, and while he blinks nothing hurts him.',
    game: 'After a hit he blinks for a second (60 frames), then can be hurt again.',
    clip: { cheats: ['invincible'], from: 1990, pads: [[400, -1]], show: [2030, 2300], poster: 2280, band: [0, 240], compare: true, labelsBelow: true },
  },
  {
    id: 'lives',
    of: ['lives'],
    name: 'Infinite lives',
    gives: 'A life lost is not counted: the lives never run down.',
    game: 'Each life lost is one fewer; with none left the game asks to continue.',
  },
  {
    id: 'jump',
    of: ['mega-jump', 'air-jump'],
    name: 'Higher jumps',
    gives: 'The mega-jump goes 2.2 times as high (146 px for 67); with the other code A in the air jumps again.',
    game: 'One jump, 67 px, and no other till he lands.',
    // Zone 0's start: A held 20 frames, let go 10, held 20 again.
    clip: {
      cheats: [],
      from: ZONE0,
      pads: [[156, 0], [20, 1], [10, 0], [20, 1], [80, 0]],
      show: [236, 330],
      poster: 262,
      band: [0, 240],
      cols: [0, 96],
      variants: [[], ['mega-jump'], ['air-jump']],
      side: true,
      labels: ['the game', 'mega', 'midair'],
    },
  },
  {
    id: 'walls',
    of: ['walls'],
    name: 'Walk through walls',
    gives: 'Walls and crates no longer stop Chip: he walks on through them.',
    game: 'A wall or a stack of crates stops him; he has to jump or lift a crate.',
    // Zone 0's start, Right held: the game stops him at the crates at x 216.
    clip: { cheats: ['walls'], from: ZONE0, pads: [[156, 0], [300, 128]], show: [300, 470], poster: 440, band: [96, 144], compare: true },
  },
  {
    id: 'run',
    of: ['run-2', 'run-3'],
    name: 'Runs faster',
    gives: 'Chip runs 2.8 or 3.8 px a frame — half as fast again, or twice as fast — the camera keeping up.',
    game: 'He runs 1.8 px a frame.',
    // Zone 0's start, Right held; cut before the camera starts to follow the fastest one.
    clip: {
      cheats: [],
      from: ZONE0,
      pads: [[156, 0], [200, 128]],
      show: [240, 284],
      poster: 280,
      band: [136, 72],
      variants: [[], ['run-2'], ['run-3']],
      labels: ['the game', '×1.5', '×2'],
    },
  },
  {
    id: 'slow',
    of: ['slow'],
    name: 'Slow motion',
    gives: 'The whole game runs at half speed: Chip, the enemies, the camera.',
    game: 'Full speed.',
    clip: { cheats: ['slow'], from: ZONE0, pads: [[156, 0], [300, 128]], show: [240, 360], poster: 340, band: [96, 144], compare: true },
  },
  {
    id: 'no-enemies',
    of: ['no-enemies'],
    name: 'No enemies',
    gives: 'The zones place nothing: no enemies, no apples, nothing under the crates.',
    game: 'Each zone’s list places its enemies and things as the camera comes near.',
    // The run's own pads on zone 0's street: the mechanical bulldogs and mice come; with the code none.
    clip: { cheats: ['no-enemies'], from: 280, pads: [[400, -1]], show: [300, 560], poster: 470, band: [0, 240], compare: true, labelsBelow: true },
  },
  {
    id: 'boss-one-hit',
    of: ['boss-one-hit'],
    name: 'Bosses fall at one hit',
    gives: 'One hit finishes a boss.',
    game: 'Five hits, each followed by a second when the boss cannot be hurt.',
    // Zone 0's boss in the run: the game's fifth hit on frame 4 249; with the codes the first ends it.
    clip: { cheats: ['boss-one-hit'], from: 3990, pads: [[400, -1]], show: [4000, 4290], poster: 4240, band: [0, 240], compare: true, labelsBelow: true },
  },
];

/** The page's groups: the zones, Chip's own, the zones' things. */
const GROUP_OF: Record<string, string> = {
  start: 'Zones',
  energy: 'Chip',
  invincible: 'Chip',
  lives: 'Chip',
  jump: 'Chip',
  walls: 'Chip',
  run: 'Chip',
  slow: 'Other',
  'no-enemies': 'Other',
  'boss-one-hit': 'Other',
};
const GROUPS = ['Zones', 'Chip', 'Other'];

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
 * zone's start (`from` 84, before the title's Start is taken) has its pads from there scripted.
 */
function frames(c: Clip, each: (f: number, px: Uint32Array) => void) {
  const run = new Run();
  let f = c.from + 1;
  for (const [n, b] of c.pads) for (let i = 0; i < n; i++, f++) if (b >= 0) run.pads[f] = b;
  run.to(c.from);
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

/** Each zone's start as its code begins it: the title's own presses of the run, then nothing. */
const ZONE_STILLS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((z) => [`zone-${z}`, `zone ${z.toUpperCase()}`] as const);
if (!only || only.includes('start')) {
  for (const [id] of ZONE_STILLS)
    frames({ cheats: [id], from: 84, pads: [[600, 0]], show: [290, 290], poster: 290, band: [0, 240] }, (_f, px) =>
      writeFileSync(resolve(out, `${id}.png`), encodePng(px.subarray(0, 240 * 256), 256, 240, 1)),
    );
}
Object.assign(rows.find((r) => r.id === 'start')!, { stills: ZONE_STILLS.map(([id, label]) => ({ src: `${id}.png`, label, width: 256, height: 240 })) });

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
