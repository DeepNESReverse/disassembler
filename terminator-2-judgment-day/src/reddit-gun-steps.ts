/**
 * GIFs for a Reddit post: level 1's gun, step by step. Each step is one GIF — the same moment of the
 * run twice: first with the codes so far (the problem), then with the step's codes added (the fix),
 * a white flash between and the codes written under the picture.
 *   node --experimental-strip-types --no-warnings src/reddit-gun-steps.ts <dir> [step,…]
 *   LOG=1 … prints level 1's enemies (kind, health, hit flags) as they change, no files.
 *
 * Out: <dir>/<n>-<id>.gif (and .mp4 beside it); with RAW=1 the bare frames in <dir>/raw instead.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { Cheats } from '../../alien-3/src/play/cheats.ts';
import { Run } from './run.ts';

const out = resolve(process.argv[2] ?? 'out/reddit-gun');
const only = process.argv[3]?.split(',');
mkdirSync(out, { recursive: true });

const R = 128, B = 2;
type Pads = [number, number][];
const taps = (frames: number, held = 0): Pads => Array.from({ length: Math.ceil(frames / 12) }, () => [[2, held | B], [10, held]] as Pads).flat();

const GUN = ['XXKPOIVZ', 'ZEKPXSOT', 'AENOVSUY', 'GGOPOTVK', 'PPOPXVUV', 'VPOPUTES', 'XXVOVZVZ', 'PEVONXOT'];
const FEEL = ['ZKSLOEZE', 'EOSLXAAP', 'VSVUXAVV', 'EVVUUAVV', 'GEVUKEOZ', 'AUVUSAAE', 'AVVUVAKZ'];
const KILL = ['AAUOULZA', 'GKVULEOX', 'ENVUGAAO', 'EUVUIAAZ', 'AAELLPZA'];
const BOSS = ['AEXTIOPZ', 'AEUVGOZA'];
const BIKER = ['SLELOZSX', 'ETELXZTV', 'GAELUXPZ', 'ZGELKXYO', 'EPELSZEI', 'GGELNZAX', 'YZEUEXTV', 'OLEUOZNK'];

interface Step {
  id: string;
  /** The codes on in both halves, and the ones the step adds for its second half. */
  before: string[];
  add: string[];
  /** The run's frame both halves start from, the pads from there, the frames shown of each half. */
  from: number;
  pads: Pads;
  show: [number, number];
  /** The second half's own frames when they differ (its fix may take longer to show). */
  showAfter?: [number, number];
  band: [number, number];
  cols?: [number, number];
}

/** Level 1's pads: a step right, then B tapped (as the Hacks chapter's level-1 clip). */
const L1: Pads = [[40, 64], [2, R], [6, 0], ...taps(400)];

const STEPS: Step[] = [
  { id: 'gun', before: [], add: GUN, from: 1800, pads: L1, show: [1830, 1930], band: [56, 160] },
  { id: 'feel', before: GUN, add: FEEL, from: 1800, pads: L1, show: [1830, 1930], showAfter: [1830, 1990], band: [56, 160] },
  { id: 'kill', before: [...GUN, ...FEEL], add: KILL, from: 1800, pads: L1, show: [1830, 1930], showAfter: [1830, 1955], band: [56, 160] },
  { id: 'boss', before: [...GUN, ...FEEL, ...KILL], add: BOSS, from: 8478, pads: [[3, R], ...taps(400)], show: [8500, 8600], showAfter: [8500, 8640], band: [56, 160] },
  { id: 'biker', before: [...GUN, ...FEEL, ...KILL], add: BIKER, from: 6690, pads: [[2, R], [34, 0], ...taps(24), [120, 0]], show: [6700, 6790], showAfter: [6700, 6790], band: [56, 160] },
];

/** The run from `from` with `codes` on: each frame's picture from `show[0]` to `show[1]`. */
function play(s: Step, codes: string[], show: [number, number], each: (f: number, px: Uint32Array, ram: Uint8Array) => void) {
  const run = new Run();
  let f = s.from;
  for (const [n, b] of s.pads) for (let i = 0; i < n; i++, f++) run.pads[f] = b;
  run.to(s.from);
  new Cheats(run.m as never).set([{ id: 'step', name: 'step', genie: codes }]);
  for (let g = s.from + 1; g <= show[1]; g++) {
    run.to(g);
    if (g >= show[0]) each(g, run.m.ppu.pixels.subarray(0, WIDTH * 240) as Uint32Array, run.m.ram);
  }
}

const KINDS: Record<number, string> = { 0x0b: 'thug', 0x0d: 'vest', 0x0a: 'motorbike', 0x24: 'boss', 0x08: 'dying' };

