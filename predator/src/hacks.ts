/**
 * The hacks for xrom.dev (its Hacks chapter), as Terminator 2's: cheats.json's cheats, each with what
 * it gives, what the game does without it, and a short clip of it at work — the headless NES from a
 * frame of the run, the cheats on through the player's own Cheats (alien-3/src/play/cheats.ts) with
 * cheats.json's codes, the pads the run's or scripted. A compare clip is the same frames twice, the
 * game above, the hack below; variants are one run each, one above the other.
 *   node --experimental-strip-types --no-warnings src/hacks.ts [dir] [ids|none]   (dir: out/hacks)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, ×2 by nearest pixels, no sound, 60 fps) with
 * <id>.png, its poster.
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
const file = JSON.parse(readFileSync(new URL('../cheats.json', import.meta.url), 'utf8')) as CheatFile;
const only = process.argv[3]?.split(',');

const R = 128, B = 2, A = 1;
/** A pad script: [frames, buttons] in turn; -1 keeps the run's own pads. */
type Pads = [number, number][];
const taps = (frames: number, button: number, held = 0): Pads => Array.from({ length: Math.ceil(frames / 12) }, () => [[2, held | button], [10, held]] as Pads).flat();

interface Clip {
  cheats: string[];
  from: number;
  pads: Pads;
  show: [number, number];
  poster: number;
  /** Lines shown, [first, count]. */
  band: [number, number];
  compare?: boolean;
  variants?: string[][];
  labels?: string[];
  caption?: string;
  /** RAM cells set at `from`, in every run alike (a scene the run never has, said in the caption). */
  ram?: Record<number, number>;
}
interface Hack { id: string; of: string[]; group: string; name: string; gives: string; game: string; clip?: Clip }

