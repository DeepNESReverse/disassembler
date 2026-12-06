/**
 * The FCEUX-matching machine every /game-v2 game shares: the cartridge on xrom-libs' headless NES
 * (game-kit/libs/nes), with the bus open to look at and FCEUX 2.6's timing laid over it, each piece
 * behind a flag (`MachineOptions`). The defaults are Predator's machine, the newest of the five
 * lines the games had copied (2026-12-05); every flag's game and desync is in game-kit/DESYNC.md.
 *
 *   const m = new Machine(romFile(), game.machine);   // game.json's "machine" (game.ts)
 *
 * Flags come from (later wins): the defaults, the options given, the environment (`OPEN_BUS=1`, …,
 * for a quick try without editing game.json). Change a default only with every v2 game's sync run
 * again: a new behaviour goes in behind a flag that is off by default.
 *
 * Nothing in xrom-libs is changed — the `Nes` instance's private `read`/`write` and its CPU's
 * `step` are wrapped here (the CPU's bus calls `this.read`, so an instance property takes over).
 */

import { Nes, parseRom, BUTTON, FRAME_CYCLES, type Cartridge } from '../libs/nes/src/nes.ts';
import { Ppu } from '../libs/nes/src/ppu.ts';
import { OPCODES } from '@xromdev/cpu6502';

export { BUTTON };

/** The flags of the machine (game.json "machine"); DESYNC.md says which desync each one cures. */
export interface MachineOptions {
  /** FCEUX's frame and `runTo` (its line loop, its MMC3 hook dot, the IRQ against `_PI`); false: xrom-libs' own frame. */
  fceuxFrame: boolean;
  /** FCEUX's power-on and dot clock (`clockFrame`): CPU from line 240, two dead frames. False: Bad Dudes' measured numbers below. */
  fceuxClock: boolean;
  /** `$2002` as FCEUX's old PPU answers it (no read cancels the flag or the NMI). */
  fceuxStatus: boolean;
  /** A DMC fetch stops the CPU 4 cycles (FCEUX's `DMCDMA`). */
  dmcStall: boolean;
  /** `$5000-$7FFF` answers with the open bus — only boards without PRG RAM (AxROM, UxROM, CNROM, NROM). */
  openBus: boolean;
  /** The vertical step after a `$2006` set mid-line (FCEUX's `Fixit1`), and its dot. */
  fixY: boolean;
  fixYDot: number;
  /** The dot of FCEUX's `DoLine` start the sprite-0 flag is timed from; 'line': at the hit line's start (older games). */
  sprite0Dot: number | 'line';
  /** The PPU's Y kept as loopy `v` (coarse Y 30/31 wrap without the nametable flip). */
  loopyY: boolean;
  /** The vblank/sprite-0 flags cleared lazily at FCEUX's slice boundary (`clearAt`); false: at line 261's start. */
  lazyClear: boolean;
  /** Whether the MMC3 hook clocks whatever rendering was at the line's start (false, Bad Dudes) or asks at the hook's dot (true). */
  renderAtHook: boolean;
  /** The PPU's I/O bus (FCEUX's PPUGenLatch) for `$2002` low bits, `$2004` and write-only registers. */
  ppuBus: boolean;
  /** FCEUX's power-on RAM (`00 00 00 00 FF FF FF FF` repeated); false: zeros. */
  fceuxRam: boolean;
  /** FCEUX's vblank flag this many cycles before `vblankAt` (with `fceuxClock` off). */
  flagLead: number;
  /** Cycles from `vblankAt` to the NMI (with `fceuxClock` off; 0: xrom-libs' own). */
  nmiDelay: number;
  /** The MMC3 clock's dot on a visible line and on the pre-render line (with `fceuxClock` off). */
  irqDot: number;
  preDot: number;
  /** CPU cycles a `$4014` DMA takes (FCEUX 512, xrom-libs 513). */
  dmaCycles: number;
  /** The random seed put in place the first time `seed.at` runs (Terminator 2: at `$A52D`, cells `$06FC/$06FD` = 02/02). */
  seed: { at: number; cells: number[]; values: number[] } | null;
  /**
   * The pads as FCEUX reads them (`ReadGP`): each `$4016/$4017` read takes its bit from the pad as
   * it is at that read, counted from the strobe's falling edge — not from a copy latched at the
   * strobe. With `run.padsAt: 240` (the movie's pad from FCEUX's frame start): a pad read that
   * straddles line 240 gets the old pad's low bits and the new pad's high ones (Fist of the North Star).
   */
  livePad: boolean;
}

/** Predator's machine (STATUS §3: 23 of 48 619 frames one cell off and back). */
export const DEFAULTS: MachineOptions = {
  fceuxFrame: true,
  fceuxClock: true,
  fceuxStatus: true,
  dmcStall: true,
  openBus: false,
  fixY: true,
  fixYDot: 253,
  sprite0Dot: 1,
  loopyY: true,
  lazyClear: true,
  renderAtHook: true,
  ppuBus: true,
  fceuxRam: true,
  flagLead: 0.5,
  nmiDelay: 2.5,
  irqDot: 265,
  preDot: 256,
  dmaCycles: 512,
  seed: null,
  livePad: false,
};

/** The environment's overrides: `OPEN_BUS=1`, `FCEUX_CLOCK=0`, `SPRITE0_DOT=line`, … (the names the games used). */
function fromEnv(): Partial<MachineOptions> {
  const e = process.env;
  const o: Record<string, unknown> = {};
  const bool = (k: string) => (e[k] === undefined ? undefined : e[k] !== '0');
  const num = (k: string) => (e[k] === undefined ? undefined : Number(e[k]));
  const pairs: [keyof MachineOptions, unknown][] = [
    ['openBus', bool('OPEN_BUS')],
    ['fixY', bool('FIX_Y')],
    ['fixYDot', num('FIX_Y_DOT')],
    ['fceuxStatus', bool('FCEUX_STATUS')],
    ['fceuxClock', bool('FCEUX_CLOCK')],
    ['fceuxFrame', bool('FCEUX_FRAME')],
    ['dmcStall', bool('DMC_STALL')],
    ['livePad', bool('LIVE_PAD')],
    ['loopyY', bool('LOOPY_Y')],
    ['lazyClear', bool('LAZY_CLEAR')],
    ['flagLead', num('FLAG_LEAD')],
    ['sprite0Dot', e.SPRITE0_DOT === undefined ? undefined : e.SPRITE0_DOT === 'line' ? 'line' : Number(e.SPRITE0_DOT)],
  ];
  for (const [k, v] of pairs) if (v !== undefined) o[k] = v;
  return o as Partial<MachineOptions>;
}

/** The options a machine gets: defaults < given < environment. */
export function machineOptions(given: Partial<MachineOptions> = {}): MachineOptions {
  return { ...DEFAULTS, ...given, ...fromEnv() };
}


