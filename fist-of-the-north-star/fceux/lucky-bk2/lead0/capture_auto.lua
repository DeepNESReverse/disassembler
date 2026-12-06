-- The capture without a person at FCEUX: movie_capture.lua's hooks (beside this file), then the
-- movie played read-only at full speed, and FCEUX closed when it ends. capture.sh starts it:
--   CAPTURE_MOVIE=<movie.fm2> fceux --no-config 1 --sound 0 --loadlua capture_auto.lua <rom>
-- The result is movie_capture.play.txt beside this file (see movie_capture.lua for its lines).
local here = debug.getinfo(1, 'S').source:match('^@(.*/)') or './'
dofile(here .. 'movie_capture.lua')

local fm2 = assert(os.getenv('CAPTURE_MOVIE'), 'CAPTURE_MOVIE=<movie.fm2> is not set')
-- CAPTURE_GENIE=<code,code,…>: Game Genie codes on for the whole pass (a hack tried in FCEUX itself).
for code in string.gmatch(os.getenv('CAPTURE_GENIE') or '', '[^,]+') do
  assert(emu.addgamegenie(code), 'FCEUX did not take the Game Genie code ' .. code)
end
assert(movie.play(fm2, true), 'FCEUX did not start the movie ' .. fm2)
emu.speedmode('maximum')

-- A line of progress now and then, for capture.sh's log.
-- CAPTURE_RAM=<addr:value,…> (hex): RAM cells held, written before every frame — FCEUX's own RAM
-- cheats, for a hack that keeps a routine in RAM the game leaves alone.
local held = {}
for a, v in string.gmatch(os.getenv('CAPTURE_RAM') or '', '(%x+):(%x+)') do
  held[#held + 1] = { tonumber(a, 16), tonumber(v, 16) }
end
-- CAPTURE_SHOT=<frame,frame,…>: FCEUX's own screenshot of those movie frames (its palette, as a
-- player sees the game there), as shot-<frame>.png beside this file.
local shots = {}
for f in string.gmatch(os.getenv('CAPTURE_SHOT') or '', '%d+') do shots[tonumber(f)] = true end
local log = io.open(here .. 'capture_auto.log', 'w')
local started = false
local stopAt = tonumber(os.getenv('CAPTURE_UNTIL') or '')
while true do
  local mode = movie.mode()
  if mode == 'playback' then
    started = true
    local f = movie.framecount()
    if f % 1000 == 0 then log:write(string.format('frame %d of %d\n', f, movie.length())); log:flush() end
    -- CAPTURE_UNTIL=<frame>: stop there (a short pass, e.g. for CAPTURE_TRACE).
    if stopAt and f >= stopAt then break end
    if shots[f] then gui.savescreenshotas(here .. 'shot-' .. f .. '.png') end
  elseif started then
    break
  end
  for _, c in ipairs(held) do memory.writebyte(c[1], c[2]) end
  emu.frameadvance()
end
log:write('done\n')
log:close()
emu.exit()
