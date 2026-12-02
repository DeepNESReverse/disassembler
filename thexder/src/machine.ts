/**
 * The cartridge on xrom-libs' headless NES, with the bus open to look at: every instruction start,
 * every CPU read and write, and where in the PRG file a CPU address is under the MMC3's banks.
 *
 * Nothing in xrom-libs is changed — the `Nes` instance's private `read`/`write` and its CPU's
 * `step` are wrapped here (the CPU's bus calls `this.read`, so an instance property takes over).
 */

import { Nes, parseRom, BUTTON, FRAME_CYCLES, type Cartridge } from '../libs/nes/src/nes.ts';
import { Ppu } from '../libs/nes/src/ppu.ts';
import { OPCODES } from '@xromdev/cpu6502';

export { BUTTON };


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
  /** Per visible line of the last frame: the nametable-plane x (0-511) and y (0-479) it starts at. */
  readonly lineX = new Int16Array(240);
  readonly lineY = new Int16Array(240);
  /** PPUMASK and PPUCTRL each visible line was drawn with. */
  readonly lineMask = new Uint8Array(240);
  readonly lineCtrl = new Uint8Array(240);
  /** Called at the start of line 240, where FCEUX's frame starts (its pads change there). */
  atFrameStart?: () => void;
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

  /** `file`: the iNES file's bytes (Node: `romFile()` from rom.ts; the browser: fetched). */
  constructor(file: Uint8Array) {
    this.cart = parseRom(new Uint8Array(file));
    this.nes = new Nes(this.cart);
    this.ppu = new Ppu(this.cart, this.nes.mapper);
    this.nes.ppu = this.ppu;
    const n = this.nes as unknown as { read(a: number): number; write(a: number, v: number): void; ram: Uint8Array };
    this.ram = n.ram;
    // FCEUX powers on with the RAM as 00 00 00 00 FF FF FF FF over and over (the capture's first
    // frame), xrom-libs' NES with zeros. Terminator 2 read cells it never wrote before the title,
    // so the run here starts from FCEUX's pattern.
    for (let a = 0; a < this.ram.length; a++) this.ram[a] = a & 4 ? 0xff : 0;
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
      let v = pin ?? read(a);
      // `$4015` bit 4 (DMC bytes left) as FCEUX's DMC has it (`FceuxDmc.size`), not xrom-libs' own
      // count, which ends a sample at another time.
      if (a === 0x4015 && this.dmcStall) v = (v & ~0x10) | (this.dmc.size ? 0x10 : 0);
      if (a === 0x4017) {
        v = 0x40 | (this.strobe2 ? this.buttons2 & 1 : this.pad2 & 1);
        if (!this.strobe2) this.pad2 = (this.pad2 >> 1) | 0x80;
      }
      if (a >= 0x2000 && a < 0x4000) {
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
      if (a >= 0x2000 && a < 0x4000) this.ppuLatch = v;
      if (a === 0x4016) {
        this.strobe2 = v & 1;
        if (this.strobe2) this.pad2 = this.buttons2;
      }
      if (a >= 0x4010 && a <= 0x4015) this.dmc.write(a, v);
      write(a, v);
      if (a === 0x4014) this.nes.cpu.cycles += this.dmaCycles - 513;
    };
    // The scroll each visible line is drawn with: x and y in the 512 × 480 nametable plane.
    const ppu = this.ppu as unknown as { scanline(l: number): void; t: number; fineX: number; y: number; mask: number; ctrl: number };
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
    let edgeNmi = Infinity;
    nes.vblankEdge = (now) => {
      if (this.quiet) {
        if (now >= nes.vblankAt) nes.vblankAt = Infinity;
        return;
      }
      const at = nes.vblankAt;
      vblankEdge(now);
      if (this.nmiDelay && at !== Infinity && nes.nmiAt === at) edgeNmi = nes.nmiAt = at + this.nmiDelay;
    };
    nes.readStatus = () => {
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
      edgeNmi = Infinity;
      readStatus();
      if (this.nmiDelay && edgeNmi !== Infinity) nes.nmiAt = edgeNmi;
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
    let pi = 0x04;
    f.runTo = (target, onStep) => {
      const c = f.cpu;
      while (c.cycles < target && !c.jammed) {
        f.vblankEdge(c.cycles);
        if (c.cycles >= f.nmiAt + 1 && f.nmiLate) f.nmiLate = false;
        else if (c.cycles >= f.nmiAt + 1) {
          f.nmiAt = Infinity;
          c.nmi();
        } else if (!(pi & 0x04) && ((f.mapper as { irq?: boolean }).irq || f.soundIrq(c.cycles))) {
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
        pi = c.p;
        // FCEUX's sound hook, before the instruction runs and with its base cycles counted
        // (`X6502_Run`: `ADDCYC(CycTable[b1])`, then `FCEU_SoundCPUHook(temp)`): a DMC fetch there
        // stops the CPU for 4 cycles (four `X6502_DMR`). xrom-libs' NES fetches without stopping it.
        if (this.dmcStall) c.cycles += this.dmc.hook(c.cycles + OPCODES[this.peek(pc)].cycles);
        c.step();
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
      if (this.fceuxClock) this.clockFrame(f.frame);
      for (let line = 0; line < 262; line++) {
        f.line = line;
        // FCEUX's frame starts at its line 240: the movie's next pads are in from there (Front Line
        // reads the pad in its main loop, and on movie frame 7444 it did so at line 240: STATUS §3).
        if (line === 240) this.atFrameStart?.();
        f.ppu?.scanline?.(line);
        if (line === 241) {
          f.beforeVblank?.();
          f.vblankAt = start + 241 * LINE + 1 / 3;
          f.oamAddr = 0;
        }
        if (line === 261) {
          f.vblank = false;
          f.vblankAt = Infinity;
          f.sprite0 = false;
          f.overflow = false;
        }
        if (line === hit && line < 240 && rendering()) f.sprite0 = true;
        if (line < 240 && rendering() && !f.overflow) f.evaluate(line);
        // Whether rendering is on is FCEUX's question at the hook's dot, not at the line's start
        // (`if (ScreenON || SpriteON) GameHBIRQHook()`): TMNT III turns it off inside line 261 on
        // movie frame 79 166, before dot 256, and FCEUX's MMC3 then is not clocked (STATUS §3).
        const clocks = line < 240 || line === 261;
        // FCEUX's `DoLine`: `X6502_Run(256)`, `X6502_Run(6)`, `Fixit2()`, `X6502_Run(4)`, the hook;
        // its pre-render line calls the hook right after the 256. `irqDot` is that 266 on this NES's
        // grid.
        const dot = (f.ppuCtrl & 0x38) === 0x18 ? 325 + this.irqDot - 266 : line === 261 ? this.preDot : this.irqDot;
        if (clocks) {
          f.runTo(start + line * LINE + dot / 3, onStep);
          if (rendering()) f.mapper.scanline?.(line);
        }
        f.runTo(start + (line + 1) * LINE, onStep);
      }
      f.frame++;
    };
    ppu.scanline = (line) => {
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
  /** `$2002` read as FCEUX's old PPU answers it (`readStatus` above), not with the console's race. */
  fceuxStatus = process.env.FCEUX_STATUS !== '0';
  /** FCEUX's vblank flag comes this many cycles before `vblankAt` on this NES's grid. */
  flagLead = Number(process.env.FLAG_LEAD ?? 0.5);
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
  fceuxClock = process.env.FCEUX_CLOCK !== '0';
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

function objectsOf(m: Machine): object[] {
  return [m.nes, m.nes.cpu, m.nes.mapper, m.ppu];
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
      if (k === 'writes' || k === 'beforeVblank' || v === undefined) continue;
      rec[k] = copyValue(v);
    }
    s.set(o, rec);
  }
  return s;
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
