/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run,
 * the cheats on, the pads scripted — so a visitor sees at once what a code does.
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/bad-dudes)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps — small and sharp) with <id>.png, its poster (256 wide), and for the level starts a still
 * each. The clips go through the player's own Cheats (alien-3/src/play/cheats.ts) with the codes of
 * cheats.json: what is shown is what the codes do. Made as Terminator 2's (its src/hacks.ts).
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

const R = 128, A = 1;
/** A pad script: [frames, buttons] in turn (-1: the run's own pads for those frames). */
type Pads = [number, number][];
/** A blow (A; B jumps) every 16 frames. */
const taps = (frames: number, held = 0): Pads => Array.from({ length: Math.ceil(frames / 16) }, () => [[2, held | A], [14, held]] as Pads).flat();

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
  /** Shown against the game: the same frames twice, the game above, with the hack below. */
  compare?: boolean;
  /** Instead of `compare`: several runs, each its own cheats (the first, the game). */
  variants?: string[][];
  side?: boolean;
  /** Each run's name, written on its own part of the clip (a compare's: the game, with it). */
  labels?: string[];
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
  fceuxOnly?: string;
}

// Level 1, the camera at 1 280 from frame 1 500: the Dude left standing (no pads) is hit at 1 622,
// 1 695 and 1 768 (his last energy: a life lost, back at 1 870) — src/experiments/gg-try.ts.
const HACKS: Hack[] = [
  {
    id: 'start',
    of: ['start-2', 'start-3', 'start-4', 'start-5', 'start-6', 'start-7'],
    name: 'Start on any level',
    gives: 'A new game begins on the level you pick — the trucks, the sewers, the forest, the train, the cave or the base. The levels after it follow as in the game.',
    game: 'Always the city streets first, and every level in turn.',
  },
  {
    id: 'immortal',
    of: ['immortal'],
    name: 'Immortal',
    gives: 'The ninjas’ blows still knock the Dude back, but his energy bar never gets shorter.',
    game: 'Each blow takes a piece of the bar; when it is gone, a life goes with it.',
    clip: { cheats: ['immortal'], from: 1500, pads: [[300, 0]], show: [1600, 1790], poster: 1785, band: [96, 128], compare: true },
  },
  {
    id: 'lives',
    of: ['lives'],
    name: 'Lives never run out',
    gives: 'The Dude falls and is back with full energy, and the lives left (P at the bottom) stay as they were.',
    game: 'Each fall costs a life; with none left, the game asks for a continue.',
    clip: { cheats: ['lives'], from: 1500, pads: [[420, 0]], show: [1750, 1910], poster: 1900, band: [96, 128], compare: true },
  },
  {
    id: 'time',
    of: ['time'],
    name: 'The time stands still',
    gives: 'The clock at the bottom (TIME) never runs down: no level is ever lost to it.',
    game: 'Every level has its time — 40 to 80, a step about every five seconds; at zero the Dude falls.',
    clip: { cheats: ['time'], from: 1270, pads: [[120, -1]], show: [1280, 1370], poster: 1340, band: [201, 26], compare: true },
  },
  {
    id: 'weapon',
    of: ['nunchaku', 'knife'],
    name: 'A weapon from the start',
    gives: 'The Dude fights with the nunchaku or the knife from the first screen — one or the other.',
    game: 'Fists until a red ninja leaves a weapon; it is lost with a life.',
    clip: {
      cheats: [],
      from: 380,
      pads: [[4, R], ...taps(240)],
      show: [390, 620],
      poster: 433,
      band: [40, 66],
      variants: [['immortal'], ['immortal', 'nunchaku'], ['immortal', 'knife']],
      labels: ['fists, the game', 'the nunchaku', 'the knife'],
    },
    fceuxOnly: 'The game reads its weapon in six places, so FCEUX holds the cell instead of a Genie: Tools › Cheats… → Address 02A2, Value 01 (the nunchaku) or 02 (the knife).',
  },
  {
    id: 'one-blow',
    of: ['one-blow'],
    name: 'Every enemy falls to one blow',
    gives: 'The ninjas and the bosses alike: the first blow that lands brings them down.',
    game: 'A boss takes ten to fifteen blows — the forest’s armoured giant fifteen.',
    clip: { cheats: ['one-blow'], from: 18070, pads: [[200, -1]], show: [18076, 18220], poster: 18140, band: [64, 136], compare: true },
  },
];

