/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run (or
 * a new game from power-on with the TAS's own presses), the cheats on, the pads scripted — so a
 * visitor sees at once what a code does (STATUS §8).
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/menace-beach)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps) with <id>.png, its poster. The clips go through the player's own Cheats
 * (alien-3/src/play/cheats.ts) with the codes of cheats.json: what is shown is what the codes do.
 * Tiny Toon Adventures' src/hacks.ts is the model; the run is short, so each clip replays it from
 * power-on.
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
  /** RAM cells written once when the clip starts (both runs). */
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

const A = 1;
const B = 2;
const SELECT = 4;
const RIGHT = 128;
/** Right held, A pressed 8 frames in every 16, for `n` frames: jumping on and on. */
const hops = (n: number): Pads => Array.from({ length: n / 8 }, (_, i) => [8, RIGHT | (i % 2 ? 0 : A)] as [number, number]);
const WORLDS = ['world-1', 'world-2', 'world-3', 'world-4', 'world-5', 'world-6', 'world-7', 'world-8', 'world-9', 'world-10', 'world-11', 'world-12', 'the-end', 'the-unused-room'].map((w) => `start-${w}`);

const HACKS: Hack[] = [
  {
    id: 'start-world',
    of: WORLDS,
    name: 'Start in any world',
    gives: 'A new game starts in the world of the code picked — any of the twelve, the end, or the unused room. Ours: the opening script names the area at `$9A23`.',
    game: 'A new game starts in world 1.',
    // From power-on with the TAS's presses (its Start on frame 36): the game, world 5, world 9.
    clip: { cheats: [], from: 0, pads: [[400, -1]], show: [140, 330], poster: 300, band: [0, 240], variants: [[], ['start-world-5'], ['start-world-9']], side: true, labels: ['the game', 'world 5', 'world 9'] },
  },
  {
    id: 'unused-room',
    of: ['start-the-unused-room'],
    name: 'The unused room',
    gives: 'A new game starts in a room the game never sends the hero to: eight blocks of sewer with skulls on the ledges and its own lives count. Ours: the start-in-any-world code naming area 23 (TCRF’s “first address to 17”).',
    game: 'The room is in the cartridge’s list of areas, past the end; nothing leads there.',
    clip: { cheats: ['start-the-unused-room'], from: 0, pads: [[400, -1]], show: [140, 330], poster: 320, band: [0, 240] },
  },
  {
    id: 'level-skip',
    of: ['level-skip'],
    name: 'B + Select skips the area',
    gives: 'Holding B and Select ends the area at once: on to the next world (or the cut scene before it).',
    game: 'B + Select does nothing.',
    // World 1 from frame 300: B + Select held for 60 frames, then nothing.
    clip: { cheats: ['level-skip'], from: 300, pads: [[60, B | SELECT], [400, 0]], show: [300, 560], poster: 540, band: [0, 240], compare: true },
  },
  {
    id: 'health',
    of: ['health', 'health-ram'],
    name: 'Infinite health',
    gives: 'A hit takes nothing from the hearts — even the fat man of world 3, who picks the hero up and carries him off, cannot end him.',
    game: 'Each hit takes a part of the three hearts; with none left, a life is lost.',
    // The TAS's world 3, where FCEUX's run is hit on 5 223 and loses a life on 5 334.
    clip: { cheats: ['health'], from: 5150, pads: [[400, -1]], show: [5200, 5400], poster: 5340, band: [0, 240], compare: true },
  },
  {
    id: 'midair-jump',
    of: ['midair-jump'],
    name: 'Jump in midair',
    gives: 'A pressed in the air lifts the hero again: he climbs as high as A is pressed.',
    game: 'One jump from the ground.',
    clip: { cheats: ['midair-jump'], from: 300, pads: hops(240), show: [300, 540], poster: 420, band: [0, 240], compare: true },
  },
  {
    id: 'lives',
    of: ['lives'],
    name: 'Infinite lives',
    gives: 'A life lost is not counted: the counter stays.',
    game: 'Each life lost takes one from the counter.',
    clip: { cheats: ['lives'], from: 5250, pads: [[200, -1]], show: [5320, 5430], poster: 5420, band: [0, 240], compare: true },
  },
  {
    id: 'one-hit-kill',
    of: ['one-hit-kill'],
    name: 'Enemies die on one hit',
    gives: 'With infinite health on: every enemy goes down on its first hit, and the hero is never hurt.',
    game: 'Tougher enemies take more than one hit. Alone (without infinite health) the codes make the hero die on his first hit too.',
  },
];

const GROUP_OF: Record<string, string> = {
  'start-world': 'Worlds',
  'unused-room': 'Worlds',
  'level-skip': 'Worlds',
  health: 'The hero',
  'midair-jump': 'The hero',
  'one-hit-kill': 'The hero',
  lives: 'The hero',
};
const GROUPS = ['Worlds', 'The hero', 'Other'];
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
  const run = new Run();
  run.to(c.from);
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
