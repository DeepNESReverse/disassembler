/**
 * What the kit's maps server runs after the seams are saved (game.json maps.mapsScript; POST /seams
 * writes seams.json first): level 1's plan anew with the pieces moved (src/level1-3d.ts →
 * out/levels/level1-3d.json), the site's 3D page and its copy of the plan (src/public-3d.ts →
 * ~/xrom/public/maps/dirty-harry/3d, level1-3d.json), and the browser player's world file, which
 * takes the plan from there (~/xrom-libs/player/scripts/worlds.mjs → worlds/dirty-harry.json).
 *
 *   node --experimental-strip-types --no-warnings src/plan-save.ts
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname, '..');
const run = (cwd: string, ...args: string[]) => execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings', ...args], { cwd, stdio: 'inherit' });
run(REPO, 'src/level1-3d.ts');
const site = resolve(homedir(), 'xrom/public/maps/dirty-harry');
if (existsSync(site)) run(REPO, 'src/public-3d.ts', site);
const player = process.env.XROM_PLAYER ?? resolve(homedir(), 'xrom-libs/player');
if (existsSync(resolve(player, 'scripts/worlds.mjs'))) run(player, 'scripts/worlds.mjs');
