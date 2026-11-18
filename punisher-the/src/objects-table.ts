/**
 * Every kind of object of the game, one picture a kind, with how many the stages' lists send and
 * where, for xrom's Objects chapter (STATUS §10): out/levels/kinds.json and out/levels/kinds/<id>.png;
 * and each kind's picture against its slot (out/levels/kind-boxes.json, for the page's layers).
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/objects-table.ts
 *   NAMES_ONLY=1 … — rebuild kinds.json from runs/kinds-raw.json with the names below, no run
 *
 * A kind is the slot's type `$0579` and the script it was made with (`$053D` at the birth, `$80F2`):
 * the types $07-$09 are classes whose look the script picks (the crosshair, the shots, the sparks,
 * the boxes), the others one thing each.
 *
 * The pictures are read off the run with no guessing by place: the drawer `$A04C` (bank 13) takes the
 * slots in the order of `$A436`, each in X at `$A051`; a sprite of the page `$0700` (`$4014` = 7)
 * belongs to the slot whose turn it was when its tile was written (`$A1DD`, `$A0F8`); `$A52B` draws the
 * rest (not a slot's). The page is drawn with the next frame's CHR banks line by line and its sprite
 * colours. Per kind the commonest set of sprites, among the common ones (a fifth of the commonest)
 * the fullest, wholly on the screen (x 8-248; the Punisher stands over the status bar).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { listOf, template } from './objects.ts';
import { PAGES, pageAt } from './maps.ts';
import { PLAYED } from './stages.ts';


const SLOTS = 30;
const keyOf = (type: number, script: number) => (type << 8) | script;
const hex = (k: number, w = 2) => k.toString(16).toUpperCase().padStart(w, '0');
const idOf = (k: number) => `${hex(k >> 8)}-${hex(k & 0xff)}`;

/** What the lists send: per kind (type and the template's script) its count and the page levels. */
const placed = new Map<number, { n: number; pages: Set<number> }>();
for (const p of PLAYED) {
  const page = PAGES.findIndex((q) => q.stage === p.stage && q.from === p.from) + 1;
  for (const e of listOf(p.stage, p.columns * 8)) {
    const makes = e.generator === undefined ? [template(e.t)] : [];
    for (const t of makes) {
      const k = keyOf(t.type, t.script);
      const w = placed.get(k) ?? { n: 0, pages: new Set<number>() };
      w.n++;
      w.pages.add(page);
      placed.set(k, w);
    }
  }
}

type Sprite = [number, number, number, number, number[]];
interface Look { sprites: Sprite[]; palette: number[]; tall: boolean; table: number; n: number; frame: number; page: number; ox: number; oy: number }
interface Raw { kind: number; id: string; count: number | null; inSlot: number; drawn: number; pages: number[]; img: string; w: number; h: number; frame: number; ox: number; oy: number; looks: number; sprites: number }

