# Teenage Mutant Ninja Turtles (NES)

Teenage Mutant Ninja Turtles (Konami/Ultra, 1989) taken apart from its cartridge: adelikat's TAS
(TASVideos 1594M) captured in FCEUX and played on a headless NES in step with it; the overhead maps of
areas 1-5 and every side-view interior behind their hatches and doors (the dam and the Technodrome
among them) drawn whole from the cartridge and checked against the run; the passages between them;
the enemies, bosses and items; the known Game Genie codes checked and our own.

## Getting it

```sh
git clone --recursive https://github.com/DeepNESReverse/disassembler
cd disassembler/teenage-mutant-ninja-turtles
npm run setup
```

The cartridge is not here and never will be: bring your own dump. `src/rom.ts` says where it is read from
(by default a library in `~/roms/dendy/nes`), and `TMNT_ROM=` overrides that. `STATUS.md` has every
finding with the experiment that proves it.

Run the tools from this folder, with Node 22 or newer:
`node --experimental-strip-types --no-warnings src/<tool>.ts`.