export interface Hooks {
  /** Before an instruction runs. */
  exec?(pc: number): void;
  /** After it ran. */
  step?(pc: number, opcode: number): void;
  read?(address: number, value: number): void;
  /** Before the write lands (so a $2007 write still sees the PPU address it goes to). */
  write?(address: number, value: number): void;
}

export class Machine {
  readonly cart: Cartridge;
  readonly nes: Nes;
  readonly ppu: Ppu;
  readonly ram: Uint8Array;
  readonly hooks: Hooks = {};
  /** Values to answer CPU reads of a RAM cell with, while the RAM keeps what the game wrote. */
  readonly pins = new Map<number, number>();
  /**
   * A random seed to put in place the first time the game finishes making it (Terminator 2 needed
   * one, at `$A52D`; `seedAt`/`seedCells` say where for this game). `null` keeps what this NES made.
   */
  seed: number[] | null = null;
  seedAt = -1;
  seedCells: number[] = [];
  private seeded = false;
  /** The NMI moved by `nmiDelay` (`vblankEdge`), kept for `readStatus`; a field so a save state keeps it. */
  edgeNmi = Infinity;
  /** The P flags before the last instruction (FCEUX's `_PI`, `runTo`); a field so a save state keeps it. */
  lastP = 0x04;
  /** Per visible line of the last frame: the nametable-plane x (0-511) and y (0-479) it starts at. */
  readonly lineX = new Int16Array(240);
  readonly lineY = new Int16Array(240);
  /** PPUMASK and PPUCTRL each visible line was drawn with. */
  readonly lineMask = new Uint8Array(240);
  readonly lineCtrl = new Uint8Array(240);
  /**
   * The nametable page each visible line was drawn from (the VRAM offset of logical nametable 0):
   * AxROM's one-screen page is switched mid-frame (Battletoads & Double Dragon keeps its status bar
   * and its field on two pages).
   */
  readonly lineNt = new Uint16Array(240);
  /** The PPU's I/O bus (FCEUX's PPUGenLatch), for the reads the NES lacks. */
  ppuLatch = 0;
  /**
   * The second pad, read at `$4017` (xrom-libs' NES has one pad and answers `$4017` with `$40`).
   * The TAS is a two-player movie: pad 2 is set before a frame like `nes.buttons`, latched by the
   * same `$4016` strobe, shifted out one bit per read with 1s after the eighth, as FCEUX's pad does.
   */
  buttons2 = 0;
  private pad2 = 0;
  private strobe2 = 0;
  /** `livePad`: the reads since the strobe fell, per pad (FCEUX's `joy_readbit`), and the last strobe written. */
  private padBit1 = 0;
  private padBit2 = 0;
  private padStrobe = 0;
  /**
   * Called at the start of line 240, where FCEUX's frame starts: a game that reads the pad in its
   * main loop needs the movie's next pads from there (Front Line, movie frame 7444; Thexder's run).
   */
  atFrameStart?: () => void;
  /** Set by anything that changes the game (Game Genie, a patched read): Run then neither loads nor writes cached states. */
  patched = false;
  /** The flags this machine was made with (`MachineOptions`). */
  readonly options: MachineOptions;

