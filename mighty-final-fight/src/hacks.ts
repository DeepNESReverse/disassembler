/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run (or
 * a game started from the title), the cheats on, the pads scripted — so a visitor sees at once what a
 * code does (STATUS §8).
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/mighty-final-fight)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps) with <id>.png, its poster; the round starts as stills. The clips go through the player's own
 * Cheats (alien-3/src/play/cheats.ts) with the codes of cheats.json: what is shown is what the codes do.
 * Double Dragon III's src/hacks.ts is the model.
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
  /** For one FCEUX's Game Genie cannot do alone (a held RAM cell). */
  fceuxOnly?: string;
}

/** fm2Pads' bits (run.ts): R 128, L 64, D 32, U 16, Start 8, Select 4, B 2, A 1. */
const B = 2;
const RIGHT = 128;
const HACKS: Hack[] = [
  {
    id: 'start',
    of: ['round-2', 'round-3', 'round-4', 'round-5'],
    name: 'Start on any round',
    gives: 'A new game begins in the round you pick: Riverside, Old Town, the Factory or the Bay Area (terpsfan101’s codes). The round’s card still says round 1: the code moves the place ($22), not the round’s number ($61).',
    game: 'Always the Slum first.',
  },
  {
    id: 'invincible',
    of: ['invincible', 'health'],
    name: 'Invincible',
    gives: 'The enemies’ blows do not reach Guy; or the energy bar never drops however many land.',
    game: 'Each blow takes energy from the bar under PLAYER.',
    // Guy walks right from frame 600 for 120 frames, then stands among round 1's first enemies
    // (stand-hit.ts: the game's energy drops from 829 and is gone by 1 435).
    clip: { cheats: ['invincible'], from: 600, pads: [[120, RIGHT], [1000, 0]], show: [800, 1460], poster: 1400, band: [0, 240], compare: true },
  },
  {
    id: 'one-hit',
    of: ['one-hit', 'guy-strong'],
    name: 'One hit kills',
    gives: 'An enemy falls to a single blow (nolberto82’s code); or Guy’s every blow takes 64 (Galoob’s).',
    game: 'Round 1’s thugs take several blows each.',
    // The run's own pads from frame 600: the game's enemies take three blows, with it one.
    clip: { cheats: ['one-hit'], from: 590, pads: [[700, -1]], show: [600, 1000], poster: 752, band: [0, 240], compare: true },
  },
  {
    id: 'special-at-once',
    of: ['special-at-once'],
    name: 'The special move from level 0',
    gives: 'Hold B and press forward: the character’s special move comes from the first level (ours). Guy’s is a flying kick.',
    game: 'Cody and Guy get it at level 3, Haggar at level 1; before that the same keys give a plain blow.',
    // Guy at level 0, frame 600: B held from 605, right pressed anew on 610 and held (hack-try.ts: the
    // game's state $0C, with it $27).
    clip: { cheats: ['special-at-once'], from: 600, pads: [[4, 0], [5, B], [80, B | RIGHT]], show: [602, 680], poster: 622, band: [0, 240], compare: true },
  },
  {
    id: 'level-per-blow',
    of: ['level-per-blow'],
    name: 'Every blow raises a level',
    gives: 'A blow that gives experience raises Guy a level, up to his last (ours): the LEVEL bar fills in round 1’s first street, the energy bar grows with it.',
    game: 'Guy needs 27, 45, 74, 122 and 210 experience for his five level-ups.',
    // The run's own pads from frame 600 (hack-try.ts: level 3 by 1 300, the game's 0).
    clip: { cheats: ['level-per-blow'], from: 600, pads: [[800, -1]], show: [610, 1300], poster: 1250, band: [0, 240], compare: true, labelsBelow: true },
  },
  {
    id: 'exp-20',
    of: ['exp-20'],
    name: 'Experience 20 a blow',
    gives: 'Every blow gives 20 experience (Galoob’s code).',
    game: 'A blow gives 2 to 6, by the blow (the table at $FC10).',
  },
  {
    id: 'special-free',
    of: ['special-free'],
    name: 'The special attack costs no energy',
    gives: 'A + B, the attack that clears the hero’s sides, no longer takes energy (terpsfan101’s code).',
    game: 'Each one takes 6 from the bar.',
  },
  {
    id: 'lives',
    of: ['lives'],
    name: 'Infinite lives',
    gives: 'A life lost is not counted: PL stays (Galoob’s code).',
    game: 'Five lives, then a continue.',
  },
  {
    id: 'hit-anywhere',
    of: ['hit-anywhere'],
    name: 'Hit anywhere',
    gives: 'Blows land on enemies above or below the hero’s line (nolberto82’s code).',
    game: 'An enemy must stand on the hero’s line to be hit.',
  },
  {
    id: 'max-level',
    of: ['max-level'],
    name: 'Maximum level',
    gives: 'The hero plays at level 5 from the start (VisitntX’s held cell).',
    game: 'Level 0 at the start.',
    fceuxOnly: 'A held RAM cell ($006B = 5), not a Game Genie code: FCEUX’s Cheats window (address 006B, value 05) or the player here.',
  },
];

/** The page's groups. */
const GROUP_OF: Record<string, string> = {
  start: 'Rounds',
  invincible: 'The hero',
  'special-at-once': 'The hero',
  'level-per-blow': 'The hero',
  'exp-20': 'The hero',
  'special-free': 'The hero',
  lives: 'The hero',
  'one-hit': 'Enemies',
  'hit-anywhere': 'Enemies',
  'max-level': 'Lua scripts',
};
const GROUPS = ['Rounds', 'The hero', 'Enemies', 'Lua scripts', 'Other'];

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
 * The frames of a clip: the run to `from`, the cheats on, the pads, the NES pictures. A pad of -1
 * keeps the run's own; a clip from the power-on (`from` 0) has the codes on before the game starts.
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

/** Each round's start as its code begins it: the run's own presses to the game's start, then nothing. */
const STILLS = [2, 3, 4, 5].map((n) => [`round-${n}`, `${n}: ${['', 'Slum', 'Riverside', 'Old Town', 'Factory', 'Bay Area'][n]}`] as const);
const STILL_AT = Number(process.env.STILL_AT ?? 640);
if (!only || only.includes('start')) {
  for (const [id] of STILLS)
    frames({ cheats: [id], from: 0, pads: [[500, -1], [400, 0]], show: [STILL_AT, STILL_AT], poster: STILL_AT, band: [0, 240] }, (_f, px) =>
      writeFileSync(resolve(out, `${id}.png`), encodePng(px.subarray(0, 240 * 256), 256, 240, 1)),
    );
}
Object.assign(rows.find((r) => r.id === 'start')!, { stills: STILLS.map(([id, label]) => ({ src: `${id}.png`, label, width: 256, height: 240 })) });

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
