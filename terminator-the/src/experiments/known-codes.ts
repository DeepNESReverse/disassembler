/**
 * The known codes (fceux/KNOWN-CODES.md: GameHacking.org's page of this cartridge, CRC32 6272C549)
 * tried headless on the TAS, each against the game without it (STATUS §6):
 *   node --experimental-strip-types --no-warnings src/experiments/known-codes.ts
 * The codes go on a few frames before what they change; RAM codes are held cells (pins).
 */
import { Run } from '../../libs/kit/src/run.ts';
import { decode, gameGenie } from '../../libs/kit/src/game-genie.ts';

const A = 1, START = 8;
interface Try { genie?: string[]; ram?: [number, number][] }
/** A run from `from` with the code (or without), `set` RAM poked at `from`, pads from `from + 1`. */
function play(t: Try | null, from: number, to: number, opts: { set?: [number, number][]; pads?: [number, number][]; each?: (r: Run, f: number) => void } = {}) {
  const run = new Run();
  run.to(from);
  if (t?.genie) gameGenie(run.m, t.genie.map(decode));
  for (const [a, v] of t?.ram ?? []) run.m.pins.set(a, v);
  for (const [a, v] of opts.set ?? []) run.m.ram[a] = v;
  if (opts.pads) {
    let f = from + 1;
    for (const [n, b] of opts.pads) for (let i = 0; i < n; i++) run.pads[f++] = b;
  }
  for (let f = from + 1; f <= to; f++) {
    run.to(f, { replay: true });
    opts.each?.(run, f);
  }
  return run;
}
const hex = (v: number) => v.toString(16).padStart(2, '0');
const hearts = (r: Run) => {
  const v = (r.m.ppu as unknown as { vram: Uint8Array }).vram;
  return Array.from({ length: 8 }, (_, k) => (v[2 * 32 + 10 + k] === 0x2a ? '♥' : v[2 * 32 + 10 + k] === 0x0d ? '·' : '?')).join('');
};
const both = (name: string, t: Try, f: (t: Try | null) => string) => console.log(`${name}\n  without: ${f(null)}\n  with:    ${f(t)}`);

// Health: the TAS's first hit at 2 178 (a hit takes $10 of $0701, a heart of the status bar: $7F → $6F).
for (const [name, t] of [
  ['Infinite Health SXNLNESE', { genie: ['SXNLNESE'] }],
  ['Infinite Health 0701:6F', { ram: [[0x701, 0x6f]] }],
  ['Infinite Energy 0701:7F', { ram: [[0x701, 0x7f]] }],
  ['Invincibility ATKSZPIA KGKSAOOU APEVAYEI', { genie: ['ATKSZPIA', 'KGKSAOOU', 'APEVAYEI'] }],
] as [string, Try][])
  both(name, t, (c) => {
    // The lowest health the game reads (a held cell answers the reads: pins), and the hearts then.
    let low = 255, shown = '';
    play(c, 2100, 2400, {
      each: (q) => {
        const h = q.m.pins.get(0x701) ?? q.m.ram[0x701];
        if (h < low) (low = h), (shown = '');
        if (h === low && !shown) shown = hearts(q);
      },
    });
    return `lowest $0701 ${hex(low)}, hearts then ${shown || hearts(play(c, 2100, 2101))}`;
  });

// Grenades: $055B (8 at the start; DEC at $F0E5 for each one thrown).
for (const [name, t] of [
  ['Infinite Grenades SXVYIEVK', { genie: ['SXVYIEVK'] }],
  ['Infinite Grenades 055B:63', { ram: [[0x55b, 0x63]] }],
  ['Infinite Bombs 055B:08', { ram: [[0x55b, 0x08]] }],
] as [string, Try][])
  both(name, t, (c) => {
    let low = 255;
    const r = play(c, 100, 4000, { each: (q) => (low = Math.min(low, q.m.ram[0x55b])) });
    return `$055B lowest ${low}, at 4000 ${r.m.ram[0x55b]}`;
  });

// Lives: $0532, DEC at $8024 when a life is lost. The hero made weak at 2 170 ($0701 = $05): the
// TAS's hit at 2 178 kills him.
for (const [name, t] of [
  ['Infinite Lives SZXAGEVK', { genie: ['SZXAGEVK'] }],
  ['Infinite Lives 0532:1B', { ram: [[0x532, 0x1b]] }],
] as [string, Try][])
  both(name, t, (c) => {
    const lives: number[] = [];
    const r = play(c, 2170, 2700, { set: [[0x701, 0x05]], each: (q, f) => f % 100 === 0 && lives.push(q.m.ram[0x532]) });
    return `$0532 every 100 frames ${lives.join(' ')}, $0701 ${hex(r.m.ram[0x701])}`;
  });

// Pits: below y $E9 ($F733) the health is set to $FF (dead); the code makes it $7C.
both('Falling Down Pits Won\'t Kill You GYUNLNNN', { genie: ['GYUNLNNN'] }, (c) => {
  const seen: string[] = [];
  play(c, 2100, 2160, { set: [[0x671, 0xea], [0x5e6, 0xea]], each: (q, f) => f <= 2104 && seen.push(hex(q.m.ram[0x701])) });
  return `$0701 frames 2101-2104 ${seen.join(' ')}`;
});

// Weapons: $0526 set at a life's start ($B48E: 2 with grenades, 1 without; the code makes it 5).
both('Start With All Weapons IEOLGGZA', { genie: ['IEOLGGZA'] }, (c) => {
  const r = play(c, 0, 1200);
  return `frame 1200 $0526 ${hex(r.m.ram[0x526])}`;
});

// Jump in midair: A pressed again in the air ($DF74, $06C5 & 3). The hero's y (lowest = highest up)
// over A, A, A pressed 8 frames each, 12 apart, from a frame he stands (the street of 1984: in the
// sewers of 2029 he crawls).
const FROM = Number(process.env.JUMP_FROM ?? 7000);
both(`Jump in Midair AANSEYLA (from ${FROM})`, { genie: ['AANSEYLA'] }, (c) => {
  let top = 255;
  const ys: number[] = [];
  play(c, FROM, FROM + 90, {
    pads: [[8, A], [12, 0], [8, A], [12, 0], [8, A], [42, 0]],
    each: (q, f) => ((top = Math.min(top, q.m.ram[0x671])), f % 10 === 0 && ys.push(q.m.ram[0x671])),
  });
  return `y every 10 frames ${ys.join(' ')}, highest ${top}`;
});

// Skip the stage: Start pressed in play ($8151, $81C3; normally it pauses).
const SKIP = Number(process.env.SKIP_FROM ?? 1500);
both(`Press Start To Skip The Current Stage APSAPPEI AUKALPEY (from ${SKIP})`, { genie: ['APSAPPEI', 'AUKALPEY'] }, (c) => {
  const recs: number[] = [];
  play(c, SKIP, SKIP + 400, { pads: [[3, START], [397, 0]], each: (q, f) => f % 50 === 0 && recs.push(q.m.ram[0x537]) });
  return `record ($0537) every 50 frames ${recs.join(' ')}`;
});
