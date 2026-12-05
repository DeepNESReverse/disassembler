/**
 * The 3D scenes for xrom.dev's 3D chapter (the user, 2026-12-06): the police station
 * (src/play/police-3d.html) and Los Angeles, 1984 (src/play/la-3d.html, the kit's scene3d.js) as
 * static pages in the public maps folder's 3d/ — run after the kit's public.ts, which writes the
 * pictures, maps.json and the run (take.pack.gz, cart.bin.gz) they use.
 *
 *   node --experimental-strip-types --no-warnings src/public-3d.ts ~/xrom/public/maps/terminator-the
 *
 * <dir>/3d/index.html the police station, <dir>/3d/la.html Los Angeles; each page's module bundled by
 * esbuild (3d/police.js, 3d/la.js), its base the maps folder (`<base href="../">`, so the adapter's
 * PUBLIC paths — '' for the pictures, 'take.pack.gz', window.CART_PACK — find the maps' files); the
 * rooms behind the doors (out/levels/rooms/: the headless shots of src/experiments/room-shots.ts and
 * rooms.json) in <dir>/rooms/, the doors' links (src/play/police-doors.json) in <dir>/.
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname, '..');
const out = process.argv[2];
if (!out) throw new Error('usage: public-3d.ts <dir>  (~/xrom/public/maps/terminator-the)');
const dir = resolve(out);
mkdirSync(resolve(dir, '3d'), { recursive: true });
mkdirSync(resolve(dir, 'rooms'), { recursive: true });

const rooms = resolve(REPO, 'out/levels/rooms');
for (const f of readdirSync(rooms)) copyFileSync(resolve(rooms, f), resolve(dir, 'rooms', f));
copyFileSync(resolve(REPO, 'src/play/police-doors.json'), resolve(dir, 'police-doors.json'));

const esbuild = createRequire(resolve(REPO, 'libs/nes/package.json'))('esbuild');
const roots = {
  name: 'roots',
  setup(b: { onResolve: (o: { filter: RegExp }, f: (a: { path: string }) => { path: string }) => void }) {
    b.onResolve({ filter: /^\/(src|libs)\// }, (a) => ({ path: resolve(REPO, a.path.slice(1)) }));
  },
};
const MODULE = /<script type="module">([\s\S]*?)<\/script>/;

for (const [page, name, html] of [
  ['src/play/police-3d.html', 'police', 'index.html'],
  ['src/play/la-3d.html', 'la', 'la.html'],
] as const) {
  const source = readFileSync(resolve(REPO, page), 'utf8');
  const code = source.match(MODULE)?.[1];
  if (!code) throw new Error(`${page}: no module script`);
  await esbuild.build({
    stdin: { contents: code, resolveDir: resolve(REPO, 'src/play'), loader: 'js', sourcefile: page },
    bundle: true,
    format: 'esm',
    minify: true,
    outfile: resolve(dir, '3d', `${name}.js`),
    logLevel: 'warning',
    target: 'es2022',
    plugins: [roots],
  });
  // The page as written, its comment dropped, its module the bundle; based on the maps folder.
  const page2 = source
    .replace(/<!--[\s\S]*?-->\n?/, '')
    .replace('<head>', `<head>\n<base href="../">\n<script>window.CART_PACK='cart.bin.gz'</script>`)
    .replace(MODULE, `<script type="module" src="3d/${name}.js"></script>`);
  writeFileSync(resolve(dir, '3d', html), page2);
}
console.log(`${dir}/3d: index.html (the police station), la.html (Los Angeles, 1984); rooms/, police-doors.json`);
