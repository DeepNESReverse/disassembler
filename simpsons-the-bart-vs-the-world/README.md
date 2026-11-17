# The Simpsons: Bart vs. the World (NES)

Bart vs. the World taken apart from its cartridge: ktwo's "best ending" TAS (TASVideos 6760M) converted
from BizHawk to FCEUX and played on a headless NES in step with FCEUX; the levels drawn whole from the
cartridge come next.

## Getting it

```sh
git clone --recursive https://github.com/DeepNESReverse/disassembler
cd disassembler/simpsons-the-bart-vs-the-world
npm run setup
```

The cartridge is not here and never will be: bring your own dump. `src/rom.ts` says where it is read from
(by default a library in `~/roms/dendy/nes`), and `BART_ROM=` overrides that. `STATUS.md` has every
finding with the experiment that proves it.

Run the tools from this folder, with Node 22 or newer:
`node --experimental-strip-types --no-warnings src/<tool>.ts`.