  /** `file`: the iNES file's bytes (Node: `romFile()` from rom.ts; the browser: fetched). */
  constructor(file: Uint8Array, given: Partial<MachineOptions> = {}) {
    const o = (this.options = machineOptions(given));
    this.fceuxFrame = o.fceuxFrame;
    this.fceuxClock = o.fceuxClock;
    this.fceuxStatus = o.fceuxStatus;
    this.dmcStall = o.dmcStall;
    this.openBus = o.openBus;
    this.fixY = o.fixY;
    this.fixYDot = o.fixYDot;
    this.sprite0Dot = o.sprite0Dot === 'line' ? null : o.sprite0Dot;
    this.flagLead = o.flagLead;
    this.nmiDelay = o.nmiDelay;
    this.irqDot = o.irqDot;
    this.preDot = o.preDot;
    this.dmaCycles = o.dmaCycles;
    if (o.seed) {
      this.seedAt = o.seed.at;
      this.seedCells = o.seed.cells;
      this.seed = o.seed.values;
    }
    this.cart = parseRom(new Uint8Array(file));
    this.nes = new Nes(this.cart);
    this.ppu = new Ppu(this.cart, this.nes.mapper);
    this.nes.ppu = this.ppu;
    const n = this.nes as unknown as { read(a: number): number; write(a: number, v: number): void; ram: Uint8Array };
    this.ram = n.ram;
    // FCEUX powers on with the RAM as 00 00 00 00 FF FF FF FF over and over (the capture's first
    // frame), xrom-libs' NES with zeros. Terminator 2 read cells it never wrote before the title,
    // so the run here starts from FCEUX's pattern.
    if (o.fceuxRam) for (let a = 0; a < this.ram.length; a++) this.ram[a] = a & 4 ? 0xff : 0;
    const ppuBus = o.ppuBus;
    const read = n.read.bind(n);
    const write = n.write.bind(n);
    // The PPU's open bus as FCEUX (its old PPU, the default) has it — its PPUGenLatch: every write to
    // a PPU register leaves its value on the bus, `$2002` fills its low 5 bits from it, and `$2004`
    // and the write-only registers read the bus back (`$2004` too: not the sprite memory). xrom-libs'
    // NES reads them as 0. Cliffhanger read them when its floor walker runs off the end of a
    // section's floor table (`$CF32`, at the right edge of section 14): there FCEUX's bus gave the
    // player a floor where 0 let them fall, and after the movie the bus is what makes the last boss
    // walk off the cliff — with the sprite memory for `$2004` he stood on it (Cliffhanger's STATUS §10).
    n.read = (a) => {
      const pin = a < 0x2000 ? this.pins.get(a & 0x7ff) : undefined;
      // `$5000-$7FFF` with nothing there (AxROM has no PRG RAM) is FCEUX's open bus, the last byte
      // read (`ANull` returns `X.DB`); xrom-libs' NES reads 0. Battletoads & Double Dragon reads an
      // object's script through a pointer into `$60xx` on movie frame 6 800 (`$D762`, bank 3): the
      // bus then holds the pointer's high byte, `$60` (STATUS §3).
      let v = pin ?? (this.openBus && a >= 0x5000 && a < 0x8000 ? this.bus : read(a));
      this.bus = v;
      // `$4015` bit 4 (DMC bytes left) as FCEUX's DMC has it (`FceuxDmc.size`), not xrom-libs' own
      // count, which ends a sample at another time.
      if (a === 0x4015 && this.dmcStall) v = (v & ~0x10) | (this.dmc.size ? 0x10 : 0);
      if (a === 0x4017) {
        v = 0x40 | (this.strobe2 ? this.buttons2 & 1 : this.pad2 & 1);
        if (!this.strobe2) this.pad2 = (this.pad2 >> 1) | 0x80;
      }
      // FCEUX reads the pad live: Fist of the North Star reads it in its main loop until two reads
      // agree, and on movie frame 6 885 the read straddled line 240, where FCEUX's next pad comes in
      // (`run.padsAt: 240`): FCEUX's first pass got 0x90 (the new Up from the fifth bit on) and agreed
      // on the second; a latched pad gave 0x80, then 0x90, a third pass — the main loop a pass late,
      // and 39 frames on the NMI caught it a frame's work behind (DESYNC.md).
      if (o.livePad && (a === 0x4016 || a === 0x4017)) {
        const two = a === 0x4017;
        const k = two ? this.padBit2++ : this.padBit1++;
        v = (v & ~1) | (k < 8 ? ((two ? this.buttons2 : this.nes.buttons) >> k) & 1 : 1);
      }
      if (ppuBus && a >= 0x2000 && a < 0x4000) {
        const r = a & 7;
        if (r === 2) v = (v & 0xe0) | (this.ppuLatch & 0x1f);
        else if (r !== 7) v = this.ppuLatch;
        this.ppuLatch = v;
      }
      this.hooks.read?.(a, v);
      return v;
    };
    n.write = (a, v) => {
      this.hooks.write?.(a, v);
      // The flags are cleared lazily (`clearAt`, on a `$2002` read or the next frame), but a `$2000`
      // write that turns the NMI on reads the vblank flag too: Predator turns it off and on all
      // through its main loop (`$F2C5`/`$F2D7`), and on movie frame 6565 such a write early in
      // line 261, after FCEUX had cleared the flag, pulled a second NMI here (STATUS §3).
      if (a >= 0x2000 && a < 0x4000 && (a & 7) === 0 && this.nes.cpu.cycles >= this.clearAt) this.clearFlags();
      if (a >= 0x2000 && a < 0x4000) this.ppuLatch = v;
      if (a === 0x4016) {
        this.strobe2 = v & 1;
        if (this.strobe2) this.pad2 = this.buttons2;
        if (this.padStrobe & 1 && !(v & 1)) this.padBit1 = this.padBit2 = 0;
        this.padStrobe = v;
      }
      if (a >= 0x4010 && a <= 0x4015) this.dmc.write(a, v);
      const p = this.ppu as unknown as { w: number; mask: number };
      const second2006 = (a & 0xe007) === 0x2006 && p.w === 1;
      // A PPUMASK write after FCEUX's step point (`fixYDot`) of the line with the `$2006`: the step
      // went by the mask before it (FCEUX's `$2001` write updates the line first, and the step with
      // it). Movie frame 828 turns the background on at line 14 after the `$2006`: no step there.
      // Times are FCEUX's: an instruction's end (`instrEnd`).
      if ((a & 0xe007) === 0x2001 && this.fixYLine >= 0 && this.fixYMask < 0 && this.nes.line === this.fixYLine) {
        const dot = (this.instrEnd - (this.nes.frame * FRAME_CYCLES + (this.nes.line * 341) / 3)) * 3;
        if (dot >= this.fixYDot) this.fixYMask = p.mask;
      }
      write(a, v);
      if (a === 0x4014) this.nes.cpu.cycles += this.dmaCycles - 513;
      // The vertical step at a rendering line's end (FCEUX's `Fixit1`: at lastpixel 268, about this
      // NES's dot 253, or at the 256's end, if rendering is on then) comes after a `$2006` address
      // set earlier in the line, so the next line is the address's row + 1; xrom-libs' PPU takes
      // the next line from the address as it is (a pixel up). Battletoads & Double Dragon sets
      // `$0060` on line 15 with rendering off and turns the background on later in the line; its
      // sprite-0 wait on line 30 then found the background a row early in FCEUX (movie frame
      // 42 209, STATUS §3). The step is taken at the next line's start (`ppu.scanline` below).
      if (second2006 && this.fixY) {
        const line = this.nes.line;
        const dot = (this.instrEnd - (this.nes.frame * FRAME_CYCLES + (line * 341) / 3)) * 3;
        this.fixYLine = line < 240 && dot < this.fixYDot ? line : -1;
        this.fixYMask = -1;
      }
    };
    // The scroll each visible line is drawn with: x and y in the 512 × 480 nametable plane.
    const ppu = this.ppu as unknown as { scanline(l: number): void; t: number; fineX: number; y: number; mask: number; ctrl: number };
    if (o.loopyY) this.loopyY();
    const scanline = ppu.scanline.bind(ppu);
    // A soft reset's dead frames (`softReset`): the vblank flag of the next lines 241 never goes up.
    // FCEUX's old PPU raises the vblank flag, runs the CPU 12 dots (4 cycles), then pulls the NMI
    // (`X6502_Run(12)` before `TriggerNMI`), and a `$2002` read of the flag never cancels it.
    // xrom-libs' NES pulls it on the flag's own cycle and lets such a read suppress it. Bad Dudes
    // waits for vblank by polling `$2002` with the NMI on (`$F697`): with the NES's timing the
    // NMI's own `$2002` read wins nearly every time and the game hangs there (STATUS §3). The NMI
    // is taken here once the CPU is `nmiDelay + 1` cycles past `vblankAt` (line 241, dot 1).
    const nes = this.nes as unknown as {
      vblankEdge(now: number): void;
      readStatus(): void;
      vblankAt: number;
      nmiAt: number;
    };
    const vblankEdge = nes.vblankEdge.bind(nes);
    const readStatus = nes.readStatus.bind(nes);
    nes.vblankEdge = (now) => {
      if (this.quiet) {
        if (now >= nes.vblankAt) nes.vblankAt = Infinity;
        return;
      }
      const at = nes.vblankAt;
      vblankEdge(now);
      if (this.nmiDelay && at !== Infinity && nes.nmiAt === at) this.edgeNmi = nes.nmiAt = at + this.nmiDelay;
    };
    nes.readStatus = () => {
      if (this.nes.cpu.cycles >= this.clearAt) this.clearFlags();
      if (this.instrEnd >= this.sprite0At) {
        (this.nes as unknown as { sprite0: boolean }).sprite0 = true;
        if (process.env.SPRITE0_LOG) console.log(`sprite0 raised by a $2002 read at ${this.instrEnd} >= ${this.sprite0At}`);
        this.sprite0At = Infinity;
      }
      if (this.fceuxStatus) {
        // FCEUX's old PPU sets the vblank flag between two `X6502_Run` slices: an instruction that
        // starts before that time runs whole inside the earlier slice and reads the flag clear,
        // one that starts at it or later reads it set; and no read cancels the flag or the NMI.
        // xrom-libs' NES reads on the instruction's last cycle and has the console's race (a read
        // a dot early loses the flag for the frame). TMNT III's reset waits for vblank polling
        // `$2002` (`$F7B7`): the loop left a pass earlier here than in FCEUX, and the CPU stayed
        // 3 cycles off FCEUX's against the PPU for the whole run (STATUS §3).
        const start = this.nes.cpu.cycles;
        if (nes.vblankAt !== Infinity && start >= nes.vblankAt - this.flagLead) nes.vblankEdge(Math.max(start, nes.vblankAt));
        return;
      }
      this.edgeNmi = Infinity;
      readStatus();
      if (this.nmiDelay && this.edgeNmi !== Infinity) nes.nmiAt = this.edgeNmi;
    };
    // The frame of xrom-libs' NES (`Nes.runFrame`) with one change: the MMC3's scanline clock comes
    // where FCEUX's old PPU calls `GameHBIRQHook` — after 266 dots of a visible line and 256 of the
    // pre-render line, or after 325 when both pattern tables are at $1000
    // (`(PPUCTRL & 0x38) == 0x18`) — not at the line's end.
    // Bad Dudes' main loop switches banks only while the IRQs of lines 191 and 205 have not set
    // `$04CD`, so a few cycles decide whether a bank switch comes before or after one (STATUS §3).
    const f = this.nes as unknown as {
      frame: number;
      line: number;
      ppu: { scanline?(l: number): void; sprite0Line?(): number } | null;
      ppuMask: number;
      ppuCtrl: number;
      beforeVblank?: () => void;
      vblankAt: number;
      oamAddr: number;
      vblank: boolean;
      sprite0: boolean;
      overflow: boolean;
      mapper: { scanline?(l: number): void };
      evaluate(line: number): void;
      runTo(target: number, onStep?: (from: number, to: number) => void): void;
      runFrame(onStep?: (from: number, to: number) => void): void;
      vblankEdge(now: number): void;
      soundIrq(now: number): boolean;
      nmiAt: number;
      nmiLate: boolean;
      cpu: Nes['cpu'];
    };
    // `Nes.runTo` with the IRQ tested against the I flag as it was before the last instruction
    // (FCEUX's `_PI`, as the 6502 does): an IRQ that waited through `SEI … CLI` comes after the
    // instruction that follows the CLI. Bad Dudes switches banks inside such a pair (`$F75D`), and
    // on movie frame 513 the IRQ of line 205 waited there: FCEUX took it 6 cycles later, after the RTS.
    f.runTo = (target, onStep) => {
      const c = f.cpu;
      while (c.cycles < target && !c.jammed) {
        f.vblankEdge(c.cycles);
        if (c.cycles >= f.nmiAt + 1 && f.nmiLate) f.nmiLate = false;
        else if (c.cycles >= f.nmiAt + 1) {
          f.nmiAt = Infinity;
          c.nmi();
        } else if (!(this.lastP & 0x04) && ((f.mapper as { irq?: boolean }).irq || f.soundIrq(c.cycles))) {
          // Right after a SEI the flag is already set, and the CPU's `irq()` would ignore the
          // line: take it with I cleared, then put the real P (I set) where it was pushed, so the
          // RTI brings the SEI's flag back.
          const p = c.p;
          c.p &= ~0x04;
          c.irq();
          const at = 0x100 + ((c.s + 1) & 0xff);
          this.ram[at] = (this.ram[at] & ~0x04) | (p & 0x04);
        }
        const pc = c.pc;
        const before = c.cycles;
        this.lastP = c.p;
        // FCEUX's sound hook, before the instruction runs and with its base cycles counted
        // (`X6502_Run`: `ADDCYC(CycTable[b1])`, then `FCEU_SoundCPUHook(temp)`): a DMC fetch there
        // stops the CPU for 4 cycles (four `X6502_DMR`). xrom-libs' NES fetches without stopping it.
        if (this.dmcStall) c.cycles += this.dmc.hook(c.cycles + OPCODES[this.peek(pc)].cycles);
        this.instrEnd = c.cycles + OPCODES[this.peek(pc)].cycles;
        c.step();
        if (c.cycles >= this.sprite0At) {
          f.sprite0 = true;
          if (process.env.SPRITE0_LOG) console.log(`sprite0 raised after an instruction at ${c.cycles} >= ${this.sprite0At}`);
          this.sprite0At = Infinity;
        }
        (f.mapper as { clock?(n: number): void }).clock?.(c.cycles - before);
        onStep?.(pc, c.pc);
      }
    };
    const ownFrame = f.runFrame.bind(f);
    f.runFrame = (onStep) => {
      if (!this.fceuxFrame) return ownFrame(onStep);
      const LINE = 341 / 3;
      const start = f.frame * FRAME_CYCLES;
      const rendering = () => (f.ppuMask & 0x18) !== 0;
      const hit = f.ppu?.sprite0Line?.() ?? 30;
      if (this.clearAt !== Infinity) this.clearFlags();
      if (this.fceuxClock) this.clockFrame(f.frame);
      for (let line = 0; line < 262; line++) {
        f.line = line;
        if (line === 240) this.atFrameStart?.();
        f.ppu?.scanline?.(line);
        if (line === 241) {
          f.beforeVblank?.();
          f.vblankAt = start + 241 * LINE + 1 / 3;
          f.oamAddr = 0;
        }
        if (line === 261) {
          // FCEUX clears the flags (`PPU_status &= 0x1f`) 20 lines after it set the vblank flag,
          // between two `X6502_Run` slices: a `$2002` read by an instruction that starts before
          // that reads them still set (`readStatus`). This NES's line 261 starts a dot and
          // `flagLead` earlier. TMNT waits at `$800B` (bank 0) for sprite 0's flag to go: on movie
          // frame 2 161 the loop left a pass early here, and the CPU's phase in the main loop's
          // spin (`$45`) parted from FCEUX's (STATUS §3).
          if (o.lazyClear) this.clearAt = start + 261 * LINE + 1 / 3 - this.flagLead;
          else {
            // The older machines (DuckTales, Chip 'n Dale, TMNT II/III, Thexder): cleared here.
            f.vblank = false;
            f.sprite0 = false;
          }
          f.vblankAt = Infinity;
          this.sprite0At = Infinity;
          this.sprite0Early = false;
          f.overflow = false;
        }
        if (this.sprite0Dot === null) {
          if (line === hit && line < 240 && rendering()) f.sprite0 = true;
        } else if (line < 240 && !f.sprite0 && this.sprite0At === Infinity) {
          // FCEUX's old PPU raises the flag as it draws the hit's pixel (`CheckSpriteHit`, from a
          // `$2002` read's `FCEUPPU_LineUpdate`), not at the line's start, and only where sprite 0
          // and the background are both opaque and neither is clipped at the left: Battletoads &
          // Double Dragon waits for it at `$9401` and `$94AB` (bank 6) and left the loop a pass early
          // here (STATUS §3). An instruction sees it once its end is at or past that dot (FCEUX adds
          // an instruction's base cycles before running it): `runTo` and `readStatus` raise it then.
          const dot = this.sprite0HitDot(line);
          if (dot >= 0) {
            this.sprite0At = start + line * LINE + dot / 3;
            if (process.env.SPRITE0_LOG) console.log(`sprite0 frame ${f.frame} line ${line} at dot ${dot}`);
          } else if (line < 239) {
            // An instruction that starts before the next line and ends early in it reads `$2002`
            // before that line is drawn here (Battletoads & Double Dragon's `$97D8` on movie frame
            // 681, sprite 0 at x 0): a hit early in the next line is armed now, from the next line's
            // background as the PPU stands, and set again when that line is drawn.
            const next = this.sprite0HitDot(line + 1, this.bgOpaqueNext());
            if (next >= 0 && next < 24) {
              this.sprite0At = start + (line + 1) * LINE + next / 3;
              this.sprite0Early = true;
              if (process.env.SPRITE0_LOG) console.log(`sprite0 frame ${f.frame} line ${line + 1} at dot ${next} armed ahead`);
            }
          }
        } else if (line < 240 && !f.sprite0 && this.sprite0Early) {
          this.sprite0Early = false;
          const dot = this.sprite0HitDot(line);
          this.sprite0At = dot >= 0 ? start + line * LINE + dot / 3 : Infinity;
          if (process.env.SPRITE0_LOG) console.log(`sprite0 frame ${f.frame} line ${line} at dot ${dot} (armed a line ahead)`);
        }
        if (line < 240 && rendering() && !f.overflow) f.evaluate(line);
        // Whether rendering is on is FCEUX's question at the hook's dot, not at the line's start
        // (`if (ScreenON || SpriteON) GameHBIRQHook()`): TMNT III turns it off inside line 261 on
        // movie frame 79 166, before dot 256, and FCEUX's MMC3 then is not clocked (STATUS §3).
        const clocks = (line < 240 || line === 261) && (o.renderAtHook || rendering());
        // FCEUX's `DoLine`: `X6502_Run(256)`, `X6502_Run(6)`, `Fixit2()`, `X6502_Run(4)`, the hook;
        // its pre-render line calls the hook right after the 256. `irqDot` is that 266 on this NES's
        // grid.
        const dot = (f.ppuCtrl & 0x38) === 0x18 ? 325 + this.irqDot - 266 : line === 261 ? this.preDot : this.irqDot;
        if (clocks) {
          f.runTo(start + line * LINE + dot / 3, onStep);
          if (!o.renderAtHook || rendering()) f.mapper.scanline?.(line);
        }
        f.runTo(start + (line + 1) * LINE, onStep);
      }
      f.frame++;
    };
    ppu.scanline = (line) => {
      if (this.fixYLine >= 0 && line === this.fixYLine + 1 && (this.fixYMask >= 0 ? this.fixYMask : ppu.mask) & 0x18) {
        const q = ppu as unknown as { v: number };
        let r = q.v;
        if ((r & 0x7000) === 0x7000) {
          r ^= 0x7000;
          if ((r & 0x3e0) === 0x3a0) r ^= 0xba0;
          else if ((r & 0x3e0) === 0x3e0) r ^= 0x3e0;
          else r += 0x20;
        } else r += 0x1000;
        q.v = r;
        if (process.env.FIX_Y_LOG) console.log(`y step frame ${this.nes.frame} after line ${this.fixYLine}`);
      }
      if (line !== this.fixYLine) this.fixYLine = -1;
      if (line === 240 && this.resetLines > 0 && --this.resetLines === 0) this.pressReset();
      if (line === 241) {
        this.quiet = this.dead > 0;
        if (this.dead) this.dead--;
      }
      scanline(line);
      if (line < 240) {
        this.lineX[line] = ((ppu.t >> 10) & 1) * 256 + (ppu.t & 31) * 8 + ppu.fineX;
        this.lineY[line] = ppu.y;
        this.lineMask[line] = ppu.mask;
        this.lineCtrl[line] = ppu.ctrl;
        this.lineNt[line] = (ppu as unknown as { bank(n: number): number }).bank(0);
      }
    };
    const cpu = this.nes.cpu;
    const step = cpu.step.bind(cpu);
    cpu.step = () => {
      const pc = cpu.pc;
      if (pc === this.seedAt && this.seed && !this.seeded) {
        this.seeded = true;
        this.seedCells.forEach((a, i) => (this.ram[a] = this.seed![i]));
      }
      this.hooks.exec?.(pc);
      const op = this.peek(pc);
      const c = step();
      this.hooks.step?.(pc, op);
      return c;
    };
    if (this.fceuxClock) {
      // FCEUX's power-on (`PowerNES`): its first frame starts at line 240, the CPU at cycle 0 with
      // no reset sequence, and the PPU is dead for two frames (`ppudead`: no vblank flag, no NMI).
      // Here the CPU waits until line 240 of the first frame, and the next two lines 241 stay down.
      this.nes.cpu.cycles = FCEUX_ORIGIN;
      this.dmc.last = FCEUX_ORIGIN;
      this.dead = 2;
    }
  }