for (const [k, s] of STEPS.entries()) {
  if (only && !only.includes(s.id)) continue;
  const halves = [{ codes: s.before, show: s.show }, { codes: [...s.before, ...s.add], show: s.showAfter ?? s.show }];
  if (process.env.LOG) {
    for (const h of halves) {
      console.log(`== ${s.id} ${h.codes === s.before ? 'before' : 'after'}`);
      let last = '';
      play(s, h.codes, [s.from + 1, h.show[1]], (f, _px, ram) => {
        const parts: string[] = [];
        for (let x = 0; x < 0x20; x++) {
          const kind = ram[0x547 + x];
          if (KINDS[kind]) parts.push(`${x.toString(16)}:${KINDS[kind]} hp${ram[0x4e7 + x]}`);
        }
        const now = parts.join('  ');
        if (now !== last) console.log(f, now);
        last = now;
      });
    }
    continue;
  }
  const [left, cols] = s.cols ?? [0, 256];
  const [top, lines] = s.band;
  if (process.env.RAW) {
    // The NES's own pixels of both halves, for the workshop's scripts/reddit-genie-gif.mjs to draw the
    // Game Genie scene between them: RGB, 256 × lines a frame, 60 a second.
    const dir = resolve(out, 'raw');
    mkdirSync(dir, { recursive: true });
    const counts = halves.map((h, i) => {
      const list: Buffer[] = [];
      play(s, h.codes, h.show, (_f, px) => {
        const b = Buffer.alloc(256 * lines * 3);
        for (let y = 0; y < lines; y++) for (let x = 0; x < 256; x++) {
          const p = px[(top + y) * 256 + x], o = (y * 256 + x) * 3;
          b[o] = (p >> 16) & 0xff, b[o + 1] = (p >> 8) & 0xff, b[o + 2] = p & 0xff;
        }
        list.push(b);
      });
      writeFileSync(resolve(dir, `${k + 1}-${s.id}.${i ? 'after' : 'before'}.rgb`), Buffer.concat(list));
      return list.length;
    });
    writeFileSync(resolve(dir, `${k + 1}-${s.id}.json`), JSON.stringify({ id: s.id, step: k + 1, width: 256, lines, before: counts[0], after: counts[1], codes: s.add }));
    console.log(`${k + 1}-${s.id}: ${counts.join(' + ')} frames`);
    continue;
  }
  const scale = 2, W = cols * scale, H = lines * scale;
  const frames: Buffer[] = [];
  const cut = (px: Uint32Array) => {
    const b = Buffer.alloc(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = px[(top + ((y / scale) | 0)) * 256 + left + ((x / scale) | 0)], o = (y * W + x) * 3;
      b[o] = (p >> 16) & 0xff, b[o + 1] = (p >> 8) & 0xff, b[o + 2] = p & 0xff;
    }
    return b;
  };
  const firstLen: number[] = [];
  halves.forEach((h, i) => {
    let n = 0;
    play(s, h.codes, h.show, (_f, px) => { frames.push(cut(px)); n++; });
    firstLen.push(n);
    if (i === 0) for (let j = 0; j < 6; j++) frames.push(Buffer.alloc(W * H * 3, 0xff - j * 40));
  });
  const switchAt = (firstLen[0] + 6) / 60;
  const name = `${k + 1}-${s.id}`;
  const font = '/System/Library/Fonts/SFNSMono.ttf';
  const text = (t: string) => t.replace(/:/g, '\\:');
  const line = (codes: string[]) => codes.join(' ');
  const add = s.add.length > 4 ? [s.add.slice(0, Math.ceil(s.add.length / 2)), s.add.slice(Math.ceil(s.add.length / 2))] : [s.add];
  const pad = 70;
  const filters = [
    `pad=${W}:${H + pad}:0:0:color=0x101018`,
    `drawtext=fontfile=${font}:text='${text(s.before.length ? 'BEFORE' : 'NO CODES')}':fontcolor=0xb0b0b8:fontsize=22:x=16:y=${H + 22}:enable='lt(t,${switchAt})'`,
    `drawtext=fontfile=${font}:text='+':fontcolor=0x60e070:fontsize=26:x=16:y=${H + (add.length > 1 ? 20 : 22)}:enable='gte(t,${switchAt})'`,
    ...add.map((codes, i) => `drawtext=fontfile=${font}:text='${text(line(codes))}':fontcolor=0x60e070:fontsize=19:x=40:y=${H + (add.length > 1 ? 10 + i * 28 : 24)}:enable='gte(t,${switchAt})'`),
  ].join(',');
  const mp4 = resolve(out, `${name}.mp4`);
  const ff = spawnSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', '60', '-i', '-',
    '-vf', filters, '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', mp4,
  ], { input: Buffer.concat(frames), maxBuffer: 1 << 30 });
  if (ff.status) throw new Error(`ffmpeg: ${ff.stderr}`);
  const gif = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-vf',
    'fps=30,split[a][b];[a]palettegen=max_colors=64:stats_mode=full[p];[b][p]paletteuse=dither=none', resolve(out, `${name}.gif`)]);
  if (gif.status) throw new Error(`ffmpeg gif: ${gif.stderr}`);
  console.log(`${name}: ${frames.length} frames, ${(frames.length / 60).toFixed(1)} s, switch at ${switchAt.toFixed(2)} s`);
}
