/**
 * The 3D chapter for xrom.dev (the user, 2026-12-07: "как мы делали для Терминатора и Dirty Harry"):
 * levels 1-4 as the browser player's 3D scenes (world.json, src/world.ts) with goofydylan8's TAS going
 * through them (src/play/t2-3d.html, .js). Run after src/public.ts, whose take.pack.gz and cart.bin.gz
 * in the maps folder the page reads (`../`), and after src/world.ts and src/ram3d.ts.
 *
 *   node --experimental-strip-types --no-warnings src/public-3d.ts ~/xrom/public/maps/terminator-2-judgment-day
 *
 * <dir>/3d/: index.html, t2-3d.js (the page's module bundled by esbuild with the player's scene3d.ts),
 * world.json, ram3d.bin.gz, thumbs/ (out/levels/3d-thumbs), and every picture world.json names
 * (out/levels/… → 3d/…); and <dir>/player.js, the Run chapter's module, whose "3D" switch shows them.
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const REPO = resolve(import.meta.dirname, '..');
const out = process.argv[2];
if (!out) throw new Error('usage: public-3d.ts <dir>  (~/xrom/public/maps/terminator-2-judgment-day)');
const dir = resolve(out, '3d');
mkdirSync(dir, { recursive: true });

const world = readFileSync(resolve(REPO, 'world.json'), 'utf8');
writeFileSync(resolve(dir, 'world.json'), world);
const pictures = new Set<string>();
(function walk(v: unknown) {
  if (typeof v === 'string') { if (/\.png$/.test(v)) pictures.add(v); }
  else if (Array.isArray(v)) v.forEach(walk);
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (/\.png$/.test(k)) pictures.add(k); walk(x); }
})(JSON.parse(world));
for (const p of pictures) {
  const to = resolve(dir, p.replace(/^out\/levels\//, ''));
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(resolve(REPO, p), to);
}
copyFileSync(resolve(REPO, 'out/levels/ram3d.bin.gz'), resolve(dir, 'ram3d.bin.gz'));
// The scenes' pictures for the chapter's first page (shot from the scenes, out/levels/3d-thumbs).
mkdirSync(resolve(dir, 'thumbs'), { recursive: true });
for (const f of readdirSync(resolve(REPO, 'out/levels/3d-thumbs'))) copyFileSync(resolve(REPO, 'out/levels/3d-thumbs', f), resolve(dir, 'thumbs', f));

const esbuild = createRequire(resolve(REPO, 'libs/nes/package.json'))('esbuild');
await esbuild.build({
  entryPoints: [resolve(REPO, 'src/play/t2-3d.js')],
  bundle: true,
  format: 'esm',
  minify: true,
  outfile: resolve(dir, 't2-3d.js'),
  logLevel: 'warning',
  target: 'es2022',
});
// The Run chapter's module again (as src/public.ts bundles it): its "3D" switch opens these scenes.
await esbuild.build({
  entryPoints: [resolve(REPO, 'src/play/player.js')],
  bundle: true, format: 'esm', minify: true, outfile: resolve(out, 'player.js'), logLevel: 'warning', target: 'es2022',
  plugins: [{
    name: 'roots',
    setup(b: { onResolve: (o: { filter: RegExp }, f: (a: { path: string }) => { path: string }) => void }) {
      b.onResolve({ filter: /^\/(src|libs)\// }, (a) => ({ path: resolve(REPO, a.path.slice(1)) }));
    },
  }],
});
const page = readFileSync(resolve(REPO, 'src/play/t2-3d.html'), 'utf8')
  .replace(/<!--[\s\S]*?-->\n?/, '')
  .replace('src="/src/play/t2-3d.js"', 'src="t2-3d.js"');
writeFileSync(resolve(dir, 'index.html'), page);
console.log(`${dir}: index.html, t2-3d.js, world.json, ram3d.bin.gz, ${pictures.size} pictures`);