  /**
   * FCEUX's dot clock (`FCEUPPU_Loop`) laid on this NES's frame `frame`: FCEUX's frame j runs from
   * its line 240, 89 342 dots when dead (the first two), else 89 342 - kook, kook 0, 1, 0, …
   * (`X6502_Run(16 - kook)` on the pre-render line). Its frame j's line 240 is this NES's frame j's
   * (cycle `FCEUX_ORIGIN` = line 240 of frame 0 is FCEUX's 0), and this NES's frames are 29 780.5
   * cycles each, so FCEUX's events land a sixth of a cycle apart from frame to frame here:
   * the vblank flag at line 241 + 0 dots (the NMI 12 dots later, `X6502_Run(12)`), the pre-render
   * line's MMC3 clock after 256 dots, a visible line's after 266 (`DoLine`).
   */
  private clockFrame(frame: number) {
    const odd = frame & 1;
    // This frame's line 241 against FCEUX's: FCEUX's flag comes odd / 6 cycles after `vblankAt`.
    this.flagLead = -odd / 6;
    this.nmiDelay = 3 + odd / 6;
    this.preDot = 257 + odd / 2;
    // Lines 0-239 here are FCEUX's frame - 1's (after its pre-render line).
    this.irqDot = 267.5 - ((frame + 1) & 1) / 2;
  }

