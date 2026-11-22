/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run, the
 * cheats on, the run's own pads (STATUS §9). After Double Dragon II's src/hacks.ts.
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir> [ids|none]   (e.g. ~/xrom/public/hacks/river-city-ransom)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps) with <id>.png, its poster; the districts' starts as stills. The clips go through the
 * player's own Cheats (alien-3/src/play/cheats.ts) with the codes of cheats.json.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { Cheats, type CheatFile } from '../../alien-3/src/play/cheats.ts';
import { Run } from './run.ts';
import { STARTS } from './hack-sets.ts';

const out = resolve(process.argv[2] ?? 'out/hacks');
mkdirSync(out, { recursive: true });
const file = JSON.parse(readFileSync('cheats.json', 'utf8')) as CheatFile;
const only = process.argv[3]?.split(',');

interface Clip {
  cheats: string[];
  /** The run's frame the cheats come on (0: from the power-on), and which frames are shown. */
  from: number;
  show: [number, number];
  poster: number;
  /** The lines shown, [first, count]. */
  band: [number, number];
  /** The game above and with the hack below, the same frames, a grey line between. */
  compare?: boolean;
  labels?: string[];
  caption?: string;
}

interface Hack {
  id: string;
  of: string[];
  name: string;
  gives: string;
  game: string;
  clip?: Clip;
}

const HACKS: Hack[] = [
  {
    id: 'start',
    of: STARTS.map(([id]) => `start-${id}`),
    name: 'Start in any part of town',
    gives: 'A new game begins in the district you pick: Grotto Mall, Waterfront Mall, Downtown, the warehouse, Flatirons Mall, the factory, Oak Hill Mall, Burb Village or River City High.',
    game: 'Always at Cross Town High.',
  },
  {
    id: 'free',
    of: ['free'],
    name: 'Free shopping',
    gives: 'Everything in every shop costs nothing: the money stays where it was.',
    game: 'The price is taken from the money.',
    // The run's one purchase: Boat Shoes for $37.95 at Happy Feet Shoes, the money taken on frame 8 095.
    clip: { cheats: ['free'], from: 8000, show: [8030, 8170], poster: 8150, band: [0, 240], compare: true },
  },
  {
    id: 'money',
    of: ['money-100', 'keep-money', 'coins-max'],
    name: 'Money',
    gives: 'Start with $100 more; keep every cent when you are beaten; or every beaten enemy pays the most.',
    game: '$20.00 to start; half the money gone at a defeat; each gang and boss pays its own amount.',
    // The shoe shop's money line, the code on from the power-on: after the Boat Shoes $0.30 in the game, $100.30 with it.
    clip: { cheats: ['money-100'], from: 0, show: [8030, 8170], poster: 8150, band: [0, 240], compare: true },
  },
  {
    id: 'stats',
    of: ['max-stats', 'double-stats'],
    name: 'Start strong',
    gives: 'Every fighting stat starts at 99, or doubled to 30, for 15.',
    game: 'Each stat starts at 15 and grows only with what you buy.',
  },
  {
    id: 'invincible',
    of: ['invincible'],
    name: 'Invincible',
    gives: 'Ryan takes the blows and keeps his stamina.',
    game: 'Each blow takes stamina; at 0 he is beaten and loses half his money.',
    // The run's fight with Turk on the Armstrong Thru-way: two blows take Ryan's stamina 40 → 19 → 0 (frames 6 207, 6 259).
    clip: { cheats: ['invincible'], from: 6100, show: [6170, 6300], poster: 6264, band: [0, 240], compare: true },
  },
];

const GROUP_OF: Record<string, string> = { start: 'Town', free: 'Money', money: 'Money', stats: 'Ryan', invincible: 'Ryan' };
const GROUPS = ['Town', 'Money', 'Ryan', 'Other'];

const byId = new Map(file.cheats.map((c) => [c.id, c]));

/** The frames of a clip: the run to `from`, the cheats on, the run's pads, the NES pictures. */
function frames(c: Clip, each: (f: number, px: Uint32Array) => void) {
  const run = new Run();
  run.to(c.from);
  new Cheats(run.m as never).set(c.cheats.map((id) => byId.get(id)!));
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
    needs: [],
    codes: cheats.map((c) => ({ id: c.id, name: c.name, ...(c.pick ? { pick: c.pick } : {}), genie: c.genie ?? [] })),
  };
  const c = h.clip;
  const gap = 2;
  const runs = c ? (c.compare ? [[], c.cheats] : [c.cheats]) : [];
  const n = runs.length;
  const W = 256;
  const H = c ? n * c.band[1] + (n - 1) * gap : 0;
  if (c && (!only || only.includes(h.id))) {
    const scale = 2;
    const cut = (px: Uint32Array) => px.slice(c.band[0] * 256, (c.band[0] + c.band[1]) * 256);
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
      parts.forEach((p, k) => o.set(p, k * (c.band[1] + gap) * W));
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
      // The names at each part's bottom left corner: the top shows the HUD ("RYAN", the money).
      ...(n > 1 ? { panes: (c.labels ?? ['the game', 'with it']).map((label, k) => ({ label, left: 0, bottom: (100 * (n - 1 - k) * (c.band[1] + gap)) / H })) } : {}),
    });
  rows.push(row);
}

/** Each district's start as its code begins it: the run's title presses, then the first frames of play. */
const STILL_AT = Number(process.env.STILL_AT ?? 560);
const stills = STARTS.map(([id, , place]) => ({ id: `start-${id}`, label: place.replace(/^the /, '') }));
if (!only || only.includes('start'))
  for (const s of stills)
    frames({ cheats: [s.id], from: 0, show: [STILL_AT, STILL_AT], poster: STILL_AT, band: [0, 240] }, (_f, px) =>
      writeFileSync(resolve(out, `${s.id}.png`), encodePng(px.subarray(0, 240 * 256), 256, 240, 1)),
    );
Object.assign(rows.find((r) => r.id === 'start')!, { stills: stills.map((s) => ({ src: `${s.id}.png`, label: s.label, width: 256, height: 240 })) });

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