/** The page's groups: the levels, the Dude's own, the enemies. */
const GROUP_OF: Record<string, string> = {
  start: 'Levels',
  immortal: 'The Bad Dude', lives: 'The Bad Dude', time: 'The Bad Dude', weapon: 'The Bad Dude',
  'one-blow': 'The enemies',
};
const GROUPS = ['Levels', 'The Bad Dude', 'The enemies', 'Other'];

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
  for (const [n, b] of c.pads) for (let i = 0; i < n; i++, f++) if (b >= 0) run.pads[f] = b;
  run.to(c.from);
  new Cheats(run.m as never).set(withNeeds(c.cheats).map((id) => byId.get(id)!));
  // CAMERA=1: the frames of the clip the camera moves on (`$0203:$0202`).
  const cam = () => run.m.ram[0x202] | (run.m.ram[0x203] << 8);
  let last = -1;
  const moved: number[] = [];
  for (let g = c.from + 1; g <= c.show[1]; g++) {
    run.to(g);
    if (g >= c.show[0]) {
      if (last >= 0 && cam() !== last) moved.push(g);
      last = cam();
      each(g, run.m.ppu.pixels.subarray(0, WIDTH * 240) as Uint32Array);
    }
  }
  if (process.env.CAMERA) console.log(`  [${c.cheats}] camera moves on ${moved.length} of ${c.show[1] - c.show[0]} frames${moved.length ? `: ${moved.slice(0, 10).join(' ')}${moved.length > 10 ? ' …' : ''}` : ''}`);
}

