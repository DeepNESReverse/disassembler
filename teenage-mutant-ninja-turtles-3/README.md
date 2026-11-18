# Teenage Mutant Ninja Turtles III: The Manhattan Project (NES)

Teenage Mutant Ninja Turtles III taken apart from its cartridge: Geesk, GJJJGJJJ and aiqiyou's two-player
TAS (TASVideos 4420M) captured in FCEUX and played on a headless NES in step with it; the levels drawn
whole from the cartridge come next.

## Getting it

```sh
git clone --recursive https://github.com/DeepNESReverse/disassembler
cd disassembler/teenage-mutant-ninja-turtles-3
npm run setup
```

The cartridge is not here and never will be: bring your own dump. `src/rom.ts` says where it is read from
(by default a library in `~/roms/dendy/nes`), and `TMNT3_ROM=` overrides that. `STATUS.md` has every
finding with the experiment that proves it.

Run the tools from this folder, with Node 22 or newer:
`node --experimental-strip-types --no-warnings src/<tool>.ts`.
