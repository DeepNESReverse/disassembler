# The Punisher (NES)

The Punisher taken apart from its cartridge: XTREMAL93's maximum-kills TAS (TASVideos 4269M) converted
from BizHawk to FCEUX, and why FCEUX and the headless NES do not yet play it as NesHawk did — the title's
loaders race the vblank by a few cycles. The levels drawn whole from the cartridge come next.

## Getting it

```sh
git clone --recursive https://github.com/DeepNESReverse/disassembler
cd disassembler/punisher-the
npm run setup
```

The cartridge is not here and never will be: bring your own dump. `src/rom.ts` says where it is read from
(by default a library in `~/roms/dendy/nes`), and `PUNISHER_ROM=` overrides that. `STATUS.md` has every
finding with the experiment that proves it.

Run the tools from this folder, with Node 22 or newer:
`node --experimental-strip-types --no-warnings src/<tool>.ts`.
