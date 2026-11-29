/**
 * The maps for xrom.dev: a folder of static files with no ROM in it (after TMNT's).
 *   node --experimental-strip-types --no-warnings src/public.ts <dir>   (~/xrom/public/maps/tiny-toon-adventures)
 *
 * The page is the shared maps page bundled with the run (src/play/player.js → one module,
 * player.js), fed cart.bin.gz instead of the ROM: the 256 KB of CHR with only the 1 KB banks the
 * game's frame is drawn from on the frames a map is shown (take.bin.gz) — the rest zero; the maps
 * themselves are pictures (render.ts). Beside it: the maps (maps.json), the run, Buster's route
 * (tas.json) and the objects table (kinds.json, kinds/: the Objects
 * chapter's) when made, the sound's worklet, levels.json (what the site's page says of each map, as
 * text for search engines).
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { romFile } from './rom.ts';
import { BANKS, SIZE } from './take-pack-layout.ts';

const repo = resolve(import.meta.dirname, '..');
const out = resolve(process.argv[2] ?? resolve(repo, 'out/public/tiny-toon-adventures'));
const levels = resolve(repo, 'out/levels');
mkdirSync(resolve(out, 'maps-run'), { recursive: true });

const rom = romFile();
const chr = rom.subarray(16 + rom[4] * 0x4000, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const keep = new Uint8Array(chr.length / 0x400);

// The run's: every bank of the field's runs on a frame the page plays — a page level is played from
// the first frame it is shown on the map to the last (src/play/player.js `load`), and the frames
// between (a part's clear screen, a part loading) are drawn as the game drew them.
const take = gunzipSync(readFileSync(resolve(levels, 'take.bin.gz')));
const frames = take.readUInt32LE(4), size = take.readUInt16LE(8);
if (size !== SIZE) throw new Error(`take.bin.gz state is ${size} bytes, the layout ${SIZE}`);
const s = new Uint8Array(size);
const walk = (each: (f: number) => void) => {
  s.fill(0);
  for (let f = 0, o = 10; f <= frames; f++) {
    const count = take.readUInt16LE(o);
    o += 2;
    for (let k = 0; k < count; k++, o += 3) s[take.readUInt16LE(o)] = take[o + 2];
    o += 2 + 2 * take.readUInt16LE(o);
    each(f);
  }
};
const first = new Map<number, number>(), last = new Map<number, number>();
walk((f) => {
  if (!s[1] || !s[0]) return;
  if (!first.has(s[0])) first.set(s[0], f);
  last.set(s[0], f);
});
const spans = [...first].map(([n, a]) => [a, last.get(n)!]);
walk((f) => {
  if (!spans.some(([a, b]) => f >= a && f <= b)) return;
  for (let r = 0; r < s[12]; r++) for (let i = 0; i < 8; i++) keep[s[BANKS + 9 * r + 1 + i]] = 1;
});
const chrOut = new Uint8Array(chr.length);
for (let b = 0; b < keep.length; b++) if (keep[b]) chrOut.set(chr.subarray(b * 0x400, b * 0x400 + 0x400), b * 0x400);
writeFileSync(resolve(out, 'cart.bin.gz'), gzipSync(chrOut, { level: 9 }));
const kept = keep.reduce((a, b) => a + b, 0);
console.log(`cart.bin.gz: ${kept} of ${keep.length} CHR banks kept (${((100 * kept) / keep.length).toFixed(0)} %), no PRG`);

// The maps' pictures, the run, the route, the items, the objects table and its pictures.
const maps = JSON.parse(readFileSync(resolve(levels, 'maps.json'), 'utf8')).levels as { n: number; label: string; w: number; h: number; pieces: { src: string }[] }[];
for (const l of maps) for (const p of l.pieces) copyFileSync(resolve(levels, p.src), resolve(out, p.src));
for (const f of ['maps.json', 'items.json', 'kinds.json']) if (existsSync(resolve(levels, f))) copyFileSync(resolve(levels, f), resolve(out, f));
// The run's path packed (maps-run's trail-codec.js): the same points, ~1 % of the JSON once gzipped.
const { packTrail } = await import(resolve(import.meta.dirname, 'maps-run/trail-codec.js'));
const trailPacked = gzipSync(packTrail(JSON.parse(readFileSync(resolve(levels, 'tas.json'), 'utf8'))), { level: 9 });
writeFileSync(resolve(out, 'tas.trail.gz'), trailPacked);
console.log(`tas.trail.gz: ${(trailPacked.length / 1024) | 0} KB`);
// The run packed the way a cartridge keeps its data (maps-run's take-codec.js), unpacked by the
// page back into the take, every frame the same (hidden sprites aside, which the page never draws).
const { packTake } = await import(resolve(import.meta.dirname, 'maps-run/take-codec.js'));
const packed = gzipSync(packTake(take, { oam: 96, pal: 352, nt: 384 }).bytes, { level: 9 });
writeFileSync(resolve(out, 'take.pack.gz'), packed);
console.log(`take.pack.gz: ${(packed.length / 1024) | 0} KB`);
if (existsSync(resolve(levels, 'kinds'))) {
  mkdirSync(resolve(out, 'kinds'), { recursive: true });
  for (const f of readdirSync(resolve(levels, 'kinds'))) copyFileSync(resolve(levels, 'kinds', f), resolve(out, 'kinds', f));
}
copyFileSync(resolve(repo, 'src/maps-run/sound.js'), resolve(out, 'maps-run/sound.js'));

// levels.json: each map's picture, its size, its name, the run's time on it.
const ways = JSON.parse(readFileSync(resolve(levels, 'tas.json'), 'utf8')).levels as Record<string, { frames: number }>;
writeFileSync(
  resolve(out, 'levels.json'),
  JSON.stringify(
    {
      word: 'round',
      levels: maps.map((l) => ({
        n: l.n,
        name: l.label,
        image: l.pieces[0].src,
        width: Math.round(l.w),
        height: Math.round(l.h),
        run: Math.round((ways[l.n]?.frames ?? 0) / 60.0988),
      })),
    },
    null,
    1,
  ),
);

// The player in one module: '/src/…' is this repo's, '/libs/…' the libraries'.
const esbuild = createRequire(resolve(repo, 'libs/nes/package.json'))('esbuild');
await esbuild.build({
  entryPoints: [resolve(repo, 'src/play/player.js')],
  bundle: true,
  format: 'esm',
  minify: true,
  outfile: resolve(out, 'player.js'),
  logLevel: 'warning',
  target: 'es2022',
  plugins: [
    {
      name: 'roots',
      setup(b: { onResolve: (o: { filter: RegExp }, f: (a: { path: string }) => { path: string }) => void }) {
        b.onResolve({ filter: /^\/src\// }, (a) => ({ path: resolve(repo, a.path.slice(1)) }));
        b.onResolve({ filter: /^\/libs\// }, (a) => ({ path: resolve(repo, a.path.slice(1)) }));
      },
    },
  ],
});
writeFileSync(
  resolve(out, 'index.html'),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Tiny Toon Adventures — maps</title></head>
<body><script>window.CART_PACK='cart.bin.gz'</script><script type="module" src="player.js"></script></body></html>
`,
);
console.log(`out: ${out}`);