  /*
   * Bad Dudes' numbers (its STATUS §3), used only with `fceuxClock` off; with it on, `clockFrame`
   * sets them per frame from FCEUX's dot count. As Bad Dudes measured them against FCEUX's cycle count:
   * This NES's frame grid sits about a dot after FCEUX's (here a frame alternates 29 780 and
   * 29 781 cycles; FCEUX skips a dot of every other pre-render line), so FCEUX's 353 dots to the
   * NMI and 266 to the MMC3's clock come out as 2.5 cycles past `vblankAt` (+ 1 to take it) and
   * dot 265 here: dot 264-265.4 and a delay of 2.17-2.5 put every write of the movie on FCEUX's cycle,
   * 266 or 3 do not.
   */
  /**
   * This NES's dot of the start of FCEUX's `DoLine` (its 256-dot run) on a visible line, for the
   * sprite-0 flag (`sprite0HitDot`); `null` sets the flag at the hit line's start as xrom-libs' NES
   * does. 1 fits every sprite-0 wait of frames 1-8 000 (STATUS §3).
   */
  /** Whether a `$2006` set inside a rendering line before `fixYDot` gets the line's vertical step (see `n.write`). */
  fixY = true;
  fixYDot = 253;
  fixYLine = -1;
  fixYMask = -1;
  /**
   * The CPU's data bus: the last byte read (FCEUX's `X.DB`), and whether `$5000-$7FFF` answers with
   * it. Off for Predator: FCEUX gives its MMC1 board 8 KB of PRG RAM at `$6000-$7FFF` (zeros at
   * power-on), as xrom-libs' mapper has it. The sound code reads `$7FFD-$7FFE` through a stale
   * pointer (`$81D8`, from movie frame 4193): FCEUX read 0 there, the bus `$7F` (STATUS §3).
   */
  bus = 0;
  openBus = false;
  /** The cycle the pending sprite-0 flag comes on, whether it was armed a line ahead, and the running instruction's end. */
  sprite0At = Infinity;
  sprite0Early = false;
  instrEnd = 0;
  sprite0Dot: number | null = 1;