function scan(): Raw[] {
  const { Run } = RunModule;
  const run = new Run();
  const m = run.m;
  const chr = m.cart.chr;
  const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
  const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number; mask: number; palette: Uint8Array };
  const cpu = m.nes.cpu as unknown as { x: number };

  let drawing = -2;
  const owner = new Int8Array(64).fill(-2);
  const born = new Int32Array(SLOTS).fill(-1);
  interface Sent { oam: Uint8Array; owner: Int8Array; kinds: number[]; xs: number[]; ys: number[]; camera: number; page: number }
  let pending: Sent | null = null;
  let current: Sent | null = null;
  m.hooks.exec = (p) => {
    if (p < 0xa000 || p >= 0xc000 || m.prgOffset(p) >> 13 !== 13) return;
    if (p === 0xa051) drawing = cpu.x;
    else if (p === 0xa52b || p === 0xa04b) drawing = -2;
  };
  m.hooks.write = (a, v) => {
    if (a >= 0x700 && a < 0x800 && (a & 3) === 1) owner[(a - 0x700) >> 2] = drawing;
    else if (a >= 0x37b && a < 0x37b + SLOTS && v !== 0xff && m.ram[a] === 0xff) born[a - 0x37b] = m.ram[0x53d + a - 0x37b];
    else if (a === 0x4014 && v === 7) {
      const r = m.ram;
      pending = {
        oam: r.slice(0x700, 0x800),
        owner: owner.slice(),
        kinds: [...Array(SLOTS)].map((_, s) => (r[0x37b + s] === 0xff ? -2 : keyOf(r[0x579 + s], born[s] < 0 ? r[0x53d + s] : born[s]))),
        xs: [...Array(SLOTS)].map((_, s) => r[0x3b7 + s] | (r[0x3d5 + s] << 8)),
        ys: [...Array(SLOTS)].map((_, s) => r[0x44d + s] | (r[0x46b + s] << 8)),
        camera: r[0xc9] | (r[0xca] << 8),
        page: pageAt(run.frame, r),
      };
      owner.fill(-2);
    }
  };
  const lineBanks: number[][] = [];
  let sprPal: number[] = [];
  let ctrl = 0;
  let mask = 0;
  const scanline = ppu.scanline.bind(ppu);
  ppu.scanline = (line) => {
    if (line === 0) current = pending;
    scanline(line);
    if (line < 240) lineBanks[line] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (mapper.chrAt(i * 0x400) >> 10) & 0xff);
    if (line === 100) {
      sprPal = [...ppu.palette.subarray(16, 32)];
      ctrl = ppu.ctrl;
      mask = ppu.mask;
    }
  };

  const seen = new Map<number, Map<string, Look>>();
  const pagesSeen = new Map<number, Set<number>>();
  const inSlot = new Map<number, number>();
  const drawn = new Map<number, number>();
  const dark = (c: number) => (c & 0x0f) >= 0x0e || c === 0x0d;
  const end = Number(process.env.END ?? run.pads.length - 1);
  for (let f = Number(process.env.FROM ?? 600); f <= end; f++) {
    run.to(f);
    const s = current;
    if (f % 20000 === 0) console.log(`frame ${f}`);
    if (!s || !s.page || !(mask & 0x10)) continue;
    for (const k of s.kinds) if (k >= 0) inSlot.set(k, (inSlot.get(k) ?? 0) + 1);
    const per = new Map<number, Sprite[]>();
    for (let i = 0; i < 64; i++) {
      const o = s.owner[i];
      const y = s.oam[i * 4] + 1;
      if (o < 0 || s.oam[i * 4] >= 0xef) continue;
      (per.get(o) ?? per.set(o, []).get(o)!).push([s.oam[i * 4 + 3], y, s.oam[i * 4 + 1], s.oam[i * 4 + 2], lineBanks[Math.min(y, 239)]]);
    }
    for (const [o, sprites] of per) {
      const kind = s.kinds[o];
      if (kind < 0) continue;
      (pagesSeen.get(kind) ?? pagesSeen.set(kind, new Set()).get(kind)!).add(s.page);
      drawn.set(kind, (drawn.get(kind) ?? 0) + 1);
      const tall = (ctrl & 0x20) !== 0;
      const height = tall ? 16 : 8;
      // Wholly on the screen: the Punisher stands over the status bar (lines 192-239).
      if (sprites.some((p) => p[0] < 8 || p[0] > 248 || p[1] < 0 || p[1] + height > 240)) continue;
      if (sprites.every((p) => [1, 2, 3].every((c) => dark(sprPal[(p[3] & 3) * 4 + c])))) continue;
      const ax = Math.min(...sprites.map((p) => p[0]));
      const ay = Math.min(...sprites.map((p) => p[1]));
      const rel = sprites.map(([x, y, t, a, b]) => [x - ax, y - ay, t, a, b] as Sprite).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      const key = JSON.stringify(rel) + rel.map((p) => sprPal.slice((p[3] & 3) * 4, (p[3] & 3) * 4 + 4).join('.')).join('|');
      if (!seen.has(kind)) seen.set(kind, new Map());
      const v = seen.get(kind)!.get(key) ?? { sprites: rel, palette: sprPal, tall, table: ctrl & 0x08 ? 0x1000 : 0, n: 0, frame: f, page: s.page, ox: ax - (s.xs[o] - s.camera), oy: ay - s.ys[o] };
      v.n++;
      seen.get(kind)!.set(key, v);
    }
  }

  mkdirSync('out/levels/kinds', { recursive: true });
  function draw(look: Look, file: string) {
    const height = look.tall ? 16 : 8;
    const w = Math.max(...look.sprites.map((p) => p[0])) + 8;
    const h = Math.max(...look.sprites.map((p) => p[1])) + height;
    const px = new Array(w * h).fill(-1);
    for (const [dx, dy, tile, attr, banks] of [...look.sprites].reverse()) {
      const at = (a: number) => chr[banks[(a >> 10) & 7] * 0x400 + (a & 0x3ff)];
      for (let r = 0; r < height; r++) {
        let row = attr & 0x80 ? height - 1 - r : r;
        let base: number;
        if (look.tall) {
          base = ((tile & 1) << 12) | ((tile & 0xfe) << 4);
          if (row >= 8) (base += 16), (row -= 8);
        } else base = look.table | (tile << 4);
        const lo = at(base + row);
        const hi = at(base + row + 8);
        for (let j = 0; j < 8; j++) {
          const bit = attr & 0x40 ? j : 7 - j;
          const c = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
          if (c && dy + r < h) px[(dy + r) * w + dx + j] = NES_RGB[look.palette[(attr & 3) * 4 + c] & 0x3f];
        }
      }
    }
    if (px.every((c) => c === -1)) return null;
    writeFileSync(file, encodePng(px, w, h, 1));
    return { w, h };
  }

  const raw: Raw[] = [];
  const missing: string[] = [];
  for (const kind of [...new Set([...placed.keys(), ...seen.keys()])].sort((a, b) => a - b)) {
    const ways = [...(seen.get(kind)?.values() ?? [])].sort((a, b) => b.n - a.n);
    const id = idOf(kind);
    const where = placed.get(kind);
    const pages = [...new Set([...(where?.pages ?? []), ...(pagesSeen.get(kind) ?? [])])].sort((a, b) => a - b);
    if (!ways.length) {
      missing.push(`${id} (${inSlot.get(kind) ?? 0} frames in a slot, ${drawn.get(kind) ?? 0} drawn, in the lists ${where?.n ?? 0})`);
      continue;
    }
    const best = ways.filter((w) => w.n >= ways[0].n * 0.2).sort((a, b) => b.sprites.length - a.sprites.length || b.n - a.n);
    const file = `kinds/${id.toLowerCase()}.png`;
    let look = best[0];
    let size = null;
    for (const v of [...best, ...ways]) if ((size = draw((look = v), `out/levels/${file}`))) break;
    if (!size) {
      missing.push(`${id} (draws empty)`);
      continue;
    }
    raw.push({ kind, id, count: where?.n ?? null, inSlot: inSlot.get(kind) ?? 0, drawn: drawn.get(kind) ?? 0, pages, img: file, ...size, frame: look.frame, ox: look.ox, oy: look.oy, looks: ways.length, sprites: look.sprites.length });
    console.log(`${id}: ${look.sprites.length} sprites, ${look.n} of ${ways.reduce((t, v) => t + v.n, 0)} frames (frame ${look.frame}), ${size.w} × ${size.h} at ${look.ox},${look.oy}, lists ${where?.n ?? '-'}, pages ${pages.join(' ')}`);
  }
  console.log(`${raw.length} kinds drawn${missing.length ? `; never drawn whole:\n  ${missing.join('\n  ')}` : ''}`);
  mkdirSync('runs', { recursive: true });
  writeFileSync('runs/kinds-raw.json', JSON.stringify(raw, null, 1) + '\n');
  return raw;
}

