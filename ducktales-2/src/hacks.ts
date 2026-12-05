/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run,
 * the cheats on, the pads scripted — so a visitor sees at once what a code does (STATUS §10-§11).
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/ducktales-2)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps) with <id>.png, its poster. The clips go through the player's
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

/** Niagara: the run's first hit, frame 7 100 (energy `$30` → `$20`), the second at 7 402. */
const HIT = 7060;
/** Niagara's start: Scrooge stands at x 332, the run's pads replaced from frame 595. */
const JUMP = 595;
const HACKS: Hack[] = [
  {
    id: 'energy',
    of: ['energy'],
    name: 'Infinite energy',
    gives: 'A hit takes nothing off the energy: the dots stay full.',
    game: 'Three dots of energy (five later on); each hit takes one, and with none left Scrooge loses a life.',
    clip: { cheats: ['energy'], from: HIT, pads: [[200, -1]], show: [7085, 7160], poster: 7120, band: [0, 240], compare: true, labelsBelow: true },
  },
  {
    id: 'damage',
    of: ['damage-less', 'damage-little', 'damage-more'],
    name: 'Less or more damage',
    gives: 'A hit takes half a dot, a quarter of one, or two dots.',
    game: 'A hit takes one dot.',
    clip: {
      cheats: [],
      from: HIT,
      pads: [[200, -1]],
      show: [7085, 7140],
      poster: 7120,
      band: [0, 48],
      variants: [[], ['damage-less'], ['damage-more']],
      labels: ['the game', 'less', 'more'],
    },
  },
  {
    id: 'invincible',
    of: ['invincible'],
    name: 'Invincibility',
    gives: 'The blink after a hit never ends: nothing hurts Scrooge.',
    game: 'After a hit Scrooge blinks for a little more than a second and cannot be hurt; then he can again.',
    clip: { cheats: ['invincible'], from: HIT, pads: [[400, -1]], show: [7380, 7440], poster: 7425, band: [0, 240], compare: true, labelsBelow: true },
  },
  {
    id: 'lives',
    of: ['lives', 'lives-9', 'energy-full'],
    name: 'Lives and energy',
    gives: 'Infinite lives: a life lost is not counted. Or a new game that starts with 9 lives, or with five dots of energy.',
    game: 'A new game starts with 2 lives in reserve and three dots of energy.',
  },
  {
    id: 'jumps',
    of: ['moon-jump', 'roof', 'air-jump'],
    name: 'Jumps',
    gives: 'The moon jump rises on with a second press, the roof code jumps higher, and the midair jump jumps again in the air.',
    game: 'One jump, and no other till Scrooge lands.',
    clip: {
      cheats: [],
      from: JUMP,
      pads: [[20, A], [8, 0], [20, A], [8, 0], [20, A], [60, 0]],
      show: [600, 690],
      poster: 642,
      band: [51, 189],
      cols: [72, 112],
      variants: [[], ['moon-jump'], ['roof'], ['air-jump']],
      side: true,
      labels: ['game', 'moon', 'roof', 'midair'],
    },
  },
  {
    id: 'show-hidden',
    of: ['show-hidden'],
    name: 'Hidden treasures show at once',
    gives: 'The diamonds and chests hidden in the levels come out by themselves as the camera comes near.',
    game: 'A hidden treasure is never drawn until the cane or the pogo strikes its spot.',
    clip: { cheats: ['show-hidden'], from: 700, pads: [[200, -1]], show: [800, 860], poster: 845, band: [51, 189], compare: true },
  },
  {
    id: 'walls',
    of: ['walls'],
    name: 'Walk through walls',
    gives: 'Scrooge walks on into a wall and through it.',
    game: 'A wall stops him.',
    // Niagara, Right held from frame 2 000: the game stops at x 501 by 2 120, with the codes 548.
    clip: { cheats: ['walls'], from: 1990, pads: [[10, -1], [140, 128]], show: [2040, 2130], poster: 2120, band: [51, 189], compare: true },
  },
  {
    id: 'pits',
    of: ['pits'],
    name: 'Walk on endless pits',
    gives: 'A fall into a pit stops at its bottom: no life is lost.',
    game: 'A fall into a pit costs a life (the run’s own, in Mu at frame 29 144).',
    clip: { cheats: ['pits'], from: 29090, pads: [[200, -1]], show: [29110, 29200], poster: 29185, band: [51, 189], compare: true },
  },
  {
    id: 'cash',
    of: ['cash-9'],
    name: 'Small diamonds worth more',
    gives: 'A small diamond adds $9,000 to the level’s money.',
    game: 'A small diamond is worth $1,000 (the run’s first, Niagara at frame 1 253).',
  },
  {
    id: 'skip-intro',
    of: ['skip-intro'],
    name: 'Skip the intro screens',
    gives: 'The title comes at once after the copyright: frame 43 for 179.',
    game: 'The copyright screen stays three seconds.',
  },
  {
    id: 'debug',
    of: ['debug'],
    name: 'The developers’ debug mode',
    gives: 'No hit hurts; pad 2’s A goes to the next level and B to the one before; Select freezes the game until pressed again.',
    game: 'Left in the cartridge with no way to turn it on: no code ever writes the cell `$D8` the game reads for it. FCEUX holds it at 1 (a RAM cheat).',
    fceuxOnly: 'a RAM cheat: `$00D8` held at 1',
  },
  {
    id: 'all-pieces',
    of: ['all-pieces'],
    name: 'All seven map pieces',
    gives: 'A new game starts with every piece of the treasure map, the game’s own check for the secret underground of Scotland passing at once.',
    game: 'The game starts with one piece; the others lie in a big chest in each level, and one more comes in Scotland.',
  },
];

/** The page's groups: Scrooge's own, the treasures. */
const GROUP_OF: Record<string, string> = {
  energy: 'Scrooge',
  damage: 'Scrooge',
  invincible: 'Scrooge',
  lives: 'Scrooge',
  jumps: 'Scrooge',
  'show-hidden': 'The treasures',
  'all-pieces': 'The treasures',
  walls: 'Scrooge',
  pits: 'Scrooge',
  cash: 'The treasures',
  'skip-intro': 'Other',
  debug: 'Other',
};
const GROUPS = ['Scrooge', 'The treasures', 'Other'];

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