const rgb = (px: Uint32Array, scale: number, [top, lines]: [number, number], [left, cols]: [number, number] = [0, 256], stride = 256) => {
  const W = cols * scale, H = lines * scale, b = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = px[(top + ((y / scale) | 0)) * stride + left + ((x / scale) | 0)], o = (y * W + x) * 3;
    b[o] = (p >> 16) & 0xff, b[o + 1] = (p >> 8) & 0xff, b[o + 2] = p & 0xff;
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
    codes: cheats.map((c) => ({ id: c.id, name: c.name, ...(c.pick ? { pick: c.pick } : {}), ...(c.needs?.length ? { needs: c.needs } : {}), genie: c.genie ?? [], ...(c.ram ? { ram: c.ram.map((r) => `${String(r.address).replace('$', '')}:${r.value.toString(16).toUpperCase().padStart(2, '0')}`) } : {}) })),
    ...(h.fceuxOnly ? { fceuxOnly: h.fceuxOnly } : {}),
  };
  if (h.clip && (!only || only.includes(h.id))) {
    const c = h.clip;
    const scale = 2;
    const cols = c.cols?.[1] ?? 256, gap = 2;
    const runs = c.variants ?? (c.compare ? [c.cheats.filter((id) => !h.of.includes(id)), c.cheats] : [c.cheats]);
    const n = runs.length;
    const W = c.side ? n * cols + (n - 1) * gap : cols, H = c.side ? c.band[1] : n * c.band[1] + (n - 1) * gap;
    const ff = spawnSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W * scale}x${H * scale}`, '-r', '60', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', resolve(out, `${h.id}.mp4`),
    ], {
      input: (() => {
        const [left] = c.cols ?? [0, 256];
        const cut = (px: Uint32Array) => {
          const o = new Uint32Array(cols * c.band[1]);
          for (let y = 0; y < c.band[1]; y++) for (let x = 0; x < cols; x++) o[y * cols + x] = px[(c.band[0] + y) * 256 + left + x];
          return o;
        };
        const shots = runs.map((cheats) => {
          const list: Uint32Array[] = [];
          let poster = new Uint32Array(0);
          frames({ ...c, cheats }, (f, px) => {
            list.push(cut(px));
            if (f === c.poster) poster = cut(px);
          });
          return { list, poster };
        });
        const lay = (parts: Uint32Array[]) => {
          const o = new Uint32Array(W * H).fill(0x9090a0);
          parts.forEach((p, k) => {
            for (let y = 0; y < c.band[1]; y++) for (let x = 0; x < cols; x++) {
              const X = c.side ? k * (cols + gap) + x : x, Y = c.side ? y : k * (c.band[1] + gap) + y;
              o[Y * W + X] = p[y * cols + x];
            }
          });
          return o;
        };
        writeFileSync(resolve(out, `${h.id}.png`), encodePng(lay(shots.map((s) => s.poster)), W, H, 1));
        return Buffer.concat(shots[0].list.map((_, i) => rgb(lay(shots.map((s) => s.list[i])), scale, [0, H], [0, W], W)));
      })(),
      maxBuffer: 1 << 30,
    });
    if (ff.status) throw new Error(`ffmpeg: ${ff.stderr}`);
    console.log(`${h.id}: ${c.show[1] - c.show[0] + 1} frames`);
  }
  if (h.clip) {
    const c = h.clip, cols = c.cols?.[1] ?? 256, n = c.variants?.length ?? (c.compare ? 2 : 1);
    Object.assign(row, {
      clip: `${h.id}.mp4`,
      poster: `${h.id}.png`,
      width: c.side ? n * cols + (n - 1) * 2 : cols,
      height: c.side ? c.band[1] : n * c.band[1] + (n - 1) * 2,
      ...(c.caption ? { caption: c.caption } : {}),
      ...(n > 1 ? { panes: (c.labels ?? ['the game', 'with it']).map((label, k) => {
        const left = c.side ? (100 * k * (cols + 2)) / (n * cols + (n - 1) * 2) : 0, row = c.labelsBelow ? n - 1 - k : k;
        const at = c.side ? 0 : (100 * row * (c.band[1] + 2)) / (n * c.band[1] + (n - 1) * 2);
        return { label, left, ...(c.labelsBelow ? { bottom: at } : { top: at }) };
      }) } : {}),
    });
  }
  rows.push(row);
}

// Each level's start: a new game with its code, the run's Start (frame 282) and no pads after, 120
// frames after the level's time is set (src/experiments/start-try.ts).
const LEVEL_STILLS = [
  ['start-2', 'level 2 — the trucks'],
  ['start-3', 'level 3 — the sewers'],
  ['start-4', 'level 4 — the forest'],
  ['start-5', 'level 5 — the train'],
  ['start-6', 'level 6 — the cave'],
  ['start-7', 'level 7 — the base'],
] as const;
if (!only || only.includes('start')) {
  for (const [id] of LEVEL_STILLS) {
    frames({ cheats: [id], from: 270, pads: [[20, -1], [300, 0]], show: [484, 484], poster: 484, band: [0, 232] }, (_f, px) =>
      writeFileSync(resolve(out, `${id}.png`), encodePng(px.subarray(0, 232 * 256), 256, 232, 1)));
  }
}
Object.assign(rows.find((r) => r.id === 'start')!, { stills: LEVEL_STILLS.map(([id, label]) => ({ src: `${id}.png`, label, width: 256, height: 232 })) });

writeFileSync(resolve(out, 'hacks.json'), JSON.stringify({
  game: file.game,
  for: file.for,
  fceux: 'FCEUX: Tools › Cheats… → type a code into the Game Genie field → Add, for every code. For the USA cartridge.',
  hacks: [...rows].sort((p, q) => GROUPS.indexOf(String(p.group)) - GROUPS.indexOf(String(q.group))),
}, null, 1) + '\n');
console.log(`out: ${out}`);
