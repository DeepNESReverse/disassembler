/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run, the
 * cheats on from there, the pads the run's or scripted — so a visitor sees at once what a code does
 * (STATUS §9-§10). Darkwing Duck's src/hacks.ts is the model.
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/double-dragon)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps) with <id>.png, its poster. The clips go through the player's
 * own Cheats (alien-3/src/play/cheats.ts) with the codes of cheats.json: what is shown is what the
 * codes do.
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

const B = 2;

const HACKS: Hack[] = [
  {
    id: 'energy',
    of: ['energy'],
    name: 'Infinite energy',
    gives: 'A blow still knocks Billy about, but his energy bar never gets shorter.',
    game: 'Every blow takes a piece of the bar; when it is gone, a life is lost.',
    // Mission 1's street, frame 1 000: Billy stands still among the gang (no presses), so they hit him.
    // The bar is the status bar's: only that band, so the two bars lie close (the game's $28 of $40 by
    // frame 1 900, known-try 48).
    clip: { cheats: ['energy'], from: 1000, pads: [[1000, 0]], show: [1100, 1900], poster: 1890, band: [200, 32], compare: true, labelsBelow: true },
  },
  {
    id: 'invincible',
    of: ['invincible'],
    name: 'Invincible',
    gives: 'The gang’s blows go through Billy: no knock-back, no energy lost.',
    game: 'Blows knock Billy back and down and take his energy.',
    clip: { cheats: ['invincible'], from: 1000, pads: [[600, 0]], show: [1100, 1500], poster: 1450, band: [0, 240], compare: true },
  },
  {
    id: 'lives',
    of: ['lives'],
    name: 'Infinite lives',
    gives: 'A life lost is not counted.',
    game: 'Three lives to begin with (the status bar shows the two in hand, P-2); each one lost is one fewer.',
  },
  {
    id: 'time',
    of: ['time'],
    name: 'Infinite time',
    gives: 'The clock in the status bar stays where it is.',
    game: 'The clock counts down from 199; at 0 Billy loses a life.',
    // The status bar on the run's own play in mission 1.
    clip: { cheats: ['time'], from: 1000, pads: [[400, -1]], show: [1000, 1330], poster: 1320, band: [200, 32], compare: true, labelsBelow: true },
  },
  {
    id: 'hearts',
    of: ['hearts-quick', 'heart-each-hit', 'hearts-7'],
    name: 'Hearts',
    gives: 'More hearts sooner, and with them Billy’s moves: hearts very quickly, a heart every hit, or all seven at once.',
    game: 'A heart every 1000 points of experience (a punch is worth 15, a kick 20); seven hearts at most.',
    // The run's own blows in mission 1: the game's one heart, the codes' rows of them.
    clip: {
      cheats: ['hearts-quick'],
      from: 1000,
      pads: [[600, -1]],
      show: [1000, 1560],
      poster: 1550,
      band: [200, 32],
      variants: [[], ['hearts-quick'], ['heart-each-hit'], ['hearts-7']],
      labels: ['the game', 'very quickly', 'every hit', 'seven'],
      labelsBelow: true,
    },
  },
  {
    id: 'higher-jump',
    of: ['higher-jump'],
    name: 'Higher jump',
    gives: 'A + B sends Billy higher.',
    game: 'The jump as the game has it.',
    clip: {
      cheats: ['higher-jump'],
      from: 1000,
      pads: [[6, 0], [4, A | B], [70, 0]],
      show: [1002, 1066],
      poster: 1024,
      band: [40, 160],
      compare: true,
      side: true,
      labels: ['the game', 'higher jump'],
    },
  },
  {
    id: 'mission',
    of: ['mission-2', 'mission-3', 'mission-4'],
    name: 'Start at mission 2, 3 or 4',
    gives: 'A new game begins at the mission picked, at its first area, with a full energy bar.',
    game: 'A new game begins at mission 1, the city.',
    // From power-on with the run's Start, then no presses: each code's mission after its card.
    clip: {
      cheats: ['mission-2'],
      from: 10,
      pads: [[20, -1], [1200, 0]],
      show: [1000, 1120],
      poster: 1060,
      band: [0, 240],
      variants: [['mission-2'], ['mission-3'], ['mission-4']],
      side: true,
      labels: ['mission 2', 'mission 3', 'mission 4'],
    },
  },
];

/** The page's groups. */
const GROUP_OF: Record<string, string> = {
  energy: 'Billy',
  invincible: 'Billy',
  lives: 'Billy',
  time: 'Billy',
  'higher-jump': 'Billy',
  hearts: 'Hearts',
  mission: 'Levels',
};
const GROUPS = ['Levels', 'Billy', 'Hearts', 'Other'];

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
 * The frames of a clip: the run to `from`, the cheats on, the pads, the NES pictures.
 */
function frames(c: Clip, each: (f: number, px: Uint32Array) => void) {
  const run = new Run();
  let f = c.from + 1;
  for (const [n, b] of c.pads) for (let i = 0; i < n; i++, f++) if (b >= 0) run.pads[f - 1] = b;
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
