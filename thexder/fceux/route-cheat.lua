-- Our run (route.fm2) has infinite energy from map 4 on (STATUS §5, src/run.ts HOLD).
-- Start this script, then Movie > Play Movie > route.fm2 (read-only). From movie frame 10325
-- the energy $D8/$D9 is set to 200 at the start of every frame, as the run was searched with
-- (our NES writes it at line 240, where FCEUX's frame and this callback start).
local FROM = 10325
emu.registerbefore(function()
  if movie.framecount() + 1 >= FROM then
    memory.writebyte(0xD8, 200)
    memory.writebyte(0xD9, 0)
  end
end)
