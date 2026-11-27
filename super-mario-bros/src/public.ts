/**
 * The maps for xrom.dev: a folder of static files with no ROM in it (after Battletoads & Double
 * Dragon's and Bad Dudes').
 *   node --experimental-strip-types --no-warnings src/public.ts <dir>   (~/xrom/public/maps/super-mario-bros)
 *
 * The page is the shared maps page bundled with the run (src/play/player.js → one module, player.js),
 * fed cart.bin.gz instead of the ROM: the cartridge's 8 KB of CHR, which the run draws its frames
 * with (no PRG). Beside it: the 8 worlds' pieces (maps.json, maps/), each piece's objects layer
 * (objects/), the run packed (take.pack.gz), Mario's way (tas.trail.gz), the worlds' spans and the
 * levels' marks on the slider (run-marks.json), the objects table (kinds.json, kinds/), the sound's worklet, levels.json (what the site's
 * page says of each world, as text for search engines). The seams editor stays in the workshop.
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { romFile } from './rom.ts';

/** take-pack.ts's frame state (importing it would pack the run): 16 bytes, OAM at 16, the palette at
 * 272, the two nametable pages at 304. */
const STATE_SIZE = 2352;

const repo = resolve(import.meta.dirname, '..');
const out = resolve(process.argv[2] ?? resolve(repo, 'out/public/super-mario-bros'));
const levels = resolve(repo, 'out/levels');
for (const d of ['maps-run', 'maps', 'objects']) mkdirSync(resolve(out, d), { recursive: true });

const take = gunzipSync(readFileSync(resolve(levels, 'take.bin.gz')));
if (take.readUInt16LE(8) !== STATE_SIZE) throw new Error(`take.bin.gz state is ${take.readUInt16LE(8)} bytes, take-pack's ${STATE_SIZE}`);

// The CHR alone: what the frames are drawn with.
const rom = romFile();
const chr = rom.subarray(16 + rom[4] * 0x4000);
writeFileSync(resolve(out, 'cart.bin.gz'), gzipSync(chr, { level: 9 }));
console.log(`cart.bin.gz: ${chr.length / 1024} KB of CHR, no PRG`);

type Piece = { id: string; src: string };
const maps = JSON.parse(readFileSync(resolve(levels, 'maps.json'), 'utf8')).levels as { n: number; label: string; w: number; h: number; pieces: Piece[] }[];
for (const l of maps) {
  for (const p of l.pieces) {
    copyFileSync(resolve(levels, 'maps', `${p.src}.png`), resolve(out, 'maps', `${p.src}.png`));
    copyFileSync(resolve(levels, 'objects', `${p.id}.png`), resolve(out, 'objects', `${p.id}.png`));
  }
}
for (const f of ['maps.json', 'run-marks.json']) copyFileSync(resolve(levels, f), resolve(out, f));
// The Objects chapter's table (objects-table.ts): kinds.json and its pictures (not the raw pixels).
copyFileSync(resolve(levels, 'kinds.json'), resolve(out, 'kinds.json'));
mkdirSync(resolve(out, 'kinds'), { recursive: true });
for (const f of readdirSync(resolve(levels, 'kinds'))) if (f.endsWith('.png')) copyFileSync(resolve(levels, 'kinds', f), resolve(out, 'kinds', f));

const { packTrail } = await import(resolve(import.meta.dirname, 'maps-run/trail-codec.js'));
const trailPacked = gzipSync(packTrail(JSON.parse(readFileSync(resolve(levels, 'tas.json'), 'utf8'))), { level: 9 });
writeFileSync(resolve(out, 'tas.trail.gz'), trailPacked);
console.log(`tas.trail.gz: ${(trailPacked.length / 1024) | 0} KB`);
// The run packed the way a cartridge keeps its data (maps-run's take-codec.js): the two nametable
// pages (2 KB, no mirroring copies) after the sprites and the palette.
const { packTake } = await import(resolve(import.meta.dirname, 'maps-run/take-codec.js'));
const packed = gzipSync(packTake(take, { oam: 16, pal: 272, nt: 304, ntSize: 2048 }).bytes, { level: 9 });
writeFileSync(resolve(out, 'take.pack.gz'), packed);
console.log(`take.pack.gz: ${(packed.length / 1024) | 0} KB`);
copyFileSync(resolve(repo, 'src/maps-run/sound.js'), resolve(out, 'maps-run/sound.js'));

const ways = JSON.parse(readFileSync(resolve(levels, 'tas.json'), 'utf8')).levels as Record<string, { frames: number }>;
writeFileSync(
  resolve(out, 'levels.json'),
  JSON.stringify(
    {
      word: 'world',
      levels: maps.map((l) => ({
        n: l.n,
        name: l.label,
        image: `maps/${l.pieces[0].src}.png`,
        width: Math.round(l.w),
        height: Math.round(l.h),
        run: Math.round((ways[l.n]?.frames ?? 0) / 60.0988),
      })),
    },
    null,
    1,
  ),
);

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
        b.onResolve({ filter: /^\/xrom-libs\/nes\// }, (a) => ({ path: resolve(repo, 'libs/nes', a.path.slice('/xrom-libs/nes/'.length)) }));
      },
    },
  ],
});
writeFileSync(
  resolve(out, 'index.html'),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Super Mario Bros. — maps</title></head>
<body><script>window.CART_PACK='cart.bin.gz'</script><script type="module" src="player.js"></script></body></html>
`,
);
console.log(`out: ${out}`);
