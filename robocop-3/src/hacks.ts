/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run,
 * the cheats on, the pads scripted — so a visitor sees at once what a code does (STATUS §12).
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/robocop-3)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps) with <id>.png, its poster; the level starts as stills. The clips go through the player's
 * own Cheats (alien-3/src/play/cheats.ts) with the codes of cheats.json: what is shown is what the
 * codes do. Terminator 2's src/hacks.ts is the model.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { Cheats, type CheatFile } from '../../alien-3/src/play/cheats.ts';
import { Run, leaveOnFlag } from './run.ts';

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
    id: 'start',
    of: ['start-2', 'start-3', 'start-4', 'start-5'],
    name: 'Start on any level',
    gives: 'A new game begins on the level you pick — the factory, the jetpack’s flight, the tank or the last building. The levels after it follow as in the game.',
    game: 'Always the street first, and every level in turn.',
  },
  {
    id: 'immortal',
    of: ['immortal'],
    name: 'Immortal',
    gives: 'No hit takes efficiency from any part of him: the head, torso, arms and legs stay as they are.',
    game: 'Every hit takes efficiency from one part of him; when all four are down to nothing, RoboCop is finished.',
    // Level 1's gunmen in the windows: six hits in five seconds of the run.
    clip: { cheats: ['immortal'], from: 2420, pads: [[400, -1]], show: [2430, 2770], poster: 2750, band: [8, 216], compare: true, labelsBelow: true },
  },
  {
    id: 'weapons',
    of: ['weapons'],
    name: 'Both weapons at their best',
    gives: 'Every level starts with the gun at 3 WAY and the missiles at BANG, their best, as after two gold and two blue W.',
    game: 'Every level starts with the plain FIRE and MISSILE: each gold W raises the gun a step (RAPID, 3 WAY), each blue W the missiles (HOMING, BANG).',
    clip: { cheats: ['weapons'], from: 3700, pads: [[400, -1]], show: [3810, 3990], poster: 3900, band: [8, 216], compare: true, labelsBelow: true },
  },
  {
    id: 'ammo',
    of: ['ammo'],
    name: 'The weapons never run down',
    gives: 'Firing never costs a weapon its level: RAPID, 3 WAY, HOMING and BANG stay for good once picked up.',
    game: 'Each step up comes with its rounds — RAPID 200 shots, 3 WAY 100, HOMING 5 missiles, BANG 2 — and the last one drops the weapon a step.',
    clip: { cheats: ['ammo'], from: 6700, pads: [[200, -1]], show: [6760, 6880], poster: 6860, band: [8, 216], compare: true, labelsBelow: true },
  },
  {
    id: 'walk',
    of: ['walk-fast', 'walk-faster'],
    name: 'Walks faster',
    gives: 'Twice or three times as fast, on every level he walks, the camera keeping up — the game’s own step taken two or three times a frame, so walls and edges stop him as before.',
    game: 'RoboCop walks a slow 1 px a frame.',
    // Level 1's start, Right held: the camera stands until he reaches the screen's middle.
    clip: {
      cheats: [],
      from: 794,
      pads: [[200, 128]],
      show: [802, 880],
      poster: 846,
      band: [120, 112],
      variants: [[], ['walk-fast'], ['walk-faster']],
      labels: ['the game', '×2', '×3'],
    },
    fceuxOnly: 'Besides its four Genie codes it keeps a small routine in the console’s RAM, in cells the game never uses after the title: the Lua script does it; by hand, add its 25 or 28 address:value cheats too (Tools › Cheats). A Game Genie alone cannot do it.',
  },
  {
    id: 'jump',
    of: ['jump-high', 'jump-higher', 'jump-highest'],
    name: 'Jumps higher',
    gives: 'A higher jump, in three steps: 90, 119 or 152 px up — the second reaches the park’s ledge.',
    game: 'He jumps 65 px.',
    clip: {
      cheats: [],
      from: 1120,
      pads: [[2, A], [90, 0]],
      show: [1121, 1200],
      poster: 1150,
      band: [8, 224],
      cols: [96, 80],
      variants: [[], ['jump-high'], ['jump-higher'], ['jump-highest']],
      side: true,
      labels: ['the game', '×1.4', '×1.8', '×2.3'],
    },
  },
  {
    id: 'double-jump',
    of: ['double-jump'],
    name: 'Double jump',
    gives: 'Press A again in the air and he jumps once more, another 65 px up — once a jump, and not where it would take him over the top of the screen. Start still pauses.',
    game: 'One jump, 65 px, and no other till he is back on the ground.',
    // He stands at 1 120; A, then A again 20 frames on, near the top of the first jump.
    clip: {
      cheats: [],
      from: 1120,
      pads: [[2, A], [18, 0], [2, A], [120, 0]],
      show: [1121, 1250],
      poster: 1170,
      band: [8, 224],
      cols: [96, 80],
      variants: [[], ['double-jump']],
      side: true,
      labels: ['the game', 'double jump'],
    },
    fceuxOnly: 'Its 57 Game Genie codes write a small routine into empty bytes of the cartridge: FCEUX takes them all (Tools › Cheats), a Game Genie only three.',
  },
  {
    id: 'hit',
    of: ['hit-anywhere', 'hit-all'],
    name: 'Hit anywhere',
    gives: 'Every shot hits an enemy wherever it is on the screen — in a window, behind him, at the far edge; with the second code one shot hits them all.',
    game: 'A shot hits only what it flies into.',
    // Walking on from level 1's start, firing, immortal in both: with one shot hitting all, the
    // gunmen fall as they appear, 90-160 px off, one behind him (src/experiments/hit-try.ts: by
    // 1 110, 1 killed without, 5 with).
    clip: {
      cheats: ['immortal', 'hit-all'],
      from: 829,
      pads: [[2, 128], ...Array.from({ length: 80 }, (_, i): [number, number] => [4, i % 2 ? 128 : 130])],
      show: [830, 1110],
      poster: 953,
      band: [8, 216],
      compare: true,
      labelsBelow: true,
    },
  },
  {
    id: 'one-hit',
    of: ['one-hit'],
    name: 'One hit kills',
    gives: 'Any enemy his shot hits falls at once.',
    game: 'Most enemies take several hits.',
    // The run's own shots at level 1's first gunmen: each falls at its first hit, 28-32 frames
    // before the game's (848 for 876, 1 144 for 1 176; hit-try.ts).
    clip: { cheats: ['one-hit'], from: 800, pads: [[400, -1]], show: [835, 1190], poster: 860, band: [8, 216], compare: true, labelsBelow: true },
  },
  {
    id: 'fuel',
    of: ['fuel'],
    name: 'The jetpack’s fuel never runs out',
    gives: 'Hold A and RoboCop flies for as long as you like.',
    game: 'Three tanks of fuel, about four seconds each; when they are gone he falls, until a FUEL pickup fills them again.',
    // A held from level 3's start: the third tank runs out on 9 070.
    clip: { cheats: ['fuel'], from: 8300, pads: [[900, A]], show: [9020, 9160], poster: 9140, band: [8, 216], compare: true, labelsBelow: true },
  },
];

