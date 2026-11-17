# RoboCop 3 (NES)

RoboCop 3 taken apart from its cartridge: dragonxyk's TAS (TASVideos 1178M) converted from FCEU's old
`.fcm` to FCEUX's `.fm2` and played on a headless NES in step with FCEUX; the levels drawn whole from the
cartridge come next.

## Getting it

```sh
git clone --recursive https://github.com/DeepNESReverse/disassembler
cd disassembler/robocop-3
npm run setup
```

The cartridge is not here and never will be: bring your own dump. `src/rom.ts` says where it is read from
(by default a library in `~/roms/dendy/nes`), and `ROBOCOP3_ROM=` overrides that. `STATUS.md` has every
finding with the experiment that proves it.

Run the tools from this folder, with Node 22 or newer:
`node --experimental-strip-types --no-warnings src/<tool>.ts`.
