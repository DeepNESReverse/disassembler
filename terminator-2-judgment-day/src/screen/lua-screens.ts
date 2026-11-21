/**
 * The swapped screens into fceux/boss-skin.lua (STATUS §40): the cartridge bytes out/t2-boss-screens.nes changes
 * (tiles in CHR, the rectangles, the title's colour runs, palettes), as runs of { file offset, ours, the game's }
 * written between the script's `-- SCREENS BEGIN` / `-- SCREENS END` lines; the script puts ours into the loaded
 * ROM image with rom.writebyte when it starts and the game's back when it stops. build-edits.ts runs it after each
 * build, so the editor's "build" button updates the script too. The title's borrowed banks (its split,
 * title-split.ts) go apart, as TITLE_LOW: the script lends them to the title only — in while it shows, the game's
 * back when it goes — with the split's line and bank as TITLE_SPLIT.
 *   node --experimental-strip-types --no-warnings src/screen/lua-screens.ts [patched .nes]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { romFile } from '../rom.ts';
import { SCREENS as STILL } from './t2-screens.ts';
import { CUES, leadOf } from './title-anim.ts';

const SCRIPT = 'fceux/boss-skin.lua';

/** The screens' animations (runs/edit-<screen>/anim.json, src/screen/animate.ts) as ANIMS. */
function animLines(): string[] {
  const out = ['-- The screens\' animations: how each screen is told ($B1, $B2), the play (cue: off the title\'s steps; once:',
    '-- from the screen\'s first frame, the last frame kept), the tiles that change (16 bytes each per frame), the',
    '-- attribute table per frame, the timeline { frame, hold } (src/screen/animate.ts, title-anim.ts).', 'local ANIMS = {'];
  for (const st of Object.values(STILL)) {
    const f = `runs/edit-${st.name}/anim.json`, e = `art/edits/${st.name}.json`;
    if (!existsSync(f) || !existsSync(e) || !JSON.parse(readFileSync(e, 'utf8')).animation) continue;
    const a = JSON.parse(readFileSync(f, 'utf8')) as { addrs: number[]; frames: { pat: string; attr: string }[]; timeline: [number, number][]; once?: boolean };
    const h = (v: number) => `0x${v.toString(16).toUpperCase()}`;
    out.push(`  {name = "${st.name}", b1 = ${h(st.banks[0])}, b2 = ${h(st.banks[1])}, mode = "${a.once ? 'once' : 'cue'}",`,
      `    addrs = {${a.addrs.map(h).join(',')}},`,
      '    frames = {',
      ...a.frames.map((fr) => `      {pat = "${fr.pat}", attr = "${fr.attr}"},`),
      '    },',
      `    timeline = {${a.timeline.map(([n, hold]) => `{${n},${hold}}`).join(',')}},`,
      ...(a.once ? [] : [`    lead = ${leadOf(a.timeline).lead}, cues = {${CUES.map(([e0, at]) => `{${e0},${at}}`).join(',')}},`]),
      '  },');
  }
  out.push('}');
  return out;
}

