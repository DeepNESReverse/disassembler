-- The user's own play of Fist of the North Star, recorded for the maps (record_play.lua's take with
-- the sound, xrom-libs/nes/fceux): what was pressed and what the game kept in RAM, frame by frame.
--
--   FCEUX_HOME=<a copy of ~/.fceux> fceux --loadlua fceux/play-record.lua "<rom.nes>"
--
-- It powers the console on again first, so the take starts where the headless NES starts. Then:
--   * the hero's health `$73` held at 56 (the KEN bar's 7 × 8; it falls to 0 before each death in
--     the bk2's capture, src/experiments: STATUS §4a) — he cannot die;
--   * `$FF` held at PLAY_STAGE − 1 until the game starts that stage (`$C0A2`: a start with `$FF` ≠ 0
--     sets the stage `$EE` = `$FF`), so Start on the title goes straight there (2 = Gayler's City
--     Group).
-- Every frame goes to play/<date>-<time>.play.txt beside this file:
--   f <frame> <buttons> <lagged>   the pad (bit 0 A … bit 7 right), 1 if lagged
--   r <aaaavv…>                    the RAM bytes that changed (the first frame: all 2 KB)
--   a <aaaavv…>                    the sound chip's writes this frame ($4000-$4017 but $4014/$4016)
-- Play straight through: no save states, no reset. Close FCEUX when done; the take is complete.
local here = debug.getinfo(1, 'S').source:match('^@(.*/)') or './'
os.execute('mkdir -p "' .. here .. 'play"')
local path = here .. 'play/' .. os.date('%Y%m%d-%H%M%S') .. '.play.txt'
local out = assert(io.open(path, 'w'))
emu.registerexit(function() out:flush(); out:close() end)

local stage = tonumber(os.getenv('PLAY_STAGE') or '2')
local BUTTONS = { 'A', 'B', 'select', 'start', 'up', 'down', 'left', 'right' }
local sound = {}
for a = 0x4000, 0x4017 do
  if a ~= 0x4014 and a ~= 0x4016 then
    memory.registerwrite(a, 1, function(address, size, value)
      sound[#sound + 1] = string.format('%04x%02x', address, value)
    end)
  end
end

emu.poweron()
local holdStage = stage > 1
local last = nil
local frames = 0
while true do
  memory.writebyte(0x73, 0x38)
  if holdStage then
    if memory.readbyte(0xEE) == stage - 1 then holdStage = false else memory.writebyte(0xFF, stage - 1) end
  end
  emu.frameadvance()
  frames = frames + 1
  local held = joypad.get(1)
  local mask = 0
  for bit, key in ipairs(BUTTONS) do if held[key] then mask = mask + 2 ^ (bit - 1) end end
  local ram = memory.readbyterange(0x0000, 0x0800)
  local changed = {}
  for i = 1, 0x800 do
    local v = ram:byte(i)
    if last == nil or v ~= last:byte(i) then changed[#changed + 1] = string.format('%04x%02x', i - 1, v) end
  end
  last = ram
  out:write(string.format('f %d %d %d\n', frames, math.floor(mask), emu.lagged() and 1 or 0))
  if #changed > 0 then out:write('r ', table.concat(changed), '\n') end
  if #sound > 0 then out:write('a ', table.concat(sound), '\n') end
  sound = {}
  if frames % 60 == 0 then out:flush() end
  gui.text(8, 8, holdStage and ('to stage ' .. stage .. ': press Start') or ('rec ' .. frames))
end
