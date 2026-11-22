# Double Dragon (USA)

The NES Double Dragon (Technos Japan, 1988) taken apart from its cartridge: the four missions drawn whole
and checked against the game frame by frame, Alyosha's TAS (TASVideos 3211M) played over them in step
with FCEUX, the enemies and the weapons, the hearts and the moves they open, and the cheats.
`STATUS.md` has every finding with the experiment that proves it.

```sh
npm run setup
node --experimental-strip-types --no-warnings src/render.ts      # out/levels/area-<k>.png
node --experimental-strip-types --no-warnings src/check.ts 10    # the maps against the run
```

The cartridge is read in place from `~/roms/dendy/nes/Double Dragon (USA).nes` (`DD1_ROM=` to change
it); it is never copied here. The FCEUX capture of the TAS (`fceux/movie_capture.play.txt`) is in the
repository's `recordings` release.
