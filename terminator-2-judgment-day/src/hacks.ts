/**
 * The hacks for xrom.dev (its Hacks chapter): cheats.json's cheats, each with what it gives, what the
 * game does without it, and a short clip of it at work — the headless NES from a frame of the run,
 * the cheats on, the pads scripted — so a visitor sees at once what a code does.
 *   node --experimental-strip-types --no-warnings src/hacks.ts <dir>   (e.g. ~/xrom/public/hacks/terminator-2-judgment-day)
 *
 * Out: <dir>/hacks.json and per clip <id>.mp4 (H.264, the NES picture ×2 by nearest pixels, no sound,
 * 60 fps — small and sharp) with <id>.png, its poster (the frame that shows it best, 256 × 240), and
 * for the poses two stills of the T-800. The clips go through the player's own Cheats
 * (alien-3/src/play/cheats.ts) with the codes of cheats.json: what is shown is what the codes do.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { Cheats, type CheatFile } from '../../alien-3/src/play/cheats.ts';
import { Run } from './run.ts';

const out = resolve(process.argv[2] ?? 'out/hacks');
mkdirSync(out, { recursive: true });
const file = JSON.parse(readFileSync('cheats.json', 'utf8')) as CheatFile;
const only = process.argv[3]?.split(',');

const R = 128, L = 64, B = 2, A = 1;
/** A pad script: [frames, buttons] in turn. */
type Pads = [number, number][];
const taps = (frames: number, held = 0): Pads => Array.from({ length: Math.ceil(frames / 12) }, () => [[2, held | B], [10, held]] as Pads).flat();

interface Clip {
  /** The cheats on (with their needs, as the player turns them on). */
  cheats: string[];
  /** The run's frame the clip starts from, the pads from there, and which frames are shown. */
  from: number;
  pads: Pads;
  show: [number, number];
  /** The poster's frame. */
  poster: number;
  /** The lines shown, [first, count]: the band where it happens (the sky above is empty). */
  band: [number, number];
  /** The columns shown, [first, count] (all 256 when not said): the action's, a little larger. */
  cols?: [number, number];
  /**
   * Shown against the game: the same frames twice, the game as it is above (the clip's cheats but
   * the hack's own) and with the hack below, a grey line between.
   */
  compare?: boolean;
  /**
   * Instead of `compare`: several runs side by side — each its own cheats (the first, the game) —
   * across (`side`, for what goes up and down) or one above the other, and what the page says of
   * their order.
   */
  variants?: string[][];
  side?: boolean;
  /** Each run's name, written on its own part of the clip (a compare's: the game, with it). */
  labels?: string[];
  /** The names at the parts' bottom left corners (the top shows what matters: the energy bar). */
  labelsBelow?: boolean;
  /** What is said under the clip besides. */
  caption?: string;
  /** RAM cells set at `from`, in every run alike (a scene the run never has, said so in the caption). */
  ram?: Record<number, number>;
}

interface Hack {
  id: string;
  /** cheats.json's cheats it is made of. */
  of: string[];
  name: string;
  gives: string;
  game: string;
  clip?: Clip;
  /** A still instead of a clip: one frame (the cheats named on), cut to its band. */
  still?: { from: number; pads: Pads; frame: number; band: [number, number]; cheats: string[]; label: string };
  fceuxOnly?: string;
}

