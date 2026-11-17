-- The capture without a person at FCEUX: movie_capture.lua's hooks (beside this file), then the
-- movie played read-only at full speed, and FCEUX closed when it ends. capture.sh starts it:
--   CAPTURE_MOVIE=<movie.fm2> fceux --no-config 1 --sound 0 --loadlua capture_auto.lua <rom>
-- The result is movie_capture.play.txt beside this file (see movie_capture.lua for its lines).
local here = debug.getinfo(1, 'S').source:match('^@(.*/)') or './'
dofile(here .. 'movie_capture.lua')

local fm2 = assert(os.getenv('CAPTURE_MOVIE'), 'CAPTURE_MOVIE=<movie.fm2> is not set')
assert(movie.play(fm2, true), 'FCEUX did not start the movie ' .. fm2)
emu.speedmode('maximum')

-- A line of progress now and then, for capture.sh's log.
local log = io.open(here .. 'capture_auto.log', 'w')
local started = false
while true do
  local mode = movie.mode()
  if mode == 'playback' then
    started = true
    local f = movie.framecount()
    if f % 1000 == 0 then log:write(string.format('frame %d of %d\n', f, movie.length())); log:flush() end
  elseif started then
    break
  end
  emu.frameadvance()
end
log:write('done\n')
log:close()
emu.exit()
