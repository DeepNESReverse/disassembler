/**
 * The hacks for xrom.dev (its Hacks chapter), as Predator's: cheats.json's cheats, each with what it
 * gives, what the game does without it, and a short clip of it at work — the headless NES from a frame
 * of the run, the codes put on there (Genie codes on the machine's reads, RAM ones held), the pads the
 * run's or scripted. A compare clip is the same frames twice, the game above, the hack below; variants
 * are one run each, one above the other.
 *   node --experimental-strip-types --no-warnings src/hacks.ts [dir] [ids|none]   (dir: out/hacks)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, ×2 by nearest pixels, no sound, 60 fps) with
 * <id>.png, its poster.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { decode, gameGenie } from '../libs/kit/src/game-genie.ts';
import { Run } from '../libs/kit/src/run.ts';

interface Cheat { id: string; name: string; note?: string; genie?: string[]; ram?: { address: string; value: number }[]; pick?: string; group?: string }
const file = JSON.parse(readFileSync(new URL('../cheats.json', import.meta.url), 'utf8')) as { cheats: Cheat[] };
const out = resolve(process.argv[2] ?? 'out/hacks');
mkdirSync(out, { recursive: true });
const only = process.argv[3]?.split(',');

const START = 8;
/** A pad script: [frames, buttons] in turn; -1 keeps the run's own pads. */
type Pads = [number, number][];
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
interface Hack { id: string; of: string[]; group: string; name: string; gives: string; game: string; clip?: Clip; note?: string }

const FULL: [number, number] = [0, 240];
const HACKS: Hack[] = [
  {
    id: 'start', of: file.cheats.filter((c) => c.pick === 'start').map((c) => c.id), group: 'Parts',
    name: 'Start on any part', gives: 'A new game starts on the part picked: the sewers and ruins of 2029, Los Angeles, the chase, the police station, the factory.',
    game: 'A new game starts in the sewer of 2029.',
    clip: { cheats: ['start-13'], from: 0, pads: [[1149, 0], [5, START], [345, 0], [5, START], [900, 0]], show: [1600, 1840], poster: 1760, band: FULL, compare: true, labels: ['the game', 'start: the police station'], caption: 'Power on, Start on the title, Start on the story text: the same presses in both.' },
  },
  {
    id: 'skip', of: ['skip'], group: 'Parts', name: 'Start skips the part', gives: 'Start pressed in play ends the part: the next one comes.',
    game: 'Start pauses the game.',
    clip: { cheats: ['skip'], from: 1490, pads: [[4, START], [300, -1]], show: [1491, 1790], poster: 1700, band: FULL, compare: true },
  },
  {
    id: 'health', of: ['health', 'health-ram'], group: 'The hero', name: 'Infinite health', gives: 'The health bar never goes down.',
    game: 'A hit takes an eighth of the health bar.',
    clip: { cheats: [], from: 2150, pads: [[200, -1]], show: [2160, 2300], poster: 2200, band: FULL, variants: [[], ['health'], ['health-ram']], labels: ['the game', 'infinite health', 'health held (RAM)'] },
  },
  {
    id: 'invincible', of: ['invincible'], group: 'The hero', name: 'Invincibility', gives: 'Hits do nothing.', game: 'A hit takes an eighth of the health bar.',
    clip: { cheats: ['invincible'], from: 2150, pads: [[200, -1]], show: [2160, 2300], poster: 2200, band: FULL, compare: true },
  },
  {
    id: 'lives', of: ['lives', 'lives-ram'], group: 'The hero', name: 'Infinite lives', gives: 'A death takes no life from the count.',
    game: 'A death takes a life; none left, the game is over.',
    clip: { cheats: [], from: 2170, ram: { 0x701: 0x05 }, pads: [[400, -1]], show: [2171, 2470], poster: 2450, band: FULL, variants: [[], ['lives'], ['lives-ram']], labels: ['the game', 'infinite lives', 'lives held (RAM)'], caption: 'The hero left with almost no health at frame 2 170 so the next hit kills him.' },
  },
  {
    id: 'pits', of: ['pits'], group: 'The hero', name: "Pits don't kill", gives: 'A fall below the screen leaves the hero alive, the health bar nearly full, instead of killing him.',
    game: 'Falling below the screen kills.',
    clip: { cheats: ['pits'], from: 2100, ram: { 0x671: 0xea, 0x5e6: 0xea }, pads: [[200, -1]], show: [2101, 2280], poster: 2200, band: FULL, compare: true, caption: 'The hero put below the screen at frame 2 100 to show it.' },
  },
  {
    id: 'grenades', of: ['grenades', 'grenades-ram'], group: 'Weapons', name: 'Infinite grenades', gives: 'Throwing one takes none from the count.',
    game: 'Eight grenades at the start; each throw takes one.',
    clip: { cheats: [], from: 780, pads: [[300, -1]], show: [790, 1020], poster: 1000, band: FULL, variants: [[], ['grenades'], ['grenades-ram']], labels: ['the game', 'infinite grenades', '99 held (RAM)'] },
  },
  {
    id: 'weapons', of: ['weapons'], group: 'Weapons', name: 'Start with all weapons', gives: 'Each life starts with the weapon number $0526 at 5, not 2 (the code sets it; what 5 changes did not show on the run, so there is no clip).',
    game: 'A life starts with the weapon number 2 while there are grenades, 1 once they are gone.',
  },
  {
    id: 'one-hit', of: ['one-hit'], group: 'Enemies', name: 'One hit kills', gives: 'A punch, a kick or a shot kills anyone at once: the police fall at the first blow.',
    game: 'A policeman takes four punches.',
    clip: { cheats: ['one-hit'], from: 7290, pads: [[200, -1]], show: [7295, 7440], poster: 7330, band: FULL, compare: true },
  },
];