const HACKS: Hack[] = [
  {
    id: 'gun',
    of: ['gun'],
    name: 'A gun from the first screen',
    gives: 'B fires instead of punching, on every level — pick below which gun he holds.',
    game: 'Level 1 is fists only — the first gun waits at the end of the bar.',
    clip: { cheats: ['gun', 'ammo', 'pose-big'], from: 1535, pads: [[3, R], ...taps(150)], show: [1536, 1690], poster: 1560, band: [88, 128] },
  },
  {
    id: 'ammo',
    of: ['ammo'],
    name: 'Rounds never run out',
    gives: 'The count of rounds stays where it is: every shot is free, and the gun is never taken away.',
    game: 'A gun comes with a few dozen rounds; when the last is fired, the T-800 is back to his fists.',
    clip: { cheats: ['ammo'], from: 13070, pads: [[2, R], ...taps(200)], show: [13083, 13250], poster: 13150, band: [16, 200] },
  },
  {
    id: 'pose',
    of: ['pose-big', 'pose-bar'],
    name: 'Which gun he holds',
    gives: 'The T-800 holds Cyberdyne’s big gun, or the bar’s shotgun at the shoulder — one or the other.',
    game: 'Fists until the bar; its shotgun at the shoulder until Cyberdyne.',
  },
  {
    id: 'level-1',
    of: ['level-1'],
    name: 'Level 1’s enemies die of one shot',
    gives: 'Every biker and thug of the truck stop and the bar falls to a single bullet, from any distance.',
    game: 'Level 1’s enemies only ever feel a fist: a shot goes through them, and a biker in a white vest takes six punches.',
    clip: { cheats: ['gun', 'ammo', 'pose-big', 'level-1'], from: 1800, pads: [[2, R], [10, 0], ...taps(110)], show: [1811, 1900], poster: 1846, band: [88, 128] },
  },
  {
    id: 'boss',
    of: ['boss'],
    name: 'The bar’s boss takes bullets',
    gives: 'Each shot takes a point of his health — seven bring him down, from across the bar.',
    game: 'He only takes a punch, and only from close up.',
    clip: { cheats: ['gun', 'ammo', 'pose-big', 'level-1', 'boss'], from: 8478, pads: [[3, R], ...taps(130)], show: [8516, 8600], poster: 8560, band: [56, 128] },
  },
  {
    id: 'biker',
    of: ['biker'],
    name: 'The biker on a motorbike can be shot',
    gives: 'One bullet and he blinks out, like any enemy the game kills.',
    game: 'He cannot be hurt at all: he runs the T-800 down, rides off and comes back — you can only jump him.',
    clip: { cheats: ['gun', 'ammo', 'pose-big', 'biker'], from: 6690, pads: [[2, R], [12, 0], ...taps(24), [60, 0]], show: [6705, 6772], poster: 6712, band: [156, 60], cols: [111, 145] },
  },
  {
    id: 'start',
    of: ['start-bar', 'start-bike', 'start-hospital', 'start-cyberdyne', 'start-mill'],
    name: 'Start on any level',
    gives: 'A new game begins on the level you pick — the bar, the bike, the hospital, Cyberdyne or the steel mill — with its own scenes first (Start through them) and the gun the game gives there. The levels after it follow as in the game.',
    game: 'Always the truck stop first, and every level in turn.',
  },
  {
    id: 'kill-all',
    of: ['kill-all'],
    name: 'B kills every enemy at once',
    gives: 'One press of the punch (or the shot) and every guard, biker, SWAT officer and orderly about blinks out, as the game’s fallen do; the truck stop’s bikers count off their wave.',
    game: 'One enemy at a time, and a biker in a white vest takes six punches. (The T-1000 and the bosses are left to their own ends.)',
    // Three bikers about the T-800 at the truck stop; B at 1 720 and all three fall.
    clip: { cheats: ['kill-all'], from: 1700, pads: [[6, -1], [14, 0], [2, B], [60, 0]], show: [1712, 1770], poster: 1724, band: [48, 176] },
    fceuxOnly: 'Besides its two Genie codes it keeps a small routine in the console’s RAM, in cells the game never uses: the Lua script does it; by hand, add the 59 address:value cheats too (Tools › Cheats). A Game Genie alone cannot do it.',
  },
  {
    id: 'punch-speed',
    of: ['punch-fast', 'punch-faster'],
    name: 'Faster fists',
    gives: 'The punches come twice or three times as fast — 7½ or 11½ a second — still left, right, left as you press B.',
    game: 'A punch takes a quarter of a second, 4 a second at most. (A biker reels after each blow and takes none meanwhile, so the faster fists land more, not all.)',
    // B every other frame, the thug before him at the truck stop's start.
    clip: { cheats: ['punch-fast'], from: 1640, pads: [[2, R], ...Array.from({ length: 50 }, () => [[1, B], [1, 0]] as Pads).flat()], show: [1644, 1730], poster: 1660, band: [76, 60], cols: [72, 128], variants: [[], ['punch-fast'], ['punch-faster']], labels: ['the game', 'faster', 'much faster'] },
    fceuxOnly: 'Besides its two Genie codes it keeps a small routine in the console’s RAM, in cells the game never uses: the Lua script does it; by hand, add its 11 or 18 address:value cheats too (Tools › Cheats).',
  },
  {
    id: 'boss-all',
    of: ['boss-all'],
    name: 'Every enemy of level 1 is the bar’s boss',
    gives: 'The truck stop’s and the bar’s bikers — on foot, in vests, on motorbikes — come as the bar’s boss, fighting as he does, three and four at once. Killed, one blinks out and counts off its wave as a biker does; only the real boss at the bar’s end ends the level.',
    game: 'Bikers with bats and chains; the boss waits alone at the end of the bar.',
    // The truck stop's first wave, the T-800 standing (immortal, so the bosses cannot end it).
    clip: { cheats: ['boss-all', 'immortal'], from: 1300, pads: [[420, 0]], show: [1520, 1700], poster: 1640, band: [88, 128], compare: true },
    fceuxOnly: 'Besides its six Genie codes it keeps a small routine in the console’s RAM, in cells the game never uses: the Lua script does it; by hand, add the 11 address:value cheats too (Tools › Cheats). A Game Genie alone cannot do it.',
  },
  {
    id: 'jump-shot',
    of: ['jump-shot'],
    name: 'Shoot in the jump',
    gives: 'B fires in the air too, and the jump goes on along its arc.',
    game: 'B does nothing in the air.',
    // From 2100 the camera stays: a jump in place, B 8 frames up, and a biker falls to the shot (2132).
    clip: { cheats: ['gun', 'ammo', 'pose-big', 'level-1', 'jump-shot'], from: 2100, pads: [[2, R], [2, A], [6, A], [1, A | B], [11, A], [60, 0]], show: [2101, 2150], poster: 2112, band: [48, 112] },
    fceuxOnly: 'Besides its three Genie codes it keeps a small routine in the console’s RAM, in cells the game never uses: the Lua script does it; by hand, add the 23 address:value cheats too (Tools › Cheats). A Game Genie alone cannot do it.',
  },
  {
    id: 'power',
    of: ['power'],
    name: 'The strongest shot, five at once',
    gives: 'Every gun fires as Cyberdyne’s at full power, five bullets in the air at a time.',
    game: 'The power grows with what the T-800 picks up; the bar’s shotgun fires two at a time.',
    clip: { cheats: ['gun', 'ammo', 'pose-big', 'power'], from: 1535, pads: [[3, R], ...taps(150)], show: [1536, 1690], poster: 1575, band: [88, 128] },
  },
  {
    id: 'immortal',
    of: ['immortal'],
    name: 'Immortal',
    gives: 'Bullets, fists and bikes pass through his health: the energy bar never goes down.',
    game: 'Every blow takes a piece of the energy bar; at the end of it, the T-800 is terminated.',
    clip: { cheats: ['immortal'], from: 7298, pads: [[160, 0]], show: [7300, 7445], poster: 7420, band: [16, 200], compare: true, labelsBelow: true },
  },
  {
    id: 'lives',
    of: ['lives'],
    name: 'Lives never run out',
    gives: 'Terminated as often as you like: he is back on the spot, with no life spent.',
    game: 'Four lives, then the game is over.',
    still: { from: 2478, pads: [[400, 0]], frame: 2850, band: [56, 72], cheats: [], label: 'Terminated — and no life spent' },
  },
  {
    id: 'walk',
    of: ['walk', 'walk-fast'],
    name: 'Walks faster',
    gives: 'Pick how much: ×1.5 (3 pixels a frame for 2) or ×2.5 (5), the camera keeping up.',
    game: 'A steady walk — there is no run in this game.',
    clip: { cheats: ['walk'], from: 12968, pads: [[12, 0], [90, R]], show: [12970, 13022], poster: 13016, band: [160, 56], variants: [[], ['walk'], ['walk-fast']], labels: ['the game', 'faster', 'much faster'] },
  },
  {
    id: 'jump-high',
    of: ['jump-high', 'jump-higher', 'jump-highest'],
    name: 'Jumps higher',
    gives: 'Pick how high: ×1.8 (48 pixels up for 26), ×3 (77), or to the top of the screen (113).',
    game: 'A jump of 26 pixels.',
    clip: { cheats: ['jump-high'], from: 1700, pads: [[12, A], [90, 0]], show: [1700, 1775], poster: 1736, band: [0, 140], cols: [84, 72], variants: [[], ['jump-high'], ['jump-higher'], ['jump-highest']], side: true, labels: ['the game', '×1.8', '×3', 'the top'] },
  },
  {
    id: 'jump-far',
    of: ['jump-far', 'jump-farther'],
    name: 'Jumps farther',
    gives: 'Pick how far: ×1.5 (3 pixels a frame in the air for 2) or ×2.5 (5), the camera keeping up.',
    game: 'About 70 pixels across in a jump.',
    clip: { cheats: ['jump-far'], from: 13070, pads: [[12, A | R], [50, R]], show: [13070, 13115], poster: 13098, band: [144, 72], variants: [[], ['jump-far'], ['jump-farther']], labels: ['the game', 'farther', 'much farther'] },
  },
  {
    id: 'punch',
    of: ['punch'],
    name: 'One punch knocks a biker out',
    gives: 'Level 1’s bikers and thugs fall at the first punch (the game above, the hack below).',
    game: 'A thug takes four punches, a biker in a white vest six. With the gun codes on, B fires instead.',
    clip: { cheats: ['punch'], from: 1640, pads: [[2, R], ...taps(100)], show: [1640, 1730], poster: 1662, band: [88, 128], compare: true },
  },
  {
    id: 'reel-short',
    of: ['reel-short'],
    name: 'The bikers take blows faster',
    gives: 'After a blow a biker reels only a moment and can be hit again at once — even while he winds up his bat. With the faster fists a biker goes down in a third of a second.',
    game: 'A biker reels for a quarter of a second after each blow and takes none meanwhile, nor while he winds up: faster fists hit the air.',
    // The thug before the T-800 at the truck stop's start, both with the much faster fists: he falls at 1 724 above, 1 667 below.
    clip: { cheats: ['punch-faster', 'reel-short'], from: 1640, pads: [[2, R], ...Array.from({ length: 45 }, () => [[1, B], [1, 0]] as Pads).flat()], show: [1640, 1730], poster: 1660, band: [76, 60], cols: [72, 128], compare: true, labels: ['the much faster fists', 'with it too'] },
  },
  {
    id: 'unlock',
    of: ['unlock'],
    name: 'Level 1’s screen never locks',
    gives: 'The truck stop and the bar are open to their ends from the start: walk straight on to the bar’s door (at the very end: jump onto the step at the back, then up).',
    game: 'The screen stops at each wave of bikers until all of it is beaten — six waves at the truck stop, three in the bar.',
    clip: { cheats: ['unlock'], from: 1200, pads: [[300, -1], [700, R]], show: [1905, 2125], poster: 2000, band: [104, 112] }, // 1 876-2 206: no blow, 2 px every frame — past the first wave's stop (x 692)
  },
  {
    id: 'bar-boss',
    of: ['bar-boss'],
    name: 'The bar starts at its boss',
    gives: 'Into the bar and walk on: its boss comes out at once, and his fall ends the level.',
    game: 'Two waves of bikers first, each holding the screen until it is beaten.',
    clip: { cheats: ['bar-boss'], from: 6700, pads: [[90, -1], [700, R]], show: [7200, 7330], poster: 7300, band: [64, 160], compare: true },
  },
  {
    id: 'noclip',
    of: ['noclip'],
    name: 'The bike rides through everything',
    gives: 'Cars, the crate, the oil, the gates and the T-1000’s truck pass through: let go of the pad and the bike rides the whole channel to its end.',
    game: 'Each car or crate hit takes energy, a wrong lane at a gate or a jump into a wall ends the bike, and the truck behind rams it.',
    clip: { cheats: ['noclip'], from: 9460, pads: [[400, 0]], show: [9580, 9730], poster: 9604, band: [40, 176], compare: true },
  },
  {
    id: 'bike-slow',
    of: ['bike-slow'],
    name: 'The bike rides slower',
    gives: 'Half speed through the flood channel — more time to see a car, a crate or a gate coming. Hold A and it speeds up as before.',
    game: 'The bike never goes below its starting speed: 4 pixels a frame, A only makes it faster.',
    // Both with the no-clip, so neither crashes: the same road, at its two speeds.
    clip: { cheats: ['noclip', 'bike-slow'], from: 9400, pads: [[460, 0]], show: [9580, 9730], poster: 9640, band: [40, 176], compare: true, labels: ['the game’s speed', 'with it'], caption: 'both with the no-clip' },
  },
  {
    id: 'elevator',
    of: ['elevator'],
    name: 'The elevator needs no card',
    gives: 'Up at an elevator door and it rides, card or no card.',
    game: 'Every ride takes a key card found on that floor; without a new one the door stays shut.',
    clip: { cheats: ['elevator'], from: 13575, pads: [[10, 0], [6, 16], [24, 0], [6, 16], [80, 0]], show: [13580, 13690], poster: 13640, band: [96, 120], compare: true },
  },
  {
    id: 't1000',
    of: ['t1000'],
    name: 'The T-1000 dies of the first blow',
    gives: 'In the hospital one shot or one punch and the T-1000 is gone for good.',
    game: 'Shots only knock him back; after enough he splashes apart and pulls himself together again. (His fights in the steel mill are the game’s own wrestling: no code changes them.)',
    clip: { cheats: ['t1000'], from: 16810, pads: [[2, R], ...taps(100)], show: [16826, 16905], poster: 16846, band: [16, 80], compare: true },
  },
  {
    id: 't1000-speed',
    of: ['t1000-fast', 't1000-faster'],
    name: 'The T-1000 walks faster',
    gives: 'He comes at the T-800 at 3 or 4 pixels a frame — faster than the T-800 walks (2): no walking away from him.',
    game: '1¼ pixels a frame — a step of 1, and of 2 every fourth frame — but for one floor of the hospital, where he already walks 3 (there the faster code changes nothing, the much faster one makes it 4).',
    // A guard made a T-1000 (the hospital's first floor, where the game's T-1000 walks 1¼), the T-800 standing: the three from the same frame.
    clip: { cheats: ['t1000-guards', 'immortal'], from: 12970, pads: [[200, 0]], show: [13020, 13110], poster: 13060, band: [120, 104], variants: [['t1000-guards', 'immortal'], ['t1000-guards', 'immortal', 't1000-fast'], ['t1000-guards', 'immortal', 't1000-faster']], labels: ['the game', 'faster', 'much faster'], caption: 'with the guards as T-1000s, so that one walks in at the start' },
  },
  {
    id: 't1000-guards',
    of: ['t1000-guards'],
    name: 'The hospital’s guards are T-1000s',
    gives: 'Every guard of the hospital comes as the policeman T-1000: he walks at the T-800, shoots, and splashes apart and pulls himself together when beaten. Doors, the elevator and the hospital’s own T-1000s stay as they are.',
    game: 'Guards with pistols; the T-1000 comes only a few times. (Cyberdyne’s guards stay guards: its sprites have no T-1000.)',
    // The first guard of the hospital walks in from the right (12 988); the run's own pads.
    clip: { cheats: ['t1000-guards', 'immortal'], from: 12970, pads: [[160, -1]], show: [12990, 13140], poster: 13060, band: [120, 104], compare: true },
    fceuxOnly: 'Besides its two Genie codes it keeps a small routine in the console’s RAM, in cells the game never uses: the Lua script does it; by hand, add the 17 address:value cheats too (Tools › Cheats). A Game Genie alone cannot do it.',
  },
  {
    id: 'deposit-all',
    of: ['deposit-all'],
    name: 'One delivery counts as all ten bombs',
    gives: 'The first bombs left at the deposit start the planting — “10 barrels charged, now position charges” — no hunt for the other eight.',
    game: 'All ten bombs, gathered through the labs, must be brought to the deposit before the planting starts.',
    clip: { cheats: ['deposit-all'], from: 21300, pads: [[31, -1], [500, 0]], show: [21340, 21720], poster: 21660, band: [24, 164], cols: [16, 176], compare: true },
  },
  {
    id: 'carry-all',
    of: ['carry-all'],
    name: 'Carry all the bombs at once',
    gives: 'Standing at the deposit, the T-800 takes every bomb — one trip instead of five.',
    game: 'Two bombs at a time, back and forth between the deposit and the labs.',
    clip: { cheats: ['carry-all'], from: 30336, pads: [[60, 0]], show: [30350, 30385], poster: 30360, band: [120, 96], cols: [0, 208], compare: true },
  },
  {
    id: 'carry-more',
    of: ['carry-more'],
    name: 'Pick up more than three bombs',
    gives: 'The T-800 picks up every bomb he passes — all ten can be carried to the deposit in one trip.',
    game: 'Three bombs at most in his hands: the fourth stays where it lies until he has left some at the deposit.',
    clip: { cheats: ['carry-more'], from: 25770, pads: [[80, -1]], show: [25771, 25850], poster: 25820, band: [72, 96], compare: true, ram: { 0x73e: 3 }, caption: 'both start with three bombs in hand, just before the bomb he takes here' },
  },
  {
    id: 'timer',
    of: ['timer'],
    name: 'The bomb timer stops',
    gives: 'The 80 seconds to plant the bombs never run down.',
    game: 'Eighty seconds; at zero the T-800 is terminated.',
    clip: { cheats: ['timer'], from: 29960, pads: [[200, 0]], show: [29961, 30140], poster: 30130, band: [112, 56], cols: [8, 104], compare: true },
  },
];