const FULL: [number, number] = [8, 224];
const HACKS: Hack[] = [
  {
    id: 'stage', of: file.cheats.filter((c) => c.pick === 'stage').map((c) => c.id), group: 'Stages',
    name: 'Start on any stage', gives: 'A new game starts on the stage picked, 2 to 30.',
    game: 'A new game starts on stage 1; the other stages are reached by playing (or the game’s warps).',
    clip: { cheats: ['stage-30'], from: 100, pads: [[400, -1]], show: [300, 470], poster: 420, band: FULL, compare: true, labels: ['the game', 'start on stage 30'] },
  },
  {
    id: 'no-big', of: ['no-big'], group: 'Stages', name: 'Skip the big mode stages',
    gives: 'The big mode card shows, then the next stage at once.', game: 'Six big mode arenas, fights with the big Predator.',
    clip: { cheats: ['no-big'], from: 7900, pads: [[400, -1]], show: [7950, 8250], poster: 8180, band: FULL, compare: true },
  },
  {
    id: 'lives', of: ['lives'], group: 'The hero', name: 'Infinite lives', gives: 'A life lost is not taken from the count (L-4 stays).',
    game: 'Four lives (L-4 in the status bar); a death takes one.',
    clip: { cheats: ['lives'], from: 600, ram: { 0xef: 0xec }, pads: [[360, 0]], show: [601, 960], poster: 900, band: FULL, compare: true, caption: 'Dutch put below the screen on stage 1 (a pit) to show it.' },
  },
  {
    id: 'pit', of: ['pit'], group: 'The hero', name: "Don't die in a pit", gives: 'A fall below the screen no longer kills.',
    game: 'Falling into a pit empties the LIFE bar: a life lost.',
    clip: { cheats: ['pit'], from: 600, ram: { 0xef: 0xec }, pads: [[360, 0]], show: [601, 960], poster: 700, band: FULL, compare: true, caption: 'Dutch put below the screen on stage 1 (a pit) to show it.' },
  },
  {
    id: 'health', of: ['health', 'health-ram'], group: 'The hero', name: 'Infinite health', gives: 'The LIFE bar never goes down.',
    game: 'Ten LIFE segments; each hit takes one, an empty bar a life.',
    clip: { cheats: [], from: 843, pads: [[260, -1]], show: [850, 1100], poster: 1000, band: FULL, variants: [[], ['health'], ['health-ram']], labels: ['the game', 'infinite health', 'LIFE held full (RAM)'] },
  },
  {
    id: 'invincible', of: ['invincible'], group: 'The hero', name: 'Invincible (most hits)', gives: 'Most hits do nothing; some still land.',
    game: 'Each hit takes a LIFE segment.',
    clip: { cheats: ['invincible'], from: 843, pads: [[220, -1]], show: [960, 1060], poster: 1000, band: FULL, compare: true, caption: 'The hit on frame 991 takes a segment from the game’s bar (8 → 7), none with the code.' },
  },
  {
    id: 'more-lives', of: ['more-lives'], group: 'The hero', name: 'Start with 8 lives', gives: 'A new game starts with 8 lives (L-8).',
    game: 'A new game starts with 4.', clip: { cheats: ['more-lives'], from: 100, pads: [[400, -1]], show: [300, 420], poster: 400, band: FULL, compare: true },
  },
  {
    id: 'jump', of: ['jump'], group: 'The hero', name: 'Mega jump', gives: 'Held A, a jump goes up to the top of the screen.', game: 'A jump of about 45 px, however long A is held.',
    clip: { cheats: ['jump'], from: 440, pads: [[40, A], [60, 0]], show: [441, 540], poster: 472, band: FULL, compare: true },
  },
  {
    id: 'walls', of: ['walls'], group: 'The hero', name: 'Walk through walls', gives: 'Walls stop Dutch no more.', game: 'Walls and steps stop him.',
    clip: { cheats: ['walls'], from: 400, pads: [[400, R]], show: [401, 800], poster: 800, band: FULL, compare: true },
  },
  {
    id: 'weapon', of: ['life-laser', 'life-mcgun', 'life-pine', 'laser-always'], group: 'Weapons', name: 'Every life with a weapon',
    gives: 'Each life starts with the MC.GUN, the PINE or the LASER (the status bar names it); "always the laser" also keeps boxes from taking it.',
    game: 'Each life starts with PUNCH, the bare fist; the boxes in the stages hold the weapons.',
    clip: { cheats: [], from: 1990, pads: [[60, -1], ...taps(120, B)], show: [2050, 2170], poster: 2120, band: FULL, variants: [[], ['life-mcgun'], ['life-pine'], ['life-laser']], labels: ['the game', 'MC.GUN', 'PINE', 'LASER'] },
  },
  {
    id: 'big-one-hit', of: ['big-one-hit', 'big-dies'], group: 'The Predators', name: 'The big Predator falls', gives: 'In big mode the big Predator dies at one hit, or by itself (RAM).',
    game: 'The big Predator takes many hits.',
    // On from before big mode 1 (7 963): the hit points are given when the big Predator comes.
    clip: { cheats: [], from: 7900, pads: [[3100, -1]], show: [10740, 10900], poster: 10830, band: FULL, variants: [[], ['big-one-hit'], ['big-dies']], labels: ['the game', 'one hit', 'dies by itself (RAM)'] },
  },
  // No clips for these two: the Predator at a stage's end is cloaked (no sprite to see), and with the
  // codes on the run's input no longer fits the fight (the final one fights on where the game has
  // ended). Their hit points at the spawn are measured instead (STATUS §10).
  {
    id: 'predator-one-hit', of: ['predator-one-hit'], group: 'The Predators', name: 'The Predator dies with one hit', gives: 'The cloaked Predator at the end of six stages has 1 hit point, not 15.',
    game: 'Fifteen hits.',
  },
  {
    id: 'final-one-hit', of: ['final-one-hit'], group: 'The Predators', name: 'The final Predator dies with one hit', gives: 'The last Predator, on stage 30, has 1 hit point, not 38.',
    game: 'Thirty-eight hits.',
  },
];

