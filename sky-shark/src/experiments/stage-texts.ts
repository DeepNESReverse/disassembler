/**
 * Does the game name its stages? (STATUS §2.) Two looks:
 *
 * 1. The PRG's text: every run of 4+ bytes in the game's letter code (`0`-`9` = $00-$09, `A`-`Z` =
 *    $0A-$23, $24 = space; found from "PLAYER", "READY", "SCORES" on the title and the card) with
 *    3+ letters, deduplicated — is there a STAGE, LEVEL, AREA, ROUND or MISSION, or a place name?
 * 2. The screens: the game played from power-on (our pad script, `$00BE` held at `$80`, no shots) to
 *    the given frames, each nametable row of `$2000`/`$2800` with 3+ letters decoded, and the sprite rows of 4+ sprites
 *    (x:tile; the "WELL DONE" card is sprites, in its own tiles, not the letter code).
 *
 *   node --experimental-strip-types --no-warnings src/experiments/stage-texts.ts [frame …]   (45 9000 9200)
 */
import { intoStage } from '../visit.ts';
import { romFile } from '../rom.ts';
import { positional } from '../../libs/kit/src/experiments/args.ts';

const ch = (b: number) => (b < 10 ? String(b) : b < 36 ? String.fromCharCode(b + 55) : b === 0x24 ? ' ' : null);
const rom = romFile();
const prg = rom.subarray(16, 16 + 0x10000);
const words = new Map<string, number>();
let s = '';
let at = 0;
for (let i = 0; i <= prg.length; i++) {
  const c = i < prg.length ? ch(prg[i]) : null;
  if (c === null) {
    const t = s.trim();
    if (t.length >= 4 && (t.match(/[A-Z]/g) ?? []).length >= 3 && !words.has(t)) words.set(t, at);
    s = '';
    at = i + 1;
  } else s += c;
}
const asked = ['STAGE', 'LEVEL', 'AREA', 'ROUND', 'MISSION', 'ZONE', 'WELL', 'DONE', 'BONUS'];
console.log(`PRG text runs (first PRG offset of each, ${words.size} distinct):`);
console.log(
  [...words]
    .filter(([w]) => /[AEIOU]/.test(w) && w.replace(/[^A-Z ]/g, '').length >= w.length - 2)
    .map(([w, o]) => `${o.toString(16)}:${w}`)
    .join(' | '),
);
for (const a of asked) console.log(`  "${a}" in the PRG text: ${[...words.keys()].some((w) => w.includes(a)) ? 'yes' : 'no'}`);
// The sprite letters of the "WELL DONE" card (8×16 sprites): A = tile $62, B = $64 … ('W' $8E,
// 'E' $6A, 'L' $78, 'D' $68, 'O' $7E, 'N' $7C seen at frame 9000), digits 0 = $4E, 1 = $50 ….
const spriteCode = (w: string) => [...w].map((c) => (c >= 'A' ? 0x62 + 2 * (c.charCodeAt(0) - 65) : 0x4e + 2 * Number(c)));
for (const a of asked) {
  const code = spriteCode(a);
  const hits: string[] = [];
  for (const step of [1, 4]) // 4: a sprite list (y, tile, attributes, x)
    for (let i = 0; i + step * code.length <= prg.length; i++)
      if (code.every((b, k) => prg[i + step * k] === b)) hits.push(`${i.toString(16)}${step === 4 ? ' (sprite list)' : ''}`);
  console.log(`  "${a}" in the sprite letters: ${hits.length ? `PRG ${hits.join(', ')}` : 'no'}`);
}

const frames = positional().length ? positional().map(Number) : [45, 9000, 9200];
const run = intoStage(1);
const m = run.m;
const vram = (m.ppu as unknown as { vram: Uint8Array }).vram;
const nt = (a: number) => vram[m.ciramPage(a) * 0x400 + (a & 0x3ff)];
for (const f of frames) {
  run.to(f);
  console.log(`frame ${f} (stage cell $0061 = ${m.ram[0x61]}):`);
  for (const base of [0x2000, 0x2800])
    for (let row = 0; row < 30; row++) {
      let line = '';
      for (let x = 0; x < 32; x++) line += ch(nt(base + row * 32 + x)) ?? '.';
      if ((line.match(/[A-Z0-9]+/g) ?? []).some((w) => w.length >= 2 && words.has(w) || ['UP', 'HIGH', 'READY', 'PLAYER'].includes(w))) console.log(`  nametable $${(base + row * 32).toString(16)}: ${line}`);
    }
  const rows = new Map<number, [number, number][]>();
  for (let i = 0; i < 64; i++) {
    const [y, tile, , x] = m.ppu.oam.subarray(i * 4, i * 4 + 4);
    if (y >= 0xef) continue;
    const r = rows.get(y) ?? [];
    r.push([x, tile]);
    rows.set(y, r);
  }
  for (const [y, r] of [...rows].sort((a, b) => a[0] - b[0]))
    if (r.length >= 4)
      console.log(`  sprites at y ${y}: tiles ${r.sort((a, b) => a[0] - b[0]).map(([x, t]) => `${x}:${t.toString(16)}`).join(' ')}`);
}