/** The page's groups: the T-800's own, then each level's. */
const GROUP_OF: Record<string, string> = {
  start: 'Levels',
  gun: 'The T-800', ammo: 'The T-800', pose: 'The T-800', power: 'The T-800',
  // Those that keep a routine in the console's RAM: FCEUX's Lua script (or its RAM cheats), not a Genie alone.
  'jump-shot': 'Lua scripts', 'kill-all': 'Lua scripts', 'punch-speed': 'Lua scripts', 'boss-all': 'Lua scripts', 't1000-guards': 'Lua scripts',
  immortal: 'The T-800', lives: 'The T-800', walk: 'The T-800', 'jump-high': 'The T-800', 'jump-far': 'The T-800',
  'level-1': 'Level 1 — the truck stop and the bar', boss: 'Level 1 — the truck stop and the bar',
  biker: 'Level 1 — the truck stop and the bar', punch: 'Level 1 — the truck stop and the bar',
  unlock: 'Level 1 — the truck stop and the bar', 'reel-short': 'Level 1 — the truck stop and the bar', 'bar-boss': 'Level 1 — the truck stop and the bar',
  noclip: 'Level 2 — the flood channel', 'bike-slow': 'Level 2 — the flood channel', elevator: 'Level 3 — the hospital', t1000: 'Level 3 — the hospital', 't1000-speed': 'Level 3 — the hospital',
  'deposit-all': 'Level 4 — Cyberdyne', 'carry-all': 'Level 4 — Cyberdyne', 'carry-more': 'Level 4 — Cyberdyne', timer: 'Level 4 — Cyberdyne',
};

