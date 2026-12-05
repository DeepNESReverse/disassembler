/**
 * The picture a shared link of the game shows on xrom (after The Blues Brothers' src/art.ts), 1200 ×
 * 630: the logo ×2 and Scrooge ×5 (the art from src/xrom-art.ts) on the site's dark at the left, two
 * 256-wide strips of the maps at the right — Niagara's falls (out/levels/0.png, x 896, y 240) and
 * Scotland's castle (out/levels/4.png, x 768, y 0) — 630 high each.
 *   node --experimental-strip-types --no-warnings src/og.ts <art dir>   (~/xrom/public/art/ducktales-2)
 */
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const art = resolve(process.argv[2] ?? 'out/art');
execFileSync('python3', ['-c', `
import sys
from PIL import Image
art, m0, m4 = sys.argv[1:4]
og = Image.new('RGBA', (1200, 630), (17, 17, 17, 255))
logo = Image.open(art + '/logo.png').convert('RGBA'); logo = logo.resize((logo.width * 2, logo.height * 2), Image.NEAREST)
hero = Image.open(art + '/hero.png').convert('RGBA'); hero = hero.resize((hero.width * 5, hero.height * 5), Image.NEAREST)
og.alpha_composite(logo, (320 - logo.width // 2, 120))
og.alpha_composite(hero, (320 - hero.width // 2, 120 + logo.height + 40))
for path, x, y, at in ((m0, 896, 240, 640), (m4, 768, 0, 920)):
    strip = Image.open(path).convert('RGBA').crop((x, y, x + 256, y + 630))
    og.alpha_composite(strip, (at, 0))
og.convert('RGB').save(art + '/og.png')
`, art, resolve('out/levels/0.png'), resolve('out/levels/4.png')]);
console.log(`${art}/og.png`);
