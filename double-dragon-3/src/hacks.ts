/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run (or
 * a mission started from the title), the cheats on, the pads scripted — so a visitor sees at once what
 * a code does (STATUS §8).
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/double-dragon-3)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps) with <id>.png, its poster; the mission starts as stills. The clips go through the player's
 * own Cheats (alien-3/src/play/cheats.ts) with the codes of cheats.json: what is shown is what the
 * codes do. Chip 'n Dale's src/hacks.ts is the model.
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
  /** For one FCEUX's Game Genie cannot do alone (a routine held in the console's RAM). */
  fceuxOnly?: string;
}

/** fm2Pads' bits (run.ts): R 128, L 64, D 32, U 16, Start 8, Select 4, B 2, A 1. */
const START = 8;
const SELECT = 4;
const A = 1;
const HACKS: Hack[] = [
  {
    id: 'start',
    of: Array.from({ length: 14 }, (_, i) => `area-${i + 1}`),
    name: 'Start in any area',
    gives: 'A new game begins in the area you pick: any of the fifteen, the bosses’ rooms among them — Chin’s, Ranzou’s, the throne room. China’s, Japan’s, Italy’s and Egypt’s first areas are hybrid’s codes; the others are ours, the same code with another area.',
    game: 'Always the dojo first, then America.',
  },
  {
    id: 'invincible',
    of: ['invincible', 'health-255'],
    name: 'Invincible',
    gives: 'The player’s energy never drops: the blows land and the bar stays full. Or start Billy and Jimmy with 255 energy for 84.',
    game: 'Each blow takes energy from the bar under the field.',
    // Billy stands still among the street's first enemies (no pad from frame 2 750): the game's $045D
    // 84 → 55 by frame 3 500, with it 84 (hack-try.ts).
    clip: { cheats: ['invincible'], from: 2750, pads: [[760, 0]], show: [2900, 3350], poster: 3300, band: [0, 240], compare: true },
  },
  {
    id: 'specials',
    of: ['specials', 'weapons-99'],
    name: 'Special weapons never run out',
    gives: 'The nunchuks, the iron claw and the shuriken are not spent: the count under the field stays. Or start with 99 of them for 5.',
    game: 'Five uses (twenty shuriken for Ranzou), then bare hands.',
    // The run's own nunchuks in the warehouse (frames 6 013-6 500: the game's 5 → 0).
    clip: { cheats: ['specials'], from: 5900, pads: [[700, -1]], show: [5990, 6520], poster: 6510, band: [0, 240], compare: true },
  },
  {
    id: 'enemies-die',
    of: ['enemies-die'],
    name: 'Enemies die by themselves',
    gives: 'The enemies fall soon after they come, with no blow.',
    game: 'Each enemy takes several blows.',
    // Billy stands still on the street (no pad from frame 2 750): the game's enemies stay, with it 8 fall
    // by frame 3 700, on 2 863 and 2 969
    // the first two (deaths-with.ts).
    clip: { cheats: ['enemies-die'], from: 2750, pads: [[400, 0]], show: [2800, 3010], poster: 2885, band: [0, 240], compare: true },
  },
  {
    id: 'all-characters',
    of: ['all-characters'],
    name: 'Every character from the start',
    gives: 'Jimmy, Ranzou and Chin are on the PLAYER SELECT screen (Select) from the first area: play any of them.',
    game: 'Billy alone until Chin joins at the end of China and Ranzou at the end of Japan; Jimmy is player 2’s.',
    // The codes change the game's start, so they are on from the power-on; the run's own pads to the
    // street, then Select there opens the PLAYER SELECT screen.
    clip: { cheats: ['all-characters'], from: 0, pads: [[2699, -1], [2, SELECT], [120, 0]], show: [2700, 2815], poster: 2810, band: [0, 240], compare: true },
  },
  {
    id: 'debug',
    of: ['debug'],
    name: 'The developers’ debug keys',
    gives: 'Keys the developers left in the cartridge answer in the pause: hold Start and press A to end the area, B to open every character. The code reaches them.',
    game: 'The keys are there but closed: a byte of the cartridge’s own header and a RAM cell must allow them first.',
    // Start on the street (the pause), Start held with A, Start again: the game goes on; with it the
    // area ends and the warehouse comes.
    clip: { cheats: ['debug'], from: 2995, pads: [[5, 0], [6, START], [1, START | A], [4, START], [8, 0], [2, START], [400, 0]], show: [2996, 3380], poster: 3370, band: [0, 240], compare: true },
  },
  {
    id: 'claw-forever',
    of: ['claw-forever'],
    name: 'Chin’s iron claw never runs out',
    gives: 'Chin keeps his five claws however many he throws.',
    game: 'Five, then bare hands.',
    fceuxOnly: 'A held RAM cell ($06E2 = 5), not a Game Genie code: FCEUX’s Cheats window (address 06E2, value 05) or the player here.',
    // The run's Chin spends his claws in Japan (frames 18 020-18 601: 5 → 0); the clip is the last three
    // (18 533, 18 585, 18 601), after Ranzou's words.
    clip: { cheats: ['claw-forever'], from: 17950, pads: [[700, -1]], show: [18470, 18630], poster: 18620, band: [0, 240], compare: true },
  },
];

/** The page's groups. */
const GROUP_OF: Record<string, string> = {
  start: 'Areas',
  invincible: 'The player',
  specials: 'The player',
  'all-characters': 'The player',
  'enemies-die': 'Enemies',
  'claw-forever': 'Lua scripts',
  debug: 'Other',
};
const GROUPS = ['Areas', 'The player', 'Enemies', 'Lua scripts', 'Other'];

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

/** Each area's start as its code begins it: the run's own presses to the game's start (frame 1 240), then nothing. */
const AREA_NAMES = ['', 'the street', 'the warehouse', 'China', 'Chin’s room', 'Japan', 'the house', 'Ranzou’s hall', 'Italy', 'the statues', 'Egypt', 'the pyramid', 'the torches', 'the golden statues', 'the throne room'];
const STILLS = Array.from({ length: 14 }, (_, i) => [`area-${i + 1}`, `${i + 1}: ${AREA_NAMES[i + 1]}`] as const);
const STILL_AT = Number(process.env.STILL_AT ?? 1500);
/** Area 6 started with no pad: Billy stands on the floor's spikes and the game is over by frame 1 500 (black, GAME OVER on 1 650): its still is taken on 1 275. */
const STILL_OF: Record<string, number> = { 'area-6': Number(process.env.STILL_6 ?? 1275) };
if (!only || only.includes('start')) {
  for (const [id] of STILLS.filter(([i]) => !process.env.ONLY_STILL || i === process.env.ONLY_STILL))
    frames({ cheats: [id], from: 0, pads: [[1240, -1], [900, 0]], show: [STILL_OF[id] ?? STILL_AT, STILL_OF[id] ?? STILL_AT], poster: STILL_OF[id] ?? STILL_AT, band: [0, 240] }, (_f, px) =>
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