const GROUPS = ['Levels', 'The T-800', 'Level 1 — the truck stop and the bar', 'Level 2 — the flood channel', 'Level 3 — the hospital', 'Level 4 — Cyberdyne', 'Lua scripts', 'Other'];

const byId = new Map(file.cheats.map((c) => [c.id, c]));
const withNeeds = (ids: string[]) => {
  const on = new Set<string>();
  const add = (id: string) => { if (on.has(id)) return; on.add(id); for (const n of byId.get(id)?.needs ?? []) add(n); };
  ids.forEach(add);
  return [...on];
};

/** The frames of a clip: the run to `from`, the cheats on, the pads, the NES pictures. */
function frames(c: Clip, each: (f: number, px: Uint32Array) => void) {
  const run = new Run();
  let f = c.from;
  // A press of -1 keeps the run's own pads for its frames.
  for (const [n, b] of c.pads) for (let i = 0; i < n; i++, f++) if (b >= 0) run.pads[f] = b;
  run.to(c.from);
  for (const [a, v] of Object.entries(c.ram ?? {})) run.m.ram[Number(a)] = v;
  new Cheats(run.m as never).set(withNeeds(c.cheats).map((id) => byId.get(id)!));
  // CAMERA=1: the frames of the clip the camera moves on (`$C4`-`$C7`), to keep a clip's start still.
  const cam = () => `${run.m.ram[0xc4] | (run.m.ram[0xc5] << 8)},${run.m.ram[0xc6] | (run.m.ram[0xc7] << 8)}`;
  let last = '';
  const moved: number[] = [];
  for (let g = c.from + 1; g <= c.show[1]; g++) {
    run.to(g);
    if (g >= c.show[0]) {
      if (last && cam() !== last) moved.push(g);
      last = cam();
      each(g, run.m.ppu.pixels.subarray(0, WIDTH * 240) as Uint32Array);
    }
  }
  if (process.env.CAMERA) console.log(`  [${c.cheats}] camera moves on ${moved.length} of ${c.show[1] - c.show[0]} frames${moved.length ? `: ${moved.join(' ')}${moved.length > 10 ? ' …' : ''}` : ''}`);
}