  /**
   * The x where sprite 0 hits the background on visible line `line` as the PPU just drew it, or -1:
   * the first x < 255 where both are opaque, neither clipped in the left 8 pixels.
   */
  /**
   * When FCEUX's old PPU raises the sprite-0 flag on visible line `line`, as a dot of this NES's line
   * (`sprite0Dot` = this NES's dot of FCEUX's `DoLine` start), or -1 for no hit. FCEUX (`ppu.cpp`)
   * draws the background a tile at a time as far as the CPU has got (`RefreshLine(lastpixel)`,
   * lastpixel = 3 × the cycles since `ResetRL`, 16 dots before the line's 256): tile k is screen
   * pixels 8(k - 2) to 8(k - 2) + 7, drawn once lastpixel >> 3 passes k, one tile sooner while
   * sprite 0's own x is due (the `lasttile++` hack). `CheckSpriteHit(lastpixel)` then takes the
   * first x from sprite 0's x on where the sprite's row and the drawn background are both opaque,
   * x < lastpixel - 16 and x < 255. The background's left 8 pixels count as clear when it is clipped
   * (PPUMASK bit 1); the sprite's clip is not looked at. `bg`: the background's opaque pixels.
   */
  sprite0HitDot(line: number, bg?: Uint8Array): number {
    const p = this.ppu as unknown as { oam: Uint8Array; ctrl: number; mask: number; bgOpaque: Uint8Array; spriteRow(t: number, r: number, tall: boolean): [number, number] };
    const opaque = bg ?? p.bgOpaque;
    if ((p.mask & 0x18) !== 0x18) return -1;
    const tall = (p.ctrl & 0x20) !== 0;
    const h = tall ? 16 : 8;
    let row = line - (p.oam[0] + 1);
    if (row < 0 || row >= h) return -1;
    if (p.oam[2] & 0x80) row = h - 1 - row;
    const [lo, hi] = p.spriteRow(p.oam[1], row, tall);
    const bits = lo | hi;
    const sx = p.oam[3];
    const hits: number[] = [];
    for (let c = 0; c < 8; c++) {
      const x = sx + c;
      if (x >= 255) break;
      if (x < 8 && !(p.mask & 0x02)) continue;
      if (bits & (p.oam[2] & 0x40 ? 1 << c : 0x80 >> c) && opaque[x]) hits.push(x);
    }
    if (!hits.length) return -1;
    for (let lp = 0; lp <= 272; lp++) {
      let last = lp >> 3;
      if (sx < lp - 16 && !(sx < (last - 2) * 8)) last++;
      if (last > 34) last = 34;
      if (hits.some((x) => x < lp - 16 && last >= (x >> 3) + 3)) return lp - 16 + (this.sprite0Dot ?? 0);
    }
    return -1;
  }

  /**
   * The background's opaque pixels of the next visible line as the PPU stands now (its row one on,
   * the horizontal scroll from `t`), as `drawLine` would find them: for a hit armed a line ahead.
   */
  bgOpaqueNext(): Uint8Array {
    const p = this.ppu as unknown as { t: number; fineX: number; y: number; ctrl: number; mask: number; vram: Uint8Array; bank(n: number): number; pattern(a: number): number };
    const out = new Uint8Array(256);
    if (!(p.mask & 0x08)) return out;
    const scrollX = ((p.t >> 10) & 1) * 256 + (p.t & 31) * 8 + p.fineX;
    const wy = (p.y + 1) % 480;
    const patterns = p.ctrl & 0x10 ? 0x1000 : 0;
    for (let x = 0; x < 256; x++) {
      if (x < 8 && !(p.mask & 0x02)) continue;
      const wx = (scrollX + x) % 512;
      const nt = p.bank((wx >> 8) | ((wy >= 240 ? 1 : 0) << 1));
      const tile = p.vram[nt + ((wy % 240) >> 3) * 32 + ((wx & 255) >> 3)];
      const fy = wy % 240 & 7;
      const bit = 7 - (wx & 7);
      out[x] = ((p.pattern(patterns + tile * 16 + fy) | p.pattern(patterns + tile * 16 + fy + 8)) >> bit) & 1;
    }
    return out;
  }

  /**
   * The PPU's vertical position kept as the console's loopy `v` keeps it (nametable bit, coarse Y
   * 0-31, fine Y), not as xrom-libs' 0-479 row, which clamps a coarse Y of 30 or 31 to 29. TMNT
   * sets the scroll's Y to `$FC` (movie frame 701, the screen before the turtles' lair): the PPU
   * then draws four lines from rows 30-31 (the attribute bytes read as tiles) and goes on from row 0
   * of the SAME nametable — a coarse Y of 31 wraps without the nametable flip that row 29's does.
   * xrom-libs' row went into the other nametable, its background was blank under sprite 0 on line
   * 194, the game's sprite-0 wait (`$8029`) never ended and the run lagged (STATUS §3). Replaces the
   * PPU's `scanline` (the rest of it as xrom-libs' has it). Rows 30-31 are drawn from the
   * nametable's bytes there; their attributes are read 64 bytes on (a picture of garbage rows only).
   */
  /** The CPU cycle FCEUX clears the vblank and sprite-0 flags at (line 261), Infinity once done. */
  clearAt = Infinity;
  private clearFlags() {
    const f = this.nes as unknown as { vblank: boolean; sprite0: boolean };
    f.vblank = false;
    f.sprite0 = false;
    this.clearAt = Infinity;
  }