export function writeLuaScreens(patchedPath = 'out/t2-boss-screens.nes') {
  const game = romFile(), ours = new Uint8Array(readFileSync(patchedPath));
  if (ours.length !== game.length) throw new Error(`${patchedPath}: ${ours.length} bytes, the game ${game.length}`);
  // Runs of changed bytes; gaps of a few unchanged ones are taken in (a run's overhead is more than they cost).
  // The permanent runs: the whole ROM (its lent ranges hold the base: the bike's picture there). A split screen's
  // lent runs from runs/edit-<name>/lent.json: { offset, ours, the base to give back }.
  const runsOf = (from: Uint8Array, to: Uint8Array, lo: number, hi: number) => {
    const runs: [number, number][] = [];
    for (let i = lo; i < hi; i++) {
      if (from[i] === to[i]) continue;
      const last = runs[runs.length - 1];
      if (last && i - last[1] <= 8) last[1] = i + 1; else runs.push([i, i + 1]);
    }
    return runs;
  };
  const runs = runsOf(game, ours, 16, game.length);
  const hex = (b: Uint8Array) => Array.from(b, (v) => v.toString(16).padStart(2, '0').toUpperCase()).join('');
  const linesOf = (rs: [number, number][], a: Uint8Array, b: Uint8Array, pad = '  ') => rs.map(([x, y]) => `${pad}{0x${x.toString(16).toUpperCase()}, "${hex(a.subarray(x, y))}", "${hex(b.subarray(x, y))}"},`);
  const count = (rs: [number, number][]) => rs.reduce((n, [a, b]) => n + b - a, 0);
  let bytes = count(runs), lentBytes = 0;
  const splitLines: string[] = [];
  const h = (v: number) => `0x${v.toString(16).toUpperCase()}`;
  const splitHead = (st: (typeof STILL)[string]) => `  {name = "${st.name}", b1 = ${h(st.banks[0])}, b2 = ${h(st.banks[1])}, line = ${st.split!.line}, bank = ${h(st.split!.bank)}, keep_r1 = ${!!st.split!.keepR1}`;
  for (const st of Object.values(STILL)) {
    // (made from another screen: that one's lent runs, the same table in the script)
    const head = st.split ? splitHead(st) : `  {name = "${st.name}", b1 = ${h(st.banks[0])}, b2 = ${h(st.banks[1])}`;
    if (st.from && existsSync(`runs/edit-${st.from.screen}/lent.json`)) { splitLines.push(`${head}, same = "${st.from.screen}"},`); continue; }
    const f = `runs/edit-${st.name}/lent.json`;
    if (!existsSync(f)) continue;
    const l = JSON.parse(readFileSync(f, 'utf8')) as { ranges: { from: number; ours: string; base: string }[] };
    const o = new Uint8Array(game.length), b = new Uint8Array(game.length), low: [number, number][] = [];
    for (const r of l.ranges) {
      o.set(Uint8Array.from(r.ours.match(/../g)!.map((x) => parseInt(x, 16))), r.from);
      b.set(Uint8Array.from(r.base.match(/../g)!.map((x) => parseInt(x, 16))), r.from);
      low.push(...runsOf(b, o, r.from, r.from + r.ours.length / 2));
    }
    if (!low.length) continue;
    bytes += count(low); lentBytes += count(low);
    splitLines.push(`${head}, low = {`,
      ...linesOf(low, o, b, '    '), '  }},');
  }
  const attrLines = Object.values(STILL).filter((st) => existsSync(`runs/edit-${st.name}/attr.json`)).map((st) => {
    const at = JSON.parse(readFileSync(`runs/edit-${st.name}/attr.json`, 'utf8')) as number[];
    return `  {name = "${st.name}", nt = ${st.nt ?? 0}${st.rectAt === undefined ? '' : `, rect = ${h(st.rectAt)}`}, attr = "${hex(Uint8Array.from(at))}"},`;
  });
  const block = [
    '-- SCREENS BEGIN (written by src/screen/lua-screens.ts from out/t2-boss-screens.nes — not by hand)',
    `-- ${runs.length} runs, ${count(runs)} bytes: { offset in the .nes file, ours, the game's }`,
    'local SCREENS = {',
    ...linesOf(runs, ours, game),
    '}',
    '-- The pictures and how each is told (src/screen/picture.ts): its banks ($B1, $B2); with nt, that nametable shown',
    '-- ($78 & 3) and, with rect, the rectangle drawn into it last ($C967) that one (none seen yet counts).',
    'local PICTURES = {',
    ...Object.values(STILL).map((st) => `  {name = "${st.name}", b1 = ${h(st.banks[0])}, b2 = ${h(st.banks[1])}${st.nt === undefined ? '' : `, nt = ${st.nt}`}${st.rectAt === undefined ? '' : `, rect = ${h(st.rectAt)}`}},`),
    '}',
    '-- The game\'s raster events moved while a picture shows: { picture, type, line, to } (the head\'s switch to the text).',
    'local EVENT_MOVES = {',
    ...Object.values(STILL).filter((st) => st.moveEvent).map((st) => `  {name = "${st.name}", type = ${h(st.moveEvent!.type)}, from = ${st.moveEvent!.from}, to = ${st.moveEvent!.to}},`),
    '}',
    `-- Screens split partway down (title-split.ts): its event's line, its borrowed bank (R0; R1 too unless keep_r1)`,
    `-- and those banks' bytes { offset, ours, the base to give back }, lent while it shows (${lentBytes} bytes in all;`,
    `-- same: another screen's, the one it is made from).`,
    'local SPLITS = {',
    ...splitLines,
    '}',
    '-- Screens whose old sprites are hidden, not blanked (their banks may be others\'): those palettes inside those areas,',
    '-- before the NMI\'s OAM DMA ($C0DD), take the skin\'s sprites { y, tile, attr, x } in OAM order, the rest Y $F8.',
    'local SCREEN_HIDES = {',
    ...Object.values(STILL).filter((st) => existsSync(`runs/edit-${st.name}/hide.json`)).map((st) => {
      const hd = JSON.parse(readFileSync(`runs/edit-${st.name}/hide.json`, 'utf8')) as { palettes: number[]; areas: { x0: number; y0: number; x1: number; y1: number }[]; sprites?: { y: number; tile: number; attr: number; x: number }[] };
      return `  {name = "${st.name}", b1 = 0x${st.banks[0].toString(16).toUpperCase()}, b2 = 0x${st.banks[1].toString(16).toUpperCase()}, pal = {${hd.palettes.join(',')}}, areas = {${hd.areas.map((r) => `{${r.x0},${r.y0},${r.x1},${r.y1}}`).join(',')}}, sprites = {${(hd.sprites ?? []).map((s) => `{${s.y},${s.tile},${s.attr},${s.x}}`).join(',')}}},`;
    }),
    '}',
    '-- Screens whose colour zones come from the picture: their attribute table, sent through the NMI into their',
    '-- nametable\'s ($23C0 + $400 nt) — 5 and 20 frames after the picture comes on or its rectangle is drawn there.',
    'local SCREEN_ATTRS = {',
    ...attrLines,
    '}',
    ...animLines(),
    '-- SCREENS END',
  ].join('\n');
  const src = readFileSync(SCRIPT, 'utf8');
  const a = src.indexOf('-- SCREENS BEGIN'), b = src.indexOf('-- SCREENS END');
  if (a < 0 || b < 0) throw new Error(`${SCRIPT}: no SCREENS BEGIN / END lines`);
  writeFileSync(SCRIPT, src.slice(0, a) + block + src.slice(b + '-- SCREENS END'.length));
  return { runs: runs.length, bytes, lent: lentBytes };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = writeLuaScreens(process.argv[2]);
  console.log(`${SCRIPT}: ${r.runs} runs, ${r.bytes} bytes`);
}