/** run.ts, not loaded for NAMES_ONLY. */
const RunModule = process.env.NAMES_ONLY ? ({} as typeof import('./run.ts')) : await import('./run.ts');

/**
 * The names, read off the pictures in place (src/experiments/frames.ts at the kind's frame), and who
 * makes each (src/experiments/spawns.ts's callers): [name, group, note]. Not checked by the user yet.
 */
const HIDDEN = 'hidden: a stage list’s entry with bit 7 in its template, sent when a shot lands on its 32-px cell (`$C180`, STATUS §9)';
const THROWN = (who: string) => `made by an enemy’s script (${who})`;
export const NAMES: Record<string, [string, string, string?]> = {
  '00-02': ['the Punisher', 'hero', 'slot 0; its type is his pose'],
  '01-02': ['the Punisher, firing a rifle', 'hero', 'slot 0'],
  '02-02': ['the Punisher, a grenade in hand', 'hero', 'slot 0'],
  '03-02': ['the Punisher, fists up', 'hero', 'slot 0: the fist fights in the boss rooms'],
  '04-02': ['the Punisher, kicking', 'hero', 'slot 0: the fist fights in the boss rooms'],
  '05-02': ['the Punisher, ducking', 'hero', 'slot 0: the fist fights in the boss rooms'],
  '07-00': ['ammo clip', 'gear', 'the picture of 08-31, made by the game’s code'],
  '07-02': ['ammo clip', 'gear', 'the picture of 08-31, made by the game’s code'],
  '08-00': ['ammo clip', 'gear', 'the picture of 08-31, made by the game’s code'],
  '08-02': ['ammo clip', 'gear', 'the picture of 08-31, made by the game’s code'],
  '08-03': ['ammo clip', 'gear', 'the picture of 08-31, made by the game’s code'],
  '08-04': ['ammo clip', 'gear', 'the picture of 08-31, made by the game’s code'],
  '08-30': ['first-aid kit', 'gear', HIDDEN],
  '08-31': ['ammo clip', 'gear', HIDDEN],
  '08-32': ['grenade', 'gear', HIDDEN],
  '08-33': ['skull', 'gear', HIDDEN],
  '08-34': ['the “O-” icon', 'gear', HIDDEN],
  '08-35': ['gun icon', 'gear', HIDDEN],
  '08-36': ['vest icon', 'gear', HIDDEN],
  '08-38': ['100 points', 'gear', HIDDEN],
  '08-39': ['200 points', 'gear', HIDDEN],
  '08-3A': ['500 points', 'gear', HIDDEN],
  '08-3B': ['1000 points', 'gear', HIDDEN],
  '11-03': ['“Until next time…”', 'other', 'the ending: the Punisher’s words in a balloon'],
  '21-00': ['the LJN logo', 'other', 'the ending'],
  '07-2B': ['pink pack', 'gear', 'in the lists, not hidden'],
  '07-2C': ['pink pack', 'gear', 'in the lists, not hidden; the picture of 07-2B'],
  '07-0B': ['the GO sign', 'other', 'a door: shot down, it takes the Punisher through to the room behind (`$AAF1`: `$011E` = $80, the stage from `$FEB0`, STATUS §6)'],
  '07-0A': ['thrown grenade', 'shot', THROWN('`$F14A`, script $0A')],
  '08-0A': ['thrown grenade', 'shot', THROWN('`$F14A`, script $0A')],
  '09-0A': ['thrown grenade', 'shot', THROWN('`$F14A`, script $0A; the boss rooms’')],
  '07-0E': ['small shot', 'shot', THROWN('`$F175`, script $0E')],
  '08-0E': ['small shot', 'shot', THROWN('`$F175`, script $0E')],
  '09-0E': ['small shot', 'shot', THROWN('`$F175`, script $0E; the boss rooms’')],
  '07-10': ['bullet', 'shot', THROWN('`$F265`, script $10')],
  '08-10': ['bullet', 'shot', THROWN('`$F265`, script $10')],
  '09-10': ['bullet', 'shot', THROWN('`$F265`, script $10; the boss rooms’')],
  '09-14': ['spark', 'shot', 'the boss rooms’'],
  '09-00': ['pink bracket', 'other', 'the boss rooms’'],
  '0A-00': ['thug in a window', 'enemy', 'leans out of a window, arms up'],
  '0B-00': ['thug in green camouflage', 'enemy'],
  '0B-02': ['thug in green camouflage', 'enemy', 'the picture of 0B-00'],
  '0B-03': ['thug in green camouflage', 'enemy', 'the picture of 0B-00'],
  '0B-04': ['thug in green camouflage', 'enemy', 'the picture of 0B-00'],
  '0C-00': ['gunman with two guns', 'enemy'],
  '0C-02': ['gunman with two guns', 'enemy', 'the picture of 0C-00'],
  '0C-03': ['gunman with two guns, crouching', 'enemy'],
  '0D-00': ['gangster in a purple suit', 'enemy'],
  '0D-02': ['gangster in a purple suit, diving', 'enemy'],
  '0D-03': ['gangster in a purple suit, hit', 'enemy'],
  '0E-00': ['man on a rope', 'enemy'],
  '0F-00': ['strongman in blue overalls', 'enemy'],
  '0F-02': ['strongman in blue overalls, arms up', 'enemy'],
  '0F-03': ['strongman in blue overalls, arms up', 'enemy', 'the picture of 0F-02'],
  '0F-04': ['strongman in blue overalls, crouching', 'enemy'],
  '10-00': ['soldier in green and gold', 'enemy'],
  '10-03': ['soldier in green and gold', 'enemy', 'the picture of 10-00'],
  '11-00': ['gunman lying flat', 'enemy'],
  '11-02': ['shark fin', 'enemy', 'the room through the door in Sijo’s stage 2'],
  '12-00': ['tumbling thug', 'enemy', 'Hitman’s boss room'],
  '12-05': ['bomb', 'shot', 'Hitman’s boss room: the helicopter’s'],
  '12-0A': ['blast', 'shot', 'Kliegg’s boss room'],
  '12-0B': ['the tank’s gunner', 'boss', 'Kliegg’s boss room: the man in the turret'],
  '13-00': ['armoured brute', 'enemy'],
  '13-02': ['armoured brute', 'enemy', 'the picture of 13-00'],
  '1E-00': ['ninja', 'enemy'],
  '1E-03': ['ninja', 'enemy', 'the picture of 1E-00'],
  '1F-00': ['acrobat', 'enemy', 'somersaults in'],
  '20-16': ['shell burst', 'shot', 'Kliegg’s boss room: the tank’s'],
  '21-15': ['R.I.P.', 'other', 'the card over a beaten boss, in three objects (21-15, 21-16, 21-17)'],
  '21-16': ['R.I.P., a corner', 'other', 'a piece of the card'],
  '21-17': ['R.I.P., a corner', 'other', 'a piece of the card'],
  '22-18': ['head in a blue helmet', 'other', 'in the lists'],
};