/** The page's groups: the levels, RoboCop's own, then each level's. */
const GROUP_OF: Record<string, string> = {
  start: 'Levels',
  immortal: 'RoboCop',
  weapons: 'RoboCop',
  ammo: 'RoboCop',
  jump: 'RoboCop',
  'double-jump': 'RoboCop',
  hit: 'RoboCop',
  'one-hit': 'RoboCop',
  fuel: 'Level 3 — the flight',
  // Keeps a routine in the console's RAM: FCEUX's Lua script (or its RAM cheats), not a Genie alone.
  walk: 'Lua scripts',
};
const GROUPS = ['Levels', 'RoboCop', 'Level 3 — the flight', 'Lua scripts', 'Other'];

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
 * The frames of a clip: the run to `from`, the cheats on, the pads, the NES pictures. Off the run the
 * status bar's wait may leave on the vblank flag as FCEUX's can (run.ts leaveOnFlag).
 */
function frames(c: Clip, each: (f: number, px: Uint32Array) => void) {
  const run = new Run();
  let f = c.from + 1;
  for (const [n, b] of c.pads) for (let i = 0; i < n; i++, f++) if (b >= 0) run.pads[f] = b;
  run.to(c.from);
  leaveOnFlag(run.m);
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

/** Each level's start as its code begins it: the title's own presses of the run, then nothing. */
const LEVEL_STILLS = [
  ['start-2', 'level 2 — the factory'],
  ['start-3', 'level 3 — the flight'],
  ['start-4', 'level 4 — the tank'],
  ['start-5', 'level 5 — the last building'],
] as const;
if (!only || only.includes('start')) {
  for (const [id] of LEVEL_STILLS)
    frames({ cheats: [id], from: 700, pads: [[95, -1], [600, 0]], show: [1300, 1300], poster: 1300, band: [0, 240] }, (_f, px) =>
      writeFileSync(resolve(out, `${id}.png`), encodePng(px.subarray(8 * 256, 232 * 256), 256, 224, 1)),
    );
}
Object.assign(rows.find((r) => r.id === 'start')!, { stills: LEVEL_STILLS.map(([id, label]) => ({ src: `${id}.png`, label, width: 256, height: 224 })) });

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