const byId = new Map(file.cheats.map((c) => [c.id, c]));
function frames(c: Clip, cheats: string[], each: (f: number, px: Uint32Array) => void) {
  const run = new Run();
  let f = c.from + 1;
  for (const [n, b] of c.pads) for (let i = 0; i < n; i++, f++) if (b >= 0) run.pads[f] = b;
  run.to(c.from);
  for (const [a, v] of Object.entries(c.ram ?? {})) run.m.ram[Number(a)] = v;
  new Cheats(run.m as never).set(cheats.map((id) => byId.get(id)!));
  for (let g = c.from + 1; g <= c.show[1]; g++) {
    run.to(g);
    if (g >= c.show[0]) each(g, run.m.ppu.pixels.subarray(0, WIDTH * 240) as Uint32Array);
  }
}
const rgb = (px: Uint32Array, scale: number, W: number, H: number) => {
  const b = Buffer.alloc(W * scale * H * scale * 3);
  for (let y = 0; y < H * scale; y++) for (let x = 0; x < W * scale; x++) {
    const p = px[((y / scale) | 0) * W + ((x / scale) | 0)], o = (y * W * scale + x) * 3;
    b[o] = (p >> 16) & 0xff, b[o + 1] = (p >> 8) & 0xff, b[o + 2] = p & 0xff;
  }
  return b;
};

const rows: Record<string, unknown>[] = [];
for (const h of HACKS) {
  const row: Record<string, unknown> = {
    id: h.id, group: h.group, name: h.name, gives: h.gives, game: h.game, needs: [] as string[],
    codes: h.of.map((id) => byId.get(id)!).map((c) => ({ id: c.id, name: c.name, ...(c.pick ? { pick: c.pick } : {}), genie: c.genie ?? [], ...(c.ram ? { ram: c.ram.map((r) => `${String(r.address).replace('$', '')}:${r.value.toString(16).toUpperCase().padStart(2, '0')}`) } : {}), ...(c.note ? { note: c.note } : {}) })),
  };
  const c = h.clip;
  if (c) {
    const runs = c.variants ?? (c.compare ? [[], c.cheats] : [c.cheats]);
    const n = runs.length, W = 256, gap = 2, H = n * c.band[1] + (n - 1) * gap;
    if (!only?.includes('none') && (!only || only.includes(h.id))) {
      const shots = runs.map((cheats) => {
        const list: Uint32Array[] = [];
        let poster = new Uint32Array(0);
        frames(c, cheats, (f, px) => {
          const cut = px.slice(c.band[0] * 256, (c.band[0] + c.band[1]) * 256);
          list.push(cut);
          if (f === c.poster) poster = cut;
        });
        return { list, poster };
      });
      const lay = (parts: Uint32Array[]) => {
        const o = new Uint32Array(W * H).fill(0x9090a0);
        parts.forEach((p, k) => o.set(p, k * (c.band[1] + gap) * W));
        return o;
      };
      writeFileSync(resolve(out, `${h.id}.png`), encodePng(lay(shots.map((s) => s.poster)), W, H, 1));
      const ff = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W * 2}x${H * 2}`, '-r', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', resolve(out, `${h.id}.mp4`)], {
        input: Buffer.concat(shots[0].list.map((_, i) => rgb(lay(shots.map((s) => s.list[i])), 2, W, H))),
        maxBuffer: 1 << 30,
      });
      if (ff.status) throw new Error(`ffmpeg: ${ff.stderr}`);
      console.log(`${h.id}: ${c.show[1] - c.show[0] + 1} frames, ${n} run(s)`);
    }
    Object.assign(row, {
      clip: `${h.id}.mp4`, poster: `${h.id}.png`, width: W, height: H,
      ...(c.caption ? { caption: c.caption } : {}),
      ...(n > 1 ? { panes: (c.labels ?? ['the game', 'with it']).map((label, k) => ({ label, left: 0, top: (100 * k * (c.band[1] + gap)) / H })) } : {}),
    });
  }
  rows.push(row);
}
writeFileSync(resolve(out, 'hacks.json'), JSON.stringify({ game: 'Predator', for: 'the USA cartridge', fceux: 'FCEUX: Tools › Cheats… → type a code into the Game Genie field → Add, for every code; a RAM one as address and value. For the USA cartridge.', source: 'disassembler/predator (STATUS §10)', groups: ['Stages', 'The hero', 'Weapons', 'The Predators'], hacks: rows }, null, 1) + '\n');
console.log(`${rows.length} hacks → ${resolve(out, 'hacks.json')}`);
