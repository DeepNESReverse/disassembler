/**
 * The hospital's short (src/play/hospital-story.html): its module bundled with the player's scene3d.ts,
 * and what it reads beside it, into out/levels/hospital-story/ (served by src/play/server.ts as
 * /levels/hospital-story/). The page itself: http://127.0.0.1:4330/src/play/hospital-story.html.
 *
 *   node --experimental-strip-types --no-warnings src/hospital-story.ts [~/xrom/public/maps/terminator-2-judgment-day]
 *
 * The take and the cartridge's CHR as the 3D chapter has them (src/public.ts's take.pack.gz and
 * cart.bin.gz, from the xrom folder given), world.json (src/world.ts), and the workshop's hospital
 * music (/music/terminator2 #05) as music.json.
 */
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname, '..');
const xrom = process.argv[2] ?? resolve(homedir(), 'xrom/public/maps/terminator-2-judgment-day');
const out = resolve(REPO, 'out/levels/hospital-story');
mkdirSync(out, { recursive: true });
for (const f of ['take.pack.gz', 'cart.bin.gz']) copyFileSync(resolve(xrom, f), resolve(out, f));
copyFileSync(resolve(REPO, 'world.json'), resolve(out, 'world.json'));
copyFileSync(resolve(homedir(), 'battletoads_mega_hack copy/battletoads-tools-next/public/tracks/terminator2/notes/05_song.json'), resolve(out, 'music.json'));
const esbuild = createRequire(resolve(REPO, 'libs/nes/package.json'))('esbuild');
await esbuild.build({
  entryPoints: [resolve(REPO, 'src/play/hospital-story.js')],
  bundle: true,
  format: 'esm',
  outfile: resolve(out, 'story.js'),
  logLevel: 'warning',
  target: 'es2022',
});
console.log(`${out}: story.js, take.pack.gz, cart.bin.gz, world.json, music.json`);