const raw: Raw[] = process.env.NAMES_ONLY ? JSON.parse(readFileSync('runs/kinds-raw.json', 'utf8')) : scan();
const WORDS = {
  intro:
    'Everything the game puts on the screen as an object, kind by kind, read from the cartridge and drawn as the game draws it. The id is the object’s type in its slot ($0579 in the RAM) and the script it was made with ($053D): the stages’ lists and their generators make the enemies, the objects’ own scripts make their shots.',
  place: 'in the lists',
  where: 'map',
  groups: {
    hero: 'The Punisher in his poses (slot 0: its type is the pose).',
    boss: 'The six bosses, built of many objects at once.',
    enemy: 'Who shoots at the Punisher.',
    people: 'Who must not be shot.',
    shot: 'Bullets, grenades, sparks.',
    gear: 'What the Punisher picks up.',
    other: 'The rest.',
  },
};
const KEEP = ['kind', 'id', 'name', 'group', 'item', 'worth', 'count', 'sections', 'note', 'img', 'w', 'h'];
const rows = raw.map((r) => {
  const [name, group, note] = NAMES[r.id] ?? [`object ${r.id}`, 'other'];
  return { ...r, name, group, item: group === 'gear', worth: null, ...(note ? { note } : {}), sections: r.pages };
});
const order = ['hero', 'boss', 'enemy', 'people', 'shot', 'gear', 'other'];
rows.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.kind - b.kind);
writeFileSync('out/levels/kinds.json', JSON.stringify({ words: WORDS, objects: rows.map((o) => Object.fromEntries(KEEP.filter((k) => k in o).map((k) => [k, (o as Record<string, unknown>)[k]]))) }) + '\n');
writeFileSync('out/levels/kind-boxes.json', JSON.stringify(Object.fromEntries(raw.map((r) => [r.id, { img: r.img, w: r.w, h: r.h, ox: r.ox, oy: r.oy }]))) + '\n');
