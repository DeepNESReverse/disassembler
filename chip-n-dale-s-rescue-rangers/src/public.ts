/**
 * The maps for xrom.dev: a folder of static files with no ROM in it (after TMNT II's).
 *   node --experimental-strip-types --no-warnings src/public.ts <dir>   (~/xrom/public/maps/chip-n-dale-s-rescue-rangers)
 *
 * The page is the shared maps page bundled with the run (src/play/player.js → one module,
 * player.js), fed cart.bin.gz instead of the ROM: the 256 KB of CHR with only the 1 KB banks the
 * game's frame is drawn from on every frame of the run (take.bin.gz) — the rest zero; the maps
 * themselves are pictures (render.ts; and joined, compose.ts). Beside it: the maps (maps.json), the
 * run, Chip's route (tas.json, and tas-joined.json on the joined maps), the items (items.json) and the objects table (kinds.json, kinds/: the Objects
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
const out = resolve(process.argv[2] ?? resolve(repo, 'out/public/chip-n-dale-s-rescue-rangers'));
const levels = resolve(repo, 'out/levels');
mkdirSync(resolve(out, 'maps-run'), { recursive: true });

const rom = romFile();
const chr = rom.subarray(16 + rom[4] * 0x4000, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const keep = new Uint8Array(chr.length / 0x400);

// The run's: every bank of the field's runs on every frame.
const take = gunzipSync(readFileSync(resolve(levels, 'take.bin.gz')));
const frames = take.readUInt32LE(4), size = take.readUInt16LE(8);
if (size !== SIZE) throw new Error(`take.bin.gz state is ${size} bytes, the layout ${SIZE}`);
const s = new Uint8Array(size);
for (let f = 0, o = 10; f <= frames; f++) {
  const count = take.readUInt16LE(o);
  o += 2;
  for (let k = 0; k < count; k++, o += 3) s[take.readUInt16LE(o)] = take[o + 2];
  o += 2 + 2 * take.readUInt16LE(o);
  // Every frame's, the cutscenes' too (the title, the screens between scenes: the page's cutscenes
  // switch); a bank past the cartridge's (a transition's stray write) is none.
  for (let r = 0; r < s[12]; r++) for (let i = 0; i < 8; i++) if (s[BANKS + 9 * r + 1 + i] < keep.length) keep[s[BANKS + 9 * r + 1 + i]] = 1;
}
const chrOut = new Uint8Array(chr.length);
for (let b = 0; b < keep.length; b++) if (keep[b]) chrOut.set(chr.subarray(b * 0x400, b * 0x400 + 0x400), b * 0x400);
writeFileSync(resolve(out, 'cart.bin.gz'), gzipSync(chrOut, { level: 9 }));
const kept = keep.reduce((a, b) => a + b, 0);
console.log(`cart.bin.gz: ${kept} of ${keep.length} CHR banks kept (${((100 * kept) / keep.length).toFixed(0)} %), no PRG`);

// The maps' pictures, the run, the route, the items, the objects table and its pictures.
const maps = JSON.parse(readFileSync(resolve(levels, 'maps.json'), 'utf8')).levels as { n: number; label: string; src: string; w: number; h: number; joined: { src: string } }[];
// Each zone twice: as the cartridge lays it out, and joined as a player walks it (src/compose.ts).
for (const l of maps) for (const src of [l.src, l.joined.src]) copyFileSync(resolve(levels, src), resolve(out, src));
for (const f of ['maps.json', 'items.json', 'kinds.json']) if (existsSync(resolve(levels, f))) copyFileSync(resolve(levels, f), resolve(out, f));
// The run's path packed (maps-run's trail-codec.js): the same points, ~1 % of the JSON once gzipped.
const { packTrail } = await import(resolve(import.meta.dirname, 'maps-run/trail-codec.js'));
const trailPacked = gzipSync(packTrail(JSON.parse(readFileSync(resolve(levels, 'tas.json'), 'utf8'))), { level: 9 });
writeFileSync(resolve(out, 'tas.trail.gz'), trailPacked);
console.log(`tas.trail.gz: ${(trailPacked.length / 1024) | 0} KB`);
const joinedPacked = gzipSync(packTrail(JSON.parse(readFileSync(resolve(levels, 'tas-joined.json'), 'utf8'))), { level: 9 });
writeFileSync(resolve(out, 'tas-joined.trail.gz'), joinedPacked);
console.log(`tas-joined.trail.gz: ${(joinedPacked.length / 1024) | 0} KB`);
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
      word: 'zone',
      levels: maps.map((l) => ({
        n: l.n,
        name: l.label,
        image: l.src,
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
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Chip 'n Dale Rescue Rangers — maps</title></head>
<body><script>window.CART_PACK='cart.bin.gz'</script><script type="module" src="player.js"></script></body></html>
`,
);
console.log(`out: ${out}`);