const byId = new Map(file.cheats.map((c) => [c.id, c]));
function frames(c: Clip, cheats: string[], each: (f: number, px: Uint32Array) => void) {
  const run = new Run();
  let f = c.from + 1;
  for (const [n, b] of c.pads) for (let i = 0; i < n; i++, f++) if (b >= 0) run.pads[f] = b;
  run.to(c.from);
  for (const [a, v] of Object.entries(c.ram ?? {})) run.m.ram[Number(a)] = v;
  const on = cheats.map((id) => byId.get(id)!);
  const genie = on.flatMap((x) => x.genie ?? []).map(decode);
  if (genie.length) gameGenie(run.m, genie);
  for (const x of on) for (const r of x.ram ?? []) run.m.pins.set(parseInt(r.address.replace('$', ''), 16), r.value);
  for (let g = c.from + 1; g <= c.show[1]; g++) {
    run.to(g, { replay: true });
    if (g >= c.show[0]) each(g, run.m.ppu.pixels.subarray(0, 256 * 240) as Uint32Array);
  }
}
const rgb = (px: Uint32Array, scale: number, W: number, H: number) => {
  const b = Buffer.alloc(W * scale * H * scale * 3);
  for (let y = 0; y < H * scale; y++)
    for (let x = 0; x < W * scale; x++) {
      const p = px[((y / scale) | 0) * W + ((x / scale) | 0)], o = (y * W * scale + x) * 3;
      (b[o] = (p >> 16) & 0xff), (b[o + 1] = (p >> 8) & 0xff), (b[o + 2] = p & 0xff);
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
writeFileSync(
  resolve(out, 'hacks.json'),
  JSON.stringify({ game: 'The Terminator', for: 'the USA/Europe cartridge', fceux: 'FCEUX: Tools › Cheats… → type a code into the Game Genie field → Add, for every code; a RAM one as address and value. For the USA/Europe cartridge.', source: 'disassembler/terminator-the (STATUS §6; the known codes from GameHacking.org, fceux/KNOWN-CODES.md)', groups: ['Parts', 'The hero', 'Weapons', 'Enemies'], hacks: rows }, null, 1) + '\n',
);
console.log(`${rows.length} hacks → ${resolve(out, 'hacks.json')}`);