  private loopyY() {
    const q = this.ppu as unknown as {
      scanline(l: number): void; drawLine(l: number): void; bank(n: number): number;
      t: number; v: number; y: number; yReload: boolean; mask: number; oamAddr: number;
      banked: boolean; chrLines: number[][]; mapper: { chrAt?(a: number): number } | null;
    };
    let vy = 0; // nametable Y bit << 8 | coarse Y × 8 + fine Y (0-255)
    const of = (a: number) => (((a >> 11) & 1) << 8) | (((a >> 5) & 31) << 3) | ((a >> 12) & 7);
    const bank = q.bank.bind(q);
    q.scanline = (line: number) => {
      if (line === 0) {
        if (q.mask & 0x18) q.v = (q.v & ~0x7be0) | (q.t & 0x7be0);
        vy = of(q.t);
        q.yReload = false;
      } else if (line < 240) {
        if (q.yReload) {
          vy = of(q.v);
          q.yReload = false;
        } else {
          const y = vy & 255;
          vy = y === 239 ? (vy ^ 256) & 256 : y === 255 ? vy & 256 : vy + 1;
        }
      }
      if (line === 241) q.oamAddr = 0;
      if (line < 240) {
        const y = vy & 255;
        const n = vy >> 8;
        if (q.banked) q.chrLines[line] = Array.from({ length: 8 }, (_, slot) => q.mapper!.chrAt!(slot * 0x400));
        if (y < 240) {
          q.y = n * 240 + y;
          q.drawLine(line);
        } else {
          q.y = n * 240 + y - 16; // rows 28-29, read 64 bytes on: rows 30-31
          q.bank = (k: number) => bank(k) + 0x40;
          q.drawLine(line);
          q.bank = bank;
        }
      }
    };
  }

  /** `$2002` read as FCEUX's old PPU answers it (`readStatus` above), not with the console's race. */
  fceuxStatus = true;
  /** FCEUX's vblank flag comes this many cycles before `vblankAt` on this NES's grid. */
  flagLead = 0.5;
  /** CPU cycles from `vblankAt` to the NMI being pulled (0: xrom-libs' own timing). */
  nmiDelay = 2.5;
  /** The dot of a visible line the MMC3 is clocked at, and of the pre-render line. */
  irqDot = 265;
  preDot = 256;
  /**
   * FCEUX's own clock from its power-on (`clockFrame`, the constructor) instead of the numbers
   * measured on Bad Dudes (which pressed reset on frame 5): the NMI, the MMC3's clocks and the
   * vblank flag where FCEUX's dot count puts them on each frame.
   */
  fceuxClock = true;
  /** The frame (and `runTo`) as FCEUX's old PPU runs it (true), or xrom-libs' NES's own. */
  fceuxFrame = true;
  /** A DMC byte fetch stops the CPU for 4 cycles, as in FCEUX (false: xrom-libs' NES, no stall). */
  dmcStall = true;
  /** FCEUX's DMC timing (`FceuxDmc`), for the stalls only: its sound and IRQ stay xrom-libs'. */
  readonly dmc = new FceuxDmc();
  /** CPU cycles a `$4014` sprite DMA takes: FCEUX's 256 reads and 256 writes (xrom-libs' NES: 513). */
  dmaCycles = 512;
  /** Lines 241 still to come whose vblank a soft reset keeps down, and whether this one's is. */
  private dead = 0;
  private quiet = false;
  /** Lines 240 to pass before the reset asked for by `softReset` is pressed (0: none asked). */
  private resetLines = 0;

  /**
   * The reset button as FCEUX presses it for a movie row's soft-reset command (its `ResetNES`):
   * the CPU starts from the reset vector with only the I flag set and its stack pointer kept; the
   * MMC3's registers go back to their power-on banks with its IRQ off; PPUCTRL, PPUMASK, the write
   * toggle and the PPU bus are cleared; and the PPU is "dead" for two frames (`ppudead = 2`): no
   * vblank flag, no NMI. The sound chip is left as it is.
   *
   * FCEUX's frame starts a line before the vblank flag (`X6502_Run(256 + 85)`, then the flag), so
   * the button is pressed at the start of line 240, 2 cycles in (`pressReset`). Call this in the `beforeVblank` (line 241)
   * that ends the movie frame two before the one with the command: the reset falls at the next
   * line 240, and that frame's vblank and the next one's stay down. Bad Dudes' TAS presses it on
   * movie frame 5 (STATUS §3).
   */
  softReset() {
    this.resetLines = 1;
  }

  private pressReset() {
    const cpu = this.nes.cpu;
    // The reset vector is taken where the instruction in flight at the frame's start ended. In
    // FCEUX that was 2 cycles past the start on movie frame 5 (`c` line of frame 4, 119 125,
    // against its frame grid); here the CPU's own last instruction would end elsewhere.
    const frameStart = (this.nes as unknown as { frame: number }).frame * FRAME_CYCLES + 240 * (341 / 3);
    cpu.cycles = Math.ceil(frameStart) + 2;
    cpu.pc = this.peek(0xfffc) | (this.peek(0xfffd) << 8);
    cpu.p = 0x04 | 0x20;
    cpu.jammed = false;
    const mapper = this.nes.mapper as unknown as Record<string, unknown> & { regs?: number[] };
    if (mapper.regs?.length === 8) {
      [0, 2, 4, 5, 6, 7, 0, 1].forEach((v, i) => (mapper.regs![i] = v));
      Object.assign(mapper, { select: 0, latch: 0, counter: 0, reload: false, enabled: false, irq: false, mirroring: 'vertical' });
    }
    const nes = this.nes as unknown as { ppuCtrl: number; ppuMask: number; nmiAt: number };
    nes.ppuCtrl = 0;
    nes.ppuMask = 0;
    nes.nmiAt = Infinity;
    const ppu = this.ppu as unknown as { ctrl: number; mask: number; w: number };
    ppu.ctrl = 0;
    ppu.mask = 0;
    ppu.w = 0;
    this.ppuLatch = 0;
    this.dead = 2;
  }

  get cpu() {
    return this.nes.cpu;
  }

  /** A CPU byte without side effects (RAM or cartridge). */
  peek(a: number): number {
    if (a < 0x2000) return this.ram[a & 0x7ff];
    if (a >= 0x6000) return this.nes.mapper.read(a);
    return 0;
  }