const rgb = (px: Uint32Array, scale: number, [top, lines]: [number, number], [left, cols]: [number, number] = [0, 256], stride = 256) => {
  const W = cols * scale, H = lines * scale, b = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = px[(top + ((y / scale) | 0)) * stride + left + ((x / scale) | 0)], o = (y * W + x) * 3;
    // The NES picture's pixels are 0xRRGGBB.
    b[o] = (p >> 16) & 0xff, b[o + 1] = (p >> 8) & 0xff, b[o + 2] = p & 0xff;
  }
  return b;
};

const rows: Record<string, unknown>[] = [];
for (const h of HACKS) {
  const cheats = h.of.map((id) => byId.get(id)!);
  const row: Record<string, unknown> = {
    id: h.id,
    group: GROUP_OF[h.id] ?? 'Other',
    name: h.name,
    gives: h.gives,
    game: h.game,
    needs: [...new Set(cheats.flatMap((c) => c.needs ?? []))].filter((n) => !h.of.includes(n)),
    codes: cheats.map((c) => ({ id: c.id, name: c.name, ...(c.pick ? { pick: c.pick } : {}), ...(c.needs?.length ? { needs: c.needs } : {}), genie: c.genie ?? [], ...(c.ram ? { ram: c.ram.map((r) => `${String(r.address).replace('$', '')}:${r.value.toString(16).toUpperCase().padStart(2, '0')}`) } : {}) })),
    ...(h.fceuxOnly ? { fceuxOnly: h.fceuxOnly } : {}),
  };
  if (h.clip && (!only || only.includes(h.id))) {
    const c = h.clip;
    const scale = 2;
    const cols = c.cols?.[1] ?? 256, gap = 2;
    const runs = c.variants ?? (c.compare ? [c.cheats.filter((id) => !h.of.includes(id)), c.cheats] : [c.cheats]);
    const n = runs.length;
    const W = c.side ? n * cols + (n - 1) * gap : cols, H = c.side ? c.band[1] : n * c.band[1] + (n - 1) * gap;
    const ff = spawnSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W * scale}x${H * scale}`, '-r', '60', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', resolve(out, `${h.id}.mp4`),
    ], {
      input: (() => {
        const [left] = c.cols ?? [0, 256];
        const cut = (px: Uint32Array) => {
          const o = new Uint32Array(cols * c.band[1]);
          for (let y = 0; y < c.band[1]; y++) for (let x = 0; x < cols; x++) o[y * cols + x] = px[(c.band[0] + y) * 256 + left + x];
          return o;
        };
        // Each run's frames, the band cut; laid together, a grey line between.
        const shots = runs.map((cheats) => {
          const list: Uint32Array[] = [];
          let poster = new Uint32Array(0);
          frames({ ...c, cheats }, (f, px) => {
            list.push(cut(px));
            if (f === c.poster) poster = cut(px);
          });
          return { list, poster };
        });
        const lay = (parts: Uint32Array[]) => {
          const o = new Uint32Array(W * H).fill(0x9090a0);
          parts.forEach((p, k) => {
            for (let y = 0; y < c.band[1]; y++) for (let x = 0; x < cols; x++) {
              const X = c.side ? k * (cols + gap) + x : x, Y = c.side ? y : k * (c.band[1] + gap) + y;
              o[Y * W + X] = p[y * cols + x];
            }
          });
          return o;
        };
        writeFileSync(resolve(out, `${h.id}.png`), encodePng(lay(shots.map((s) => s.poster)), W, H, 1));
        return Buffer.concat(shots[0].list.map((_, i) => rgb(lay(shots.map((s) => s.list[i])), scale, [0, H], [0, W], W)));
      })(),
      maxBuffer: 1 << 30,
    });
    if (ff.status) throw new Error(`ffmpeg: ${ff.stderr}`);
    console.log(`${h.id}: ${c.show[1] - c.show[0] + 1} frames`);
  }
  if (h.clip) {
    const c = h.clip, cols = c.cols?.[1] ?? 256, n = c.variants?.length ?? (c.compare ? 2 : 1);
    Object.assign(row, {
      clip: `${h.id}.mp4`,
      poster: `${h.id}.png`,
      width: c.side ? n * cols + (n - 1) * 2 : cols,
      height: c.side ? c.band[1] : n * c.band[1] + (n - 1) * 2,
      ...(c.caption ? { caption: c.caption } : {}),
      // Each run's name at its part's top (or bottom) left corner, in % of the clip.
      ...(n > 1 ? { panes: (c.labels ?? ['the game', 'with it']).map((label, k) => {
        const left = c.side ? (100 * k * (cols + 2)) / (n * cols + (n - 1) * 2) : 0, row = c.labelsBelow ? n - 1 - k : k;
        const at = c.side ? 0 : (100 * row * (c.band[1] + 2)) / (n * c.band[1] + (n - 1) * 2);
        return { label, left, ...(c.labelsBelow ? { bottom: at } : { top: at }) };
      }) } : {}),
    });
  }
  if (h.still) {
    const st = h.still;
    if (!only || only.includes(h.id)) {
      frames({ cheats: st.cheats, from: st.from, pads: st.pads, show: [st.frame, st.frame], poster: st.frame, band: st.band }, (_f, px) =>
        writeFileSync(resolve(out, `${h.id}.png`), encodePng(px.subarray(st.band[0] * 256, (st.band[0] + st.band[1]) * 256), 256, st.band[1], 1)));
    }
    Object.assign(row, { stills: [{ src: `${h.id}.png`, label: st.label, width: 256, height: st.band[1] }] });
  }
  rows.push(row);
}

// The poses: the T-800 a moment after a shot with each gun, cut round him, ×1.
if (!only || only.includes('pose')) {
  for (const [id, cheat] of [['pose-big', 'pose-big'], ['pose-bar', 'pose-bar']] as const) {
    frames({ cheats: ['gun', 'ammo', cheat], from: 1535, pads: [[3, R], [2, B], [10, 0]], show: [1544, 1544], poster: 1544, band: [0, 240] }, (_f, px) => {
      const run = px;
      // The T-800 stands by the truck's cab on the truck stop's first screen.
      const x0 = 64, y0 = 136, w = 56, h = 48, cut = new Uint32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cut[y * w + x] = run[(y0 + y) * 256 + x0 + x];
      writeFileSync(resolve(out, `${id}.png`), encodePng(cut, w, h, 1));
    });
  }
}
const LEVEL_STILLS = [
  ['start-bar', 7100, 'the bar (level 1’s end)'],
  ['start-bike', 9650, 'level 2 — the flood channel'],
  ['start-hospital', 13030, 'level 3 — the hospital'],
  ['start-cyberdyne', 19060, 'level 4 — Cyberdyne'],
  ['start-mill', 35200, 'level 5 — the steel mill'],
] as const;
// Each level's start: a frame of the run there, as a game begun there by its code shows it (src/experiments/start-try.ts).
if (!only || only.includes('start')) {
  for (const [id, frame] of LEVEL_STILLS) {
    frames({ cheats: [], from: frame - 1, pads: [], show: [frame, frame], poster: frame, band: [16, 200] }, (_f, px) =>
      writeFileSync(resolve(out, `${id}.png`), encodePng(px.subarray(16 * 256, 216 * 256), 256, 200, 1)));
  }
}
Object.assign(rows.find((r) => r.id === 'start')!, { stills: LEVEL_STILLS.map(([id, , label]) => ({ src: `${id}.png`, label, width: 256, height: 200 })) });
Object.assign(rows.find((r) => r.id === 'pose')!, { stills: [{ src: 'pose-big.png', label: 'Cyberdyne’s big gun', width: 56, height: 48 }, { src: 'pose-bar.png', label: 'the bar’s shotgun', width: 56, height: 48 }] });

writeFileSync(resolve(out, 'hacks.json'), JSON.stringify({
  game: file.game,
  for: file.for,
  fceux: 'FCEUX: Tools › Cheats… → type a code into the Game Genie field → Add, for every code. For the USA cartridge.',
  // Grouped as the page shows them: the T-800's own, then level by level (each in its own order).
  hacks: [...rows].sort((p, q) => GROUPS.indexOf(String(p.group)) - GROUPS.indexOf(String(q.group))),
}, null, 1) + '\n');
console.log(`out: ${out}`);
