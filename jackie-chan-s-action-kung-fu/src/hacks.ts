/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run (or
 * a new game started from the title), the cheats on, the pads scripted — so a visitor sees at once what
 * a code does (STATUS §10-§11).
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/tiny-toon-adventures)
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
const DOWN = 32;
const LEFT = 64;
const RIGHT = 128;
const HACKS: Hack[] = [
  {
    id: 'stage-select',
    of: ['stage-select'],
    name: 'Stage select',
    gives: 'Starting a game opens the cartridge’s STAGE SELECT screen (`$25` set to 1 on the title): Up and Down pick any of the 23 parts (`$53`), A starts there.',
    game: 'A new game starts at round 1, part 1.',
    // The run's title presses, then Down four times (part 4, round 1's boss) and A.
    clip: { cheats: ['stage-select'], from: 150, pads: [[286, -1], [64, 0], [1, DOWN], [19, 0], [1, DOWN], [19, 0], [1, DOWN], [19, 0], [1, DOWN], [40, 0], [1, A], [400, 0]], show: [480, 960], poster: 590, band: [0, 240] },
  },
  {
    id: 'start-clears',
    of: ['start-clears'],
    name: 'Start completes the part',
    gives: 'Pressing Start ends the part at once, as if Buster had reached its goal: the clear screen, then the next part.',
    game: 'Start pauses the game.',
    // Round 1's first part: Start pressed once on frame 1 003.
    clip: { cheats: ['start-clears'], from: 1000, pads: [[2, 0], [1, START], [200, 0]], show: [1000, 1260], poster: 1250, band: [0, 240], compare: true },
  },
  {
    id: 'invincible',
    of: ['invincible'],
    name: 'Invincibility',
    gives: 'Enemies touch Buster and nothing happens.',
    game: 'A touch knocks Buster back and costs the heart, or a life.',
    // Round 1's first part, walking right into the mice from frame 830 (the run's pads replaced).
    clip: { cheats: ['invincible'], from: 830, pads: [[300, RIGHT]], show: [880, 1010], poster: 960, band: [0, 240], compare: true },
  },
  {
    id: 'heart',
    of: ['heart'],
    name: 'Always the heart',
    gives: 'The heart (a hit taken for a life) is always there: a touch costs nothing.',
    game: 'Without a heart, the first touch costs a life.',
    clip: { cheats: ['heart'], from: 830, pads: [[400, RIGHT]], show: [880, 1140], poster: 1000, band: [0, 240], compare: true },
  },
  {
    id: 'mega-jump',
    of: ['mega-jump'],
    name: 'Mega jump',
    gives: 'Every jump goes higher.',
    game: 'The jump as the run has it.',
    clip: { cheats: ['mega-jump'], from: 1000, pads: [[200, -1]], show: [1000, 1070], poster: 1030, band: [0, 192], compare: true },
  },
  {
    id: 'lives',
    of: ['lives'],
    name: 'Infinite lives',
    gives: 'A life lost is not counted: the counter stays.',
    game: 'Each life lost takes one from the counter; with none left, the game is over.',
    // The same walk into the mice: Buster is hit, falls and starts again (frame ~1 125).
    clip: { cheats: ['lives'], from: 830, pads: [[500, RIGHT]], show: [1060, 1300], poster: 1290, band: [0, 240], compare: true },
  },
  {
    id: 'lives-9',
    of: ['lives-9'],
    name: 'Start with 9 lives',
    gives: 'A new game begins with 9 (the counter shows 8 more than the one in play).',
    game: 'A new game begins with 3.',
    clip: { cheats: ['lives-9'], from: 430, pads: [[300, -1]], show: [700, 830], poster: 820, band: [0, 240], compare: true },
  },
  {
    id: 'freeze-time',
    of: ['freeze-time'],
    name: 'The clock stands',
    gives: 'The time never runs down.',
    game: 'The clock counts a second every 60 frames; at 0 Buster is out.',
    clip: { cheats: ['freeze-time'], from: 1000, pads: [[400, -1]], show: [1000, 1300], poster: 1290, band: [192, 48], compare: true },
  },
  {
    id: 'hamton-each',
    of: ['hamton-each'],
    name: 'A life a carrot at Hamton’s',
    gives: 'In Hamton’s hidden house every carrot he counts off gives a life, as long as 30 or more are left (up to 9 lives).',
    game: 'Hamton counts the carrots off and gives a life for each 30. His house is a hidden alcove — round 1’s part 2, under a ledge of blocks — the run never goes in.',
    // From frame 2 720 Buster walks left into the alcove (frame 2 841) with 40 carrots set; the count
    // runs from 3 645.
    clip: { cheats: ['hamton-each'], from: 2720, pads: [[121, LEFT], [1200, 0]], poke: [[0x7e1, 40]], show: [3620, 3760], poster: 3750, band: [0, 240], compare: true },
  },
  {
    id: 'carrots-stay',
    of: ['carrots-stay'],
    name: 'Carrots stay',
    gives: 'A carrot is never taken: it stays where it is and counts again every time Buster touches it. Ours.',
    game: 'A carrot is taken once and counts once; 30 give a life.',
    clip: { cheats: ['carrots-stay'], from: 1040, pads: [[200, -1]], show: [1050, 1200], poster: 1190, band: [0, 240], compare: true },
  },
];

const GROUP_OF: Record<string, string> = {
  'stage-select': 'Stages',
  'start-clears': 'Stages',
  invincible: 'Buster and the partners',
  heart: 'Buster and the partners',
  'mega-jump': 'Buster and the partners',
  lives: 'Lives, time and carrots',
  'lives-9': 'Lives, time and carrots',
  'freeze-time': 'Lives, time and carrots',
  'carrots-stay': 'Lives, time and carrots',
  'hamton-each': 'Lives, time and carrots',
};
const GROUPS = ['Stages', 'Buster and the partners', 'Lives, time and carrots', 'Other'];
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
