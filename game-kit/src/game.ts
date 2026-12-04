/**
 * The game a kit tool works on: `game.json` in the game's folder (the folder is `GAME_DIR`, else the
 * current directory — every tool is run from the game's folder:
 * `node --experimental-strip-types --no-warnings libs/kit/src/sync.ts`).
 *
 * game.json (bin/new-game.mjs writes it; only `slug`, `title`, `rom`, `fm2` are needed at first):
 *   slug, title         the xrom slug (the folder's name) and the game's name
 *   rom                 the cartridge, read in place (`~` allowed); `<SLUG>_ROM` overrides it
 *   fm2                 the TAS, relative to the folder (fceux/<author>-<slug>.fm2)
 *   tas                 { id: "6861M", author: "Tompa", frames } — the credit and the links
 *   machine             MachineOptions (machine.ts, DESYNC.md): only what differs from the defaults
 *   run                 { first: 0, padsAt: 241 | 240, stateEvery: 1000 } — Run's frame origin, where
 *                       the pads change (240: Front Line, Thexder) and the state cache's step
 *   sync                { off: 0, at240: true, ignore: ["200-2ff"] } — sync.ts' defaults
 *   setup               a module of the game's ("src/setup.ts") whose `setup(m, run?)` hooks the machine
 *                       (pins, hooks); its source is part of the state cache's key
 *   maps                { port, fieldTop, fieldLines, levelWord, place: "src/place.ts", … } (maps/*.ts)
 *   finish              { previews, vgmaps, xrom } (bin/finish.mjs)
 */
import { readFileSync, existsSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import type { MachineOptions } from './machine.ts';

export interface Game {
  slug: string;
  title: string;
  rom: string;
  fm2: string;
  tas?: { id?: string; author?: string; frames?: number; url?: string };
  machine?: Partial<MachineOptions>;
  run?: { first?: number; padsAt?: 240 | 241; stateEvery?: number };
  sync?: { off?: number; at240?: boolean; ignore?: string[] };
  setup?: string;
  maps?: Record<string, unknown>;
  finish?: Record<string, unknown>;
  /** The game's folder (absolute; not in the file). */
  dir: string;
}

let cached: Game | null = null;

/** The game's folder: `GAME_DIR` or the current directory. */
export function gameDir(): string {
  return resolve(process.env.GAME_DIR ?? process.cwd());
}

export function game(): Game {
  if (cached) return cached;
  const dir = gameDir();
  const file = resolve(dir, 'game.json');
  if (!existsSync(file)) throw new Error(`no game.json in ${dir}: run the kit's tools from the game's folder (or set GAME_DIR)`);
  const g = JSON.parse(readFileSync(file, 'utf8')) as Game;
  g.dir = dir;
  return (cached = g);
}

/** A path of the game's folder. */
export function inGame(...parts: string[]): string {
  return resolve(game().dir, ...parts);
}

/** Hex ranges as game.json writes them ("200-2ff", "552") → the cells. */
export function cellsOf(list: string[] = []): Set<number> {
  const out = new Set<number>();
  for (const s of list) {
    const [a, b] = s.split('-').map((h) => parseInt(h, 16));
    for (let x = a; x <= (b ?? a); x++) out.add(x);
  }
  return out;
}

/** Whether the module at `url` (its `import.meta.url`) is the script node was started with — through the game's libs/kit link too. */
export function isMain(url: string): boolean {
  return !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url));
}