  /** The PRG file offset (past the iNES header) a CPU address $8000-$FFFF reads now. */
  prgOffset(a: number): number {
    const banks = this.cart.prg.length / 0x2000;
    return (this.nes.mapper.bankAt(a) % banks) * 0x2000 + (a & 0x1fff);
  }

  /** The 8 KB PRG bank at a CPU address now. */
  bankAt(a: number): number {
    return this.nes.mapper.bankAt(a) % (this.cart.prg.length / 0x2000);
  }

  /** The PPU's current VRAM address (loopy v) and the CIRAM page a nametable address lands on. */
  get vramAddress(): number {
    return (this.ppu as unknown as { v: number }).v & 0x3fff;
  }
  ciramPage(address: number): number {
    return (this.ppu as unknown as { bank(n: number): number }).bank((address >> 10) & 3) >> 10;
  }

  frame(buttons = 0, buttons2 = this.buttons2) {
    this.nes.buttons = buttons;
    this.buttons2 = buttons2;
    this.nes.runFrame();
  }

  frames(n: number, buttons = 0) {
    for (let i = 0; i < n; i++) this.frame(buttons);
  }
}

/** This NES's cycle at FCEUX's power-on: line 240 of frame 0 (`Machine.clockFrame`). */
const FCEUX_ORIGIN = 240 * 341 / 3;

/** FCEUX's DMC periods (NTSC, `NTSCDMCTable`), by the low four bits of `$4010`. */
const DMC_PERIODS = [428, 380, 340, 320, 286, 254, 226, 214, 190, 160, 142, 128, 106, 84, 72, 54];

/**
 * The DMC's reader and output unit as FCEUX 2.6 times them (`sound.cpp`), to put its fetches' CPU
 * stalls where FCEUX has them. TMNT III plays its voices through the DMC (STATUS §3): each byte
 * fetched costs the CPU 4 cycles, and the game's random numbers (`$43/$44`, stepped by the main loop
 * between NMIs) take the next value or not by a few cycles.
 *
 * `hook(t)` is `FCEU_SoundCPUHook` at CPU cycle `t`: first `DMCDMA` (a fetch when bytes are left and
 * the buffer is empty), then the bit timer counted down by the cycles since the last hook; every
 * eighth bit moves the buffer into the shift register and empties it. Returns the cycles stolen.
 */
export class FceuxDmc {
  acc = 1;
  period = DMC_PERIODS[0];
  bit = 0;
  haveDma = false;
  size = 0;
  sizeLatch = 0;
  /** The CPU cycle of the last hook: FCEUX's power-on (`DMCacc = 1`) is `FCEUX_ORIGIN` here. */
  last = 0;

  write(a: number, v: number) {
    if (a === 0x4010) this.period = DMC_PERIODS[v & 15];
    else if (a === 0x4013) this.sizeLatch = v;
    else if (a === 0x4015) {
      if (!(v & 0x10)) this.size = 0;
      else if (!this.size) this.size = this.sizeLatch * 16 + 1;
    }
  }

  hook(t: number): number {
    let stolen = 0;
    if (this.size && !this.haveDma) {
      stolen = 4;
      this.haveDma = true;
      this.size--; // the loop flag ($4010 bit 6) restarts it: not used by this game so far
    }
    this.acc -= t - this.last;
    this.last = t;
    while (this.acc <= 0) {
      this.acc += this.period;
      this.bit = (this.bit + 1) & 7;
      if (!this.bit) this.haveDma = false;
    }
    // The stall's cycles are counted by the next hook (FCEUX adds them to `_tcount` after it was read).
    return stolen;
  }
}

/** Everything a running machine holds, copied: numbers, booleans, strings, arrays and typed arrays. */
type State = Map<object, Record<string, unknown>>;

function copyValue(v: unknown): unknown {
  if (ArrayBuffer.isView(v)) return (v as Uint8Array).slice();
  if (Array.isArray(v)) return v.map(copyValue);
  return v;
}

/**
 * What a state holds: the NES, its CPU, mapper and PPU, and — unlike the games' copies, whose
 * states lost `lastP`, `edgeNmi`, `clearAt` and the DMC's timer — this machine and its DMC too.
 */
function objectsOf(m: Machine): object[] {
  return [m.nes, m.nes.cpu, m.nes.mapper, m.ppu, m, m.dmc];
}

/** The cartridge's own bytes (PRG and CHR ROM) are never put in a state: not a copy of the ROM. */
function isCartBytes(m: Machine, v: unknown): boolean {
  return ArrayBuffer.isView(v) && (v.buffer === m.cart.prg.buffer || (m.cart.chr.length > 0 && v.buffer === m.cart.chr.buffer));
}

/** The PPU's pictures: output only, ~1 MB a state — left out of a light state. */
const PICTURES = new Set(['pixels', 'indices', 'background', 'sprites', 'chrLines', 'bgOpaque']);

/**
 * A save state of the machine (the parts xrom-libs' classes keep as fields). `light`: without the
 * PPU's pictures, for searches that keep thousands of states (the next frame draws them anew).
 */
export function saveState(m: Machine, light = false): State {
  const s: State = new Map();
  for (const o of objectsOf(m)) {
    const rec: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(o)) {
      if (light && o === m.ppu && PICTURES.has(k)) continue;
      if (typeof v === 'function' || (typeof v === 'object' && v !== null && !ArrayBuffer.isView(v) && !Array.isArray(v))) continue;
      // Callbacks (beforeVblank, unset or not) and the sound log are the caller's, not state.
      if (k === 'writes' || k === 'beforeVblank' || v === undefined || isCartBytes(m, v)) continue;
      rec[k] = copyValue(v);
    }
    s.set(o, rec);
  }
  return s;
}

/** A state as plain records in `objectsOf` order, for `node:v8` serialize (states.ts' disk cache). */
export function stateRecords(m: Machine, s: State): Record<string, unknown>[] {
  return objectsOf(m).map((o) => s.get(o)!);
}
export function stateFrom(m: Machine, records: Record<string, unknown>[]): State {
  const objs = objectsOf(m);
  return new Map(records.map((r, i) => [objs[i], r]));
}

export function loadState(m: Machine, s: State) {
  for (const [o, rec] of s) {
    for (const [k, v] of Object.entries(rec)) {
      const cur = (o as Record<string, unknown>)[k];
      if (ArrayBuffer.isView(cur)) (cur as Uint8Array).set(v as Uint8Array);
      else if (Array.isArray(cur) && Array.isArray(v) && !Array.isArray(v[0])) cur.splice(0, cur.length, ...v);
      else (o as Record<string, unknown>)[k] = copyValue(v);
    }
  }
  (m.nes as unknown as { writes: unknown[] }).writes.length = 0;
}
