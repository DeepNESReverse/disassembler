/**
 * The hacks for xrom.dev (its Hacks chapter), as Predator's: cheats.json's cheats, each with what it
 * gives, what the game does without it, and a short clip of it at work — the headless NES from a frame
 * of the run, the cheats on through the player's own Cheats (alien-3/src/play/cheats.ts) with
 * cheats.json's codes, the pads the run's or scripted. A compare clip is the same frames twice, the
 * game above, the hack below; variants are one run each, one above the other. The street select has
 * stills instead: a new game begun on each street by its code.
 *   node --experimental-strip-types --no-warnings src/hacks.ts [dir] [ids|none]   (dir: out/hacks)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, ×2 by nearest pixels, no sound, 60 fps) with
 * <id>.png, its poster; per street street-<area>.png.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { Cheats, type CheatFile } from '../../alien-3/src/play/cheats.ts';
import { Run } from '../libs/kit/src/run.ts';

const out = resolve(process.argv[2] ?? 'out/hacks');
mkdirSync(out, { recursive: true });
const file = JSON.parse(readFileSync(new URL('../cheats.json', import.meta.url), 'utf8')) as CheatFile;
const only = process.argv[3]?.split(',');

/** Movie frame f's buttons, or undefined for the run's own. */
type Pads = (f: number) => number | undefined;

interface Clip {
  from: number;
  pads?: Pads;
  show: [number, number];
  poster: number;
  /** Lines shown, [first, count]. */
  band: [number, number];
  /** One run per entry: the cheats on in it ([] the game). */
  runs: string[][];
  labels?: string[];
  caption?: string;
  /** RAM cells set at `from`, in every run alike (a scene the run never has, said in the caption). */
  ram?: Record<number, number>;
}
interface Hack { id: string; of: string[]; group: string; name: string; gives: string; game: string; clip?: Clip }

const BAND: [number, number] = [8, 228];
const HACKS: Hack[] = [
  {
    id: 'street', of: file.cheats.filter((c) => c.pick === 'street').map((c) => c.id), group: 'Streets',
    name: 'Start on any street', gives: 'A new game starts on the street picked: A, B or D STREET, or any of the six avenues.',
    game: 'A new game starts on C STREET; the other streets are reached through the city.',
  },
  {
    id: 'health', of: ['health'], group: 'The hero', name: 'Infinite health', gives: 'A hit takes nothing from HEALTH.',
    game: 'Each hit lowers HEALTH; at empty the hero falls and is captured.',
    clip: { from: 31150, show: [31190, 31870], poster: 31860, band: BAND, runs: [[], ['health']], caption: 'The Proto Cola factory, Buzz Saw Girl: the run’s own hits take the game’s HEALTH from $59 to $35; with the code it stays at $59.' },
  },
  {
    id: 'no-capture', of: ['no-capture'], group: 'The hero', name: 'Never captured', gives: 'At empty HEALTH the hero neither falls nor is taken away: he plays on.',
    game: 'At empty HEALTH the hero falls, the menu opens and the next hero takes over; the fallen one is captured.',
    clip: { from: 31150, ram: { 0xeb: 4 }, show: [31170, 31400], poster: 31300, band: BAND, runs: [[], ['no-capture']], caption: 'HEALTH put to 4 on frame 31 150 (the Proto Cola factory); the run’s hit on 31 205 empties it: the game swaps Buzz Saw Girl for Ms. Megawatt at once.' },
  },
  {
    id: 'power', of: ['power'], group: 'The hero', name: 'Infinite power', gives: 'A new game starts with the POWER gauge full, and a power takes nothing from it.',
    game: 'A new game has no POWER (no gauge, a power fails) until the power juice; each use of a power drains the gauge.',
    clip: { from: 17600, show: [17601, 17900], poster: 17890, band: BAND, runs: [[], ['power']], caption: 'The Mega Mall, Buzz Saw Girl’s powers as the run uses them: the game’s gauge FE → AE, the code’s stays full.' },
  },
  {
    id: 'one-hit', of: ['one-hit'], group: 'Enemies', name: 'Enemies go down at one hit', gives: 'Any hit destroys a street robot at once.',
    game: 'A hit as strong as the street’s toughness (3 on the first streets, up to 8) only knocks a robot down; a second hit while it lies there destroys it; a weaker hit does neither.',
    clip: { from: 10450, show: [10490, 10600], poster: 10524, band: BAND, runs: [[], ['one-hit']], caption: '1ST AVE: the run’s hit on 10 514 only knocks the robot down (it is finished on 10 623); with the code it is destroyed at once.' },
  },
  {
    id: 'clones', of: ['clones'], group: 'Enemies', name: 'Clones go down at one hit', gives: 'The heroes’ clones fall at the first hit.',
    game: 'The clones take 25, 30 or 35 hits (Monkey Kid’s, Toolbox’s, Buzz Saw Girl’s).',
    clip: { from: 28990, show: [29060, 29360], poster: 29300, band: BAND, runs: [[], ['clones']], caption: 'The Proto Cola factory: the run’s hits on a clone from 29 080 (ten by 29 344); with the code it falls at the first.' },
  },
  {
    id: 'time', of: ['time', 'time-seconds', 'time-minutes'], group: 'Time and money', name: 'Infinite time', gives: 'The clock in the status bar stops (or shows 99): the time never runs out.',
    game: 'The clock counts down; at the end TIMES UP, the hero is captured and the next one starts at 12:00.',
    clip: { from: 4300, ram: { 0x7fe: 0xff, 0x7ff: 0xf5 }, show: [4301, 4560], poster: 4520, band: BAND, runs: [[], ['time'], ['time-seconds']], labels: ['the game', 'Ugetab’s code', '$07FF held'], caption: 'The clock put at its last seconds on frame 4 300 (5TH AVE) to show it.' },
  },
  {
    id: 'money', of: ['money'], group: 'Time and money', name: 'Infinite money', gives: 'CASH 1275.00, all the time: the mall’s shops sell to you.',
    game: 'CASH comes from the items picked up: 20.00 when the run opens the menu on frame 12 656.',
    clip: { from: 12650, pads: (f) => (f > 12656 ? 0 : undefined), show: [12740, 12820], poster: 12810, band: BAND, runs: [[], ['money']], caption: 'The menu the run opens on frame 12 656, left open (no buttons) so that it shows.' },
  },
];
const STREET_STILLS = file.cheats.filter((c) => c.pick === 'street');

