# Take codec prototype (2026-11-19)

The maps page's take (out/levels/take.bin.gz) packed the way a cartridge keeps its data, and
unpacked back with every frame checked against the original state (sprites hidden below the field
normalised: the page never draws them).

    gunzip -c ../../../out/levels/take.bin.gz > terminator-2-judgment-day.bin
    python3 codec.py terminator-2-judgment-day.bin     # pack, unpack, check, sizes per stream
    python3 chunks.py                                  # the same, cut where the area changes

T2 (42 825 frames): 3 284 KB gzip today → 424 KB gzip / 365 KB brotli, 0 frames differ.
Cut into 33 pieces by area: 557 KB together, a piece 5–20 KB (the longest 108 KB).

- background: nametables 2-3 are copies of 0-1 (vertical mirroring, checked every frame); a tile
  through a world map the unpacker builds (map place 2-5, scroll 8-11), its first look as a 2x2
  block from a dictionary (31 887 blocks, 2 839 different)
- sprites: the visible list against the last frame's — keep runs, moved runs, a sprite moved with
  a new tile, else 4 bytes against its neighbour in the frame
- sound: by owner (music, effects, else), a frame's writes as an earlier frame's of that owner
