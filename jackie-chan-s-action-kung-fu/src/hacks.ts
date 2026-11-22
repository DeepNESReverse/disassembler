/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run (or
 * a new game started from the title), the cheats on, the pads scripted — so a visitor sees at once what
 * a code does (STATUS §10-§11).
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/jackie-chan-s-action-kung-fu)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps) with <id>.png, its poster. The clips go through the player's
 * own Cheats (alien-3/src/play/cheats.ts) with the codes of cheats.json: what is shown is what the
 * codes do. TMNT's src/hacks.ts is the model; the run's frames come from the states kept by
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
  /** RAM cells written once when the clip starts (both runs), e.g. the carrots one holds. */
  poke?: [number, number][];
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

const START = 8;
const B = 2;
/** Punches tapped: B for 2 frames, 10 free, `n` times. */
const taps = (n: number): Pads => Array.from({ length: n }, () => [[2, B], [10, 0]] as Pads).flat();
const HACKS: Hack[] = [
  {
    id: 'stage-select',
    of: ['stage-2', 'stage-3', 'stage-4', 'stage-5'],
    name: 'Start at any stage',
    gives: 'A new game starts in the first area of stage 2, 3, 4 or 5 (one code each).',
    game: 'A new game starts in area $01, stage 1.',
    // The run's own title presses (Start at frame 42); each variant's game then plays the run's pads.
    clip: { cheats: [], from: 30, pads: [[800, -1]], show: [330, 760], poster: 700, band: [0, 240], variants: [['stage-2'], ['stage-3'], ['stage-4'], ['stage-5']], side: true, labels: ['stage 2', 'stage 3', 'stage 4', 'stage 5'] },
  },
  {
    id: 'invincible',
    of: ['invincible'],
    name: 'Invincibility',
    gives: 'Enemies hit Jackie and his life stays full.',
    game: 'Each hit takes life; at 0 the game is over.',
    // Area $05: Jackie stands still among the enemies from frame 6 700 (the run's pads replaced).
    clip: { cheats: ['invincible'], from: 6700, pads: [[600, 0]], show: [6720, 7060], poster: 6990, band: [0, 240], compare: true, labelsBelow: false },
  },
  {
    id: 'inf-health',
    of: ['inf-health'],
    name: 'Life never changes',
    gives: 'Life is never written: hits take nothing (and a bowl would add nothing).',
    game: 'Each hit takes life.',
    clip: { cheats: ['inf-health'], from: 6700, pads: [[600, 0]], show: [6720, 7060], poster: 6990, band: [0, 240], compare: true },
  },
  {
    id: 'less-damage',
    of: ['less-damage'],
    name: 'One hit, then no more',
    gives: 'The first hit takes one point of life; after it no hit takes any.',
    game: 'Each hit takes life.',
    clip: { cheats: ['less-damage'], from: 6700, pads: [[600, 0]], show: [6720, 7060], poster: 6990, band: [0, 240], compare: true },
  },
  {
    id: 'inf-special',
    of: ['inf-special'],
    name: 'Special moves never run out',
    gives: 'The 180° Spin Kick used against stage 1’s boss: its count stays at 9.',
    game: 'Each use counts down (9, 8, 7 …).',
    clip: { cheats: ['inf-special'], from: 11290, pads: [[300, -1]], show: [11300, 11560], poster: 11500, band: [0, 240], compare: true },
  },
  {
    id: 'special-9',
    of: ['tornado-9', 'spin360-9', 'sky-9'],
    name: 'Special moves with 9 uses',
    gives: 'The Tornado Attack, the 360° Spin Kick and the Sky Attack come with 9 uses (one code each).',
    game: 'They come with 7 (the 180° Spin Kick with 9).',
    // The run's first frog (area $02) drops the Tornado Attack at frame 1 169.
    clip: { cheats: ['tornado-9'], from: 1100, pads: [[200, -1]], show: [1130, 1230], poster: 1200, band: [0, 240], compare: true },
  },
  {
    id: 'frog-sky',
    of: ['frog-sky', 'frog-spin'],
    name: 'Every frog gives the same move',
    gives: 'A kicked frog always drops the Sky Attack (or, with the other code, the 360° Spin Kick).',
    game: 'A frog drops a move or a bowl from its table, by a random number.',
    // Area $05: the run's frog at frame 7 364 drops the 180° Spin Kick (9 uses); with the code, the Sky
    // Attack (7).
    clip: { cheats: ['frog-sky'], from: 7100, pads: [[400, -1]], show: [7290, 7430], poster: 7400, band: [0, 240], compare: true },
  },
  {
    id: 'orbs-3',
    of: ['orbs-3'],
    name: 'Three jade orbs a pickup',
    gives: 'A jade orb counts 3: 30, and its reward, come three times sooner.',
    game: 'An orb counts 1.',
    clip: { cheats: ['orbs-3'], from: 12780, pads: [[200, -1]], show: [12800, 12940], poster: 12900, band: [0, 240], compare: true },
  },
  {
    id: 'bowl-6',
    of: ['bowl-6'],
    name: 'A bowl fills the life',
    gives: 'An energy bowl gives 6 points of life, all of it (src/experiments/bowl-try.ts: 2 → 6).',
    game: 'A bowl gives 2.',
  },
  {
    id: 'midair-jump',
    of: ['midair-jump'],
    name: 'Jump in midair',
    gives: 'A pressed in the air jumps again: Jackie climbs out of the top of the screen.',
    game: 'A jump is one jump.',
    clip: { cheats: ['midair-jump'], from: 1500, pads: [[12, 1], [14, 0], [12, 1], [80, 0]], show: [1500, 1600], poster: 1536, band: [0, 240], compare: true },
  },
  {
    id: 'hit-anywhere',
    of: ['hit-anywhere'],
    name: 'Hit anywhere',
    gives: 'Jackie punches stage 1’s boss from the floor, where the game counts no blow: with the code every punch lands and the boss falls (its life `$39` 9 → 0 by frame 11 900).',
    game: 'From there the punches do nothing: the boss keeps all 9.',
    clip: { cheats: ['hit-anywhere'], from: 11250, pads: taps(80), show: [11640, 12080], poster: 12060, band: [0, 240], compare: true },
  },
  {
    id: 'no-boss-life',
    of: ['no-boss-life'],
    name: 'Bosses without life',
    gives: 'The boss’s life reads 0: the first blow that lands beats stage 1’s boss, about 200 frames sooner.',
    game: 'The boss takes 9 blows.',
    clip: { cheats: ['no-boss-life'], from: 11250, pads: [[600, -1]], show: [11260, 11700], poster: 11660, band: [0, 240], compare: true },
  },
];

const GROUP_OF: Record<string, string> = {
  'stage-select': 'Stages',
  'no-boss-life': 'Stages',
  invincible: 'Jackie',
  'inf-health': 'Jackie',
  'less-damage': 'Jackie',
  'midair-jump': 'Jackie',
  'hit-anywhere': 'Jackie',
  'inf-special': 'Special moves and items',
  'special-9': 'Special moves and items',
  'frog-sky': 'Special moves and items',
  'orbs-3': 'Special moves and items',
  'bowl-6': 'Special moves and items',
};
const GROUPS = ['Stages', 'Jackie', 'Special moves and items', 'Other'];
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
  for (const [a, v] of c.poke ?? []) run.m.ram[a] = v;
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
