/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run (or
 * a stage started from the title), the cheats on, the pads scripted — so a visitor sees at once what
 * a code does (STATUS §10-§11).
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/chip-n-dale-s-rescue-rangers-2)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps) with <id>.png, its poster; the stage starts as stills. The clips go through the player's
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
import { startStage } from './experiments/stage-start.ts';
import { LEVELS } from './maps.ts';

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
  /** A stage (0-8) started from the title instead of the run (src/experiments/stage-start.ts). */
  stage?: number;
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

/** Stage 1 from the title (src/experiments/stage-start.ts): its first area loads on frame 376. */
const STAGE1 = 376;
const HACKS: Hack[] = [
  {
    id: 'start',
    of: ['stage-2', 'stage-3', 'stage-4', 'stage-5', 'stage-6', 'stage-7', 'stage-8', 'stage-9'],
    name: 'Start on any stage',
    gives: 'A new game begins with the stage you pick, its story scene first. The stages after it follow as in the game.',
    game: 'Always the diner first.',
  },
  {
    id: 'energy',
    of: ['energy'],
    name: 'Infinite hearts',
    gives: 'A hit never takes a heart away: Chip keeps all three.',
    game: 'Three hearts; each hit takes one, and with none left Chip loses a life.',
    // The run's own hit in the diner's kitchen, frame 1 211: the game drops to two hearts.
    clip: { cheats: ['energy'], from: 1150, pads: [[300, -1]], show: [1180, 1290], poster: 1240, band: [0, 240], compare: true, labelsBelow: true },
  },
  {
    id: 'invincible',
    of: ['invincible'],
    name: 'Invincible',
    gives: 'Hits do Chip no harm: he is not knocked back and keeps his hearts. A pit still takes a life.',
    game: 'A hit knocks him back and takes a heart.',
    clip: { cheats: ['invincible'], from: 1150, pads: [[300, -1]], show: [1180, 1290], poster: 1240, band: [0, 240], compare: true, labelsBelow: true },
  },
  {
    id: 'lives',
    of: ['lives'],
    name: 'Infinite lives',
    gives: 'A life lost is not counted, whether the hearts ran out or Chip fell.',
    game: 'Each life lost is one fewer; with none left the game asks to continue.',
  },
  {
    id: 'jump',
    of: ['high-jump', 'air-jump'],
    name: 'Higher jumps',
    gives: 'Jump twice as high: half the pull, 124 px for 67. Or jump again in mid-air with A.',
    game: 'One jump, 67 px, and no other till he lands.',
    // Stage 1's start: A held 24 frames, let go 6, held 24 again.
    clip: {
      cheats: [],
      stage: 0,
      from: STAGE1 + 40,
      pads: [[30, 0], [24, 1], [6, 0], [24, 1], [80, 0]],
      show: [STAGE1 + 60, STAGE1 + 150],
      poster: STAGE1 + 95,
      band: [0, 240],
      cols: [0, 96],
      variants: [[], ['high-jump'], ['air-jump']],
      side: true,
      labels: ['the game', 'high', 'mid-air'],
    },
  },
  {
    id: 'one-hit',
    of: ['one-hit'],
    name: 'One hit kills',
    gives: 'Every hit leaves nothing: an enemy or a boss falls at the first.',
    game: 'Bosses take several hits; stage 2’s boss falls on frame 9 341 of the run.',
    // Stage 2's boss in the run: with the codes it falls by frame 8 100.
    clip: { cheats: ['one-hit'], from: 7614, pads: [[900, -1]], show: [7900, 8160], poster: 8120, band: [0, 240], compare: true, labelsBelow: true },
  },
];

/** The page's groups: the stages, Chip's own, the rest. */
const GROUP_OF: Record<string, string> = {
  start: 'Stages',
  energy: 'Chip',
  invincible: 'Chip',
  lives: 'Chip',
  jump: 'Chip',
  'one-hit': 'Other',
};
const GROUPS = ['Stages', 'Chip', 'Other'];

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
 * stage started from the title (`stage`) has its pads from `from` on scripted.
 */
function frames(c: Clip, each: (f: number, px: Uint32Array) => void) {
  const run = c.stage !== undefined ? startStage(c.stage, false).run : new Run();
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

/** Each stage's start as its code begins it: the title's presses of the run, Start to pass the story scene, then nothing. */
const STAGE_STILLS = [2, 3, 4, 5, 6, 7, 8, 9].map((n) => [`stage-${n}`, `stage ${n}, ${LEVELS[n - 1].label.replace(/^Stage \d+ — /, '')}`, n - 1] as const);
if (!only || only.includes('start')) {
  for (const [id, , n] of STAGE_STILLS) {
    const s = startStage(n, false);
    s.run.to(s.play + 40);
    writeFileSync(resolve(out, `${id}.png`), encodePng(s.run.m.ppu.pixels.subarray(0, 240 * 256), 256, 240, 1));
  }
}
Object.assign(rows.find((r) => r.id === 'start')!, { stills: STAGE_STILLS.map(([id, label]) => ({ src: `${id}.png`, label, width: 256, height: 240 })) });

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