const byId = new Map(file.cheats.map((c) => [c.id, c]));
function frames(c: Pick<Clip, 'from' | 'pads' | 'ram' | 'show'>, cheats: string[], each: (f: number, px: Uint32Array) => void) {
  const run = new Run();
  run.to(c.from);
  run.m.patched = true; // scripted pads and pokes: never cache these states
  if (c.pads) for (let f = c.from + 1; f <= c.show[1]; f++) { const b = c.pads(f); if (b !== undefined) run.pads[f - 1] = b; }
  for (const [a, v] of Object.entries(c.ram ?? {})) run.m.ram[Number(a)] = v;
  new Cheats(run.m as never).set(cheats.map((id) => byId.get(id)!));
  for (let g = c.from + 1; g <= c.show[1]; g++) {
    run.to(g);
    if (g >= c.show[0]) each(g, run.m.ppu.pixels.subarray(0, 256 * 240) as Uint32Array);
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
  const want = !only?.includes('none') && (!only || only.includes(h.id));
  if (c) {
    const n = c.runs.length, W = 256, gap = 2, H = n * c.band[1] + (n - 1) * gap;
    if (want) {
      const shots = c.runs.map((cheats) => {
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
  } else if (h.id === 'street') {
    // A new game from frame 600 with the street's codes, on frame 900 (the hero walked in; street-select.ts).
    if (want)
      for (const s of STREET_STILLS)
        frames({ from: 600, show: [900, 900] }, [s.id], (_f, px) => writeFileSync(resolve(out, `${s.id}.png`), encodePng(px.subarray(8 * 256, 232 * 256), 256, 224, 1)));
    Object.assign(row, { stills: STREET_STILLS.map((s) => ({ src: `${s.id}.png`, label: s.name.replace('Start on ', ''), width: 256, height: 224 })) });
  }
  rows.push(row);
}
writeFileSync(resolve(out, 'hacks.json'), JSON.stringify({ game: 'Defenders of Dynatron City', for: 'the USA cartridge', fceux: 'FCEUX: Tools › Cheats… → type a code into the Game Genie field → Add, for every code; a RAM one as address and value. For the USA cartridge.', source: 'disassembler/defenders-of-dynatron-city (STATUS §6)', groups: ['Streets', 'The hero', 'Enemies', 'Time and money'], hacks: rows }, null, 1) + '\n');
console.log(`${rows.length} hacks → ${resolve(out, 'hacks.json')}`);
