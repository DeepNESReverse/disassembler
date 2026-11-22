# Chip 'n Dale Rescue Rangers (NES)

Chip 'n Dale Rescue Rangers taken apart from its cartridge: Aglar's one-player TAS (TASVideos 1816M) captured in
FCEUX and played on a headless NES in step with it; every zone drawn whole from the cartridge.

## Getting it

```sh
git clone --recursive https://github.com/DeepNESReverse/disassembler
cd disassembler/chip-n-dale-s-rescue-rangers
npm run setup
```

The cartridge is not here and never will be: bring your own dump. `src/rom.ts` says where it is read from
(by default a library in `~/roms/dendy/nes`), and `CHIPNDALE_ROM=` overrides that. `STATUS.md` has every
finding with the experiment that proves it.

Run the tools from this folder, with Node 22 or newer:
`node --experimental-strip-types --no-warnings src/<tool>.ts`.
