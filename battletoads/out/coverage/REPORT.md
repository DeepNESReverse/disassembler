# Battletoads: the code the warpless TAS runs, against the listing

84031 frames (the movie and 6 000 after it, the ending). The listing's instructions: 24820; ran: 21024 (84.71 %). Functions: 624, 566 ran, 58 never. Run from RAM: 107 instructions. See STATUS §5.

| Bank | instructions | ran | % |
| --- | --- | --- | --- |
| 0 | 13465 | 11206 | 83.2 |
| 1 | 508 | 471 | 92.7 |
| 2 | 1973 | 1808 | 91.6 |
| 3 | 1821 | 1715 | 94.2 |
| 4 | 137 | 99 | 72.3 |
| 5 | 1957 | 1793 | 91.6 |
| 6 | 4191 | 3314 | 79.1 |
| 7 | 768 | 618 | 80.5 |

## Ran where the listing has data

- BANK7:8781-8783: 1 instructions, data (byte_7000_8781+0) — zero-page instructions with absolute addressing kept as `.BYTE`, spelled out in the listing's comments
- BANK7:878B-8795: 4 instructions, data (byte_7000_8781+10) — zero-page instructions with absolute addressing kept as `.BYTE`, spelled out in the listing's comments
- BANK7:8798-879A: 1 instructions, data (byte_7000_8793+5) — zero-page instructions with absolute addressing kept as `.BYTE`, spelled out in the listing's comments
- BANK7:87C4-87CB: 3 instructions, data (loc_7000_87BD+7) — zero-page instructions with absolute addressing kept as `.BYTE`, spelled out in the listing's comments

## The 198 functions named from the run

| at | was | now | confidence | comment (ru) | evidence |
| --- | --- | --- | --- | --- | --- |
| BANK0:8000 | `sub_0_8000` | `bank0_call_jump_table` | high | Вход трамплина банков: JMP (JumpTable_ptr_main) в таблицу JMP банка 0; 8962 вызова | 3 bytes JMP (JumpTable_ptr_main); only caller BANK0:FFDC inside jump_from_bank0 (JSR after bank switch); reads $0013/$0014 x8962 |
| BANK0:8033 | `sub_0_8033` | `level_draw_start_screen` | high | Рисует первый экран уровня: камера -256, 32 столбца по 8 px; на старте и рестарте, 22 раза | DEC Camera_X_pos_H then 32x (Camera_X+=8, level_backg_scroll, tilemaps_write); Ragnarok without boss blanks columns with tile $61/attr $FF; callers level init BANK0:835B and restart BANK0:8574; 22 calls, every level |
| BANK0:875E | `sub_0_875E` | `write_tiles_of_block_bank5` | high | Обёртка: X,A в tmp_var_15/16 и вызов write_tiles_of_block в банке 5 | STX tmp_var_15 / STA tmp_var_16 / LDX #9 / LDY #5 / JMP jump_from_bank0 -> BANK5:$800C JMP write_tiles_of_block; caller BANK0:B58F (bkg block update) |
| BANK0:88EF | `sub_0_88EF` | `vehicle_follow_rider` | medium | Транспорт следует за наездником: координаты, флаги и кадр байка/самолёта; сброс седока | Y=Linker_ID&$1F-1; copy_objects_XYZ, ORs rider Flags, gfx_frame from bike_frames_ids or samolet_frames (Level_ID>=4) by player1_obj_wanted_frame; rider thrown: X_speed $80, unlink; ran on Ragnarok (dragon), Turbo, Volkmire, Clinger, Terra, Surf; 19882 calls |
| BANK0:8DBA | `sub_0_8DBA` | `ragnarok_intro_obj2_fall` | low | Z-физика объекта в слоте 2 с ускорением из $0039; дальний вызов из банка 6, только Ragnarok | LDA snd_tmp_var_39 / LDX #2 / JMP objects_Z_phys?; reached only via BANK0 table $800C from BANK6:A6B4 (sub_6000_A600: fade-in + raster screen); 481 calls, Ragnarok only, from frame 1209 |
| BANK0:95BA | `sub_0_95BA` | `obj_x_ahead_by_facing` | medium | Точка X на A пикселей впереди объекта по направлению → objects_some_anim | Y=A, negated if Objects_dir bit7; A=Xpos_L+offset stored in objects_some_anim and returned; caller BANK0:94AA in object_tall_walker (Ragnarok, Surf City) |
| BANK0:96BE | `sub_0_96BE` | `flyer_wait_or_fly` | medium | Летун ждёт: смотрит на жабу, отсчёт до взлёта, кадр $20/$21 ($29 у ворона); иначе полёт | X_speed!=0 -> jumps to loc_0_96F7 flight; else obj_set_dir_by_Xlow, DEC some_anim then INC X_speed; frame by Y_shad, type $16 -> $29; callers object_last_lvl_flying BANK0:D0C5 and object_raven_large; Wookie Hole, Revolution |
| BANK0:96F4 | `sub_0_96F4` | `flyer_swoop_grab_carry` | medium | Полёт дракона/ворона/летуна: пикирует, хватает жабу, несёт и бросает | shared by types $17 dragon, $16 raven_large, $5D/$5E flyers: obj_moving_by_speed, objects_Z_phys?, set_target_random, check_hitting_ -> anim $30/$32, carries linked obj then sets its state $40 and unlink_objects; Ragnarok, Wookie Hole, Revolution |
| BANK0:9B68 | `sub_0_9B68` | `invader_flash_palette` | medium | Мигание захватчика: палитра в Objects_Flags = FrameCounter & 3 | LDA FrameCounter / AND #3 / STA Objects_Flags,X (low bits = sprite palette); only caller BANK0:9A40 in object_invader (life stealers); Turbo, Volkmire, Surf City |
| BANK0:9B72 | `sub_0_9B72` | `invader_target_life_cell` | medium | Цель захватчика: клетка шкалы жизни игрока Y → Objects_TargetID | Objects_Life,Y & $38 + byte_0_9B70,Y (+8 unless type $15) -> Objects_TargetID; callers object_invader BANK0:9A99, BANK0:9A3A and flying_life_bar BANK0:9AD8 |
| BANK0:9E59 | `sub_0_9E59` | `obj_stun_timer_tick` | medium | Таймер оглушения: роняет схваченного, по нулю новая цель, сброс бита $40 состояния | if Obj_anims_timer>$30 and linked bit7: damage_linked_object, Z_speed 4, X_speed $A0; DEC timer; on 0 set_target_random (enemies) or clear player flags, Life\|=7, state&=$BF; 7 callers (rat, retro_blaster, hordhead, watermine...), 11 levels, 5982 calls |
| BANK0:9F8E | `sub_0_9F8E` | `player_taken_physics` | medium | Схваченный игрок: торможение по X, движение, гравитация $B0, следует за схватившим | object_inc_to_Xspeed #$FE, obj_moving_by_speed, JMP loc_0_B06B (objects_Z_phys? #$B0, follow Linker_ID); only caller player_taken_by_enemy BANK0:9F7B; Turbo Tunnel, Revolution |
| BANK0:B802 | `sub_0_B802` | `bike_crash_and_ramp_jump` | medium | Байк об препятствие: разбиться (вход не исполнялся) или трамплин — подброс по Z | entry (crash: X=obstacle+$13, sub_0_B8D9, bikes_speed=0) never ran; loc_0_B829 ran: hit box vs ramp, Z_speed from Z_speed_table by Life, players_obj_un2/un3, snd $5A tramplin; from bikes_check_point_sub (type $24); Turbo, Volkmire, Surf |
| BANK0:B976 | `sub_0_B976` | `obj_hover_bob_z` | medium | Покачивание в воздухе/на воде: ускорение Z меняет знак каждые 16 кадров | INC Objects_various_flags, (cnt+8)&$10 picks accel $E3 or inverted, JMP loc_0_AAF8 -> objects_Z_phys? with max 1; callers raven_large, retro_blaster, watermine, BANK0:C894; 6 levels, 6434 calls |
| BANK0:BC85 | `sub_0_BC85` | `powerup_float_up` | medium | Подобранный бонус/очки всплывают вверх $50 кадров и исчезают | INC Zpos, DEC Objects_cnt2, at 0 -> clear_object_vars; entered from objects_power_ups (type $30) when some_anim=0 after pickup (cnt2=$50); every level, 16093 calls |
| BANK0:BD70 | `sub_0_BD70` | `enemy_knockback_recover` | medium | Отброшенный враг: торможение, гравитация, удаление при флаге, выход из оглушения | object_inc_to_Xspeed #$FE, obj_moving_by_speed, objects_Z_phys? #$E8, levels_physics_bank5, clear_object_vars if hurt+delete, else sub_0_9E59 then reset fields (not for snowman $33); retro_blaster BANK0:BDB7, snowman via BD78; Wookie, Arctic |
| BANK0:BE62 | `sub_0_BE62` | `revolution_hordhead_face_target` | medium | Бык поворачивается к своей цели (знак расстояния по X → Objects_dir) | obj_cmp_and_get_X_dist to Objects_TargetID, tmp_var_8F sign -> Objects_dir; callers in object_hordhead (BANK0:BF43, BF89); Revolution only, 25 calls |
| BANK0:BE74 | `sub_0_BE74` | `revolution_hordhead_hit` | medium | Бык Revolution: движение после удара, оглушение, отскок, кадры $B7/$B8/$BB | obj_moving_by_speed, sub_0_E1A7, remove if dead+delete, timer & state $40 -> Z_speed $FE, sub_0_9E59; IDA span also holds object_hordhead ($5C) AI; Revolution only, 834 calls |
| BANK0:C009 | `sub_0_C009` | `volkmire_electricity_warning` | medium | Электробарьер Volkmire: звук, мигает у края камеры, затем включается (Y=$CC) | in object_inferno_race_electricity at Ypos $CA: snd $6A, object_X_by_camera $EC, count various_flags to $40 ($30 if Camera_X_H>=$DA) blinking by bit 3, then X=cam+$FF, Ypos $CC; Volkmire only, 979 calls |
| BANK0:C2E4 | `sub_0_C2E4` | `terra_gear_mirror_half` | medium | Вторая половина шестерёнки: копирует XYZ и кадр родителя, зеркально | copy_objects_XYZ, gfx_frame from TargetID object, Flags=$40, JMP shesterenka_movement; entered from object_shesterenka ($6B) when TargetID!=0; Terra Tubes only, 4334 calls |
| BANK0:C464 | `sub_0_C464` | `robot_hit_react` | low | Робот после удара: отсчёт, кадр $D8, минус жизнь, подскок; при флаге отлёт | entered from object_robot ($6D) when anims_timer\|death_timer; DEC Obj_various_cnt, frame $D8, Life-=4, Z hop, sub_0_9E59; hurt branch knockback; ran once (11/40) on Turbo Tunnel |
| BANK0:C6AC | `sub_0_C6AC` | `terra_electrofish_zap` | high | Электрорыба: рядом жаба — разряд (кадры $E4/$E5, звук $98, damage_shock) | from object_electrofish: load_PL_1_or_2, X/Z within $40 -> frames $E4\|$E5, snd $98, close hit -> damage_shock; else swim frames byte_0_C716 $E2/$E3; hurt: Z phys, remove; Terra Tubes only, 2720 calls |
| BANK0:C78B | `sub_0_C78B` | `terra_fish_attack_if_near` | medium | Рыба выбирает цель; если жаба близко по X и Z — анимация атаки $7C | set_target_random, object_compare_Z $20, obj_cmp_and_get_X_dist $50, Z diff window $34 -> write_obj_Anim_ID #$7C; callers object_hammerfish BANK0:C71F and sub_0_C7B6; Terra Tubes only |
| BANK0:C7B6 | `sub_0_C7B6` | `terra_fish_aim_at_target` | medium | Рыба целится: направление на жабу ($18/$98, по диагонали −$30) | JSR sub_0_C78B, Objects_dir = (tmp_var_8F&$80)^$98, minus $30 if tmp_var_8d sign differs; callers object_electrofish BANK0:C66C, object_shark BANK0:C7DE; Terra Tubes only |
| BANK0:C9D5 | `sub_0_C9D5` | `surf_whirlpool_spin_move` | medium | Водоворот: поворот dir на some_anim, скорость = Life, движение, кадр $ED | Objects_dir += objects_some_anim, X_speed = Objects_Life, obj_moving_by_speed, gfx_frame $ED; only caller object_vodovorot BANK0:C992; Surf City only, 1141 calls |
| BANK0:CADC | `sub_0_CADC` | `big_blag_face_target` | medium | Big Blag поворачивается к цели; если по Y далеко — диагональ через C7B9 | Y diff -> tmp_var_8d, obj_cmp_and_get_X_dist $50, dir from tmp_var_8F (Clinger skips Y check), else JMP loc_0_C7B9; caller big_blag_and_electroball_sub BANK0:CC60; ran once, Surf City |
| BANK0:CB5E | `sub_0_CB5E` | `obj_move_fall_physics` | medium | Движение с гравитацией $C0 и физикой уровня; при ударе Z_floor=0 | objects_Z_phys? #$C0, obj_moving_by_speed, levels_physics_bank5 unless death_timer; callers Big Blag, Robo-Manus, Dark Queen, D348; Intruder, Clinger, Surf, Dark Queen |
| BANK0:CCE7 | `sub_0_CCE7` | `boss_landing_crush_player` | medium | Босс падает на жабу: раздавить, в Clinger током, иначе анимация $84/$86 | check_collision_Z_index_2; falling onto player within X $10 -> player_razdavlen; Clinger: electro_damage; Surf: anim $84, else $86; callers Big Blag, electroball, Robo-Manus, General Slaughter; 1508 calls |
| BANK0:CD70 | `sub_0_CD70` | `boss_play_queued_sound` | medium | Отложенный звук босса: various_flags → some_sound_flag и обнуление | if Objects_various_flags: STA some_sound_flag, clear; callers object_general_slaughter BANK0:CDCB, object_robu_manus BANK0:CED5; Intruder Excluder |
| BANK0:CD7D | `sub_0_CD7D` | `boss_take_hit_or_die` | high | Удар по боссу: урон +$C; от $F0 — смерть (тип $46, очки, звук), иначе сброс | if death_timer: some_anim>=$F0 -> X_speed $80, F530, TypeID=$46, snd $46, drop caller; else death_timer=0, some_anim+=$C; then some_state_upd; callers General Slaughter, Robo-Manus, Dark Queen |
| BANK0:CE1A | `sub_0_CE1A` | `intruder_slaughter_intro` | low | General Slaughter: рёв на входе с тряской, затем прыжки, отскок от стен, стук | entry (never ran): write_dir_and_anim_fear, cnt2<$20 -> Camera_Y_pos_l_2=$C; tail loc_0_CE34 ran: Z phys $C0, levels_physics_bank5, wall turn -> hop, landing snd 62; from object_general_slaughter; Intruder only |
| BANK0:CF4A | `sub_0_CF4A` | `boss_jump_timer_by_damage` | medium | Таймер прыжка босса: порог короче с ростом урона; C=1 пока ждать | INC Obj_various_cnt; CMP with (some_anim^$F0)/2+$10; callers object_robu_manus BANK0:CF21, object_dark_queen BANK0:D3A6/D3EA; Intruder, Dark Queen |
| BANK0:CF59 | `sub_0_CF59` | `boss_brake_x_speed` | medium | Торможение босса: X_speed чётный и уменьшается на 4 до нуля | X_speed&=$FE, JMP object_inc_to_Xspeed #$FC; callers object_robu_manus BANK0:CECF, object_dark_queen BANK0:D3C1; Intruder, Dark Queen |
| BANK0:D352 | `sub_0_D352` | `dark_queen_defeated_escape` | high | Побеждённая Тёмная Королева: таймер, взлёт с вращением, кадр $81, потом запуск концовки игры | entered from object_dark_queen (BMI at BANK0:D39F when Objects_TargetID<0); counts objects_some_anim down, while various_flags<$56 adds Z and runs dark_queen_spin_attack, then counts flags to $D0 with gfx frame $81; first pass INC LevelCfgAdr + INC game_end_caller_var, JMP DA24 (story screens), second pass waits Objects_cnt3, $2001=0 and A=$18 to the between-levels card (loc_0_D515). Run: 918 calls from frame 78208, level $0D only, writes slot-3 fields $05A4/$0586/$04F0, game_end_caller_var once |
| BANK0:D406 | `sub_0_D406` | `dark_queen_tick_phase` | medium | Через кадр +1 к фазе Королевы (Objects_various_flags) | FrameCounter ROR, INC Objects_various_flags on odd frames; only caller sub_0_D40F; Dark Queen only, 44 calls |
| BANK0:D40F | `sub_0_D40F` | `dark_queen_spin_attack` | medium | Вихрь Королевы: разгон и торможение, кривой полёт, удар жабы при касании | D406 phase; X_speed +1 then -2 to <$20 end+new target; dir+=cnt2, D4DA turns; Ypos $90; frames $82/$83; collision -> damage_from_tbl_heavy $A; from object_dark_queen D3BF/D368; Dark Queen only |
| BANK0:D4DA | `sub_0_D4DA` | `dark_queen_pick_turn` | medium | Королева: случайный поворот cnt2 и длительность cnt3; в воздухе к $C0 | cnt2=(rand&7)-3, cnt3=(rand2&$3F)+$20; if airborne steer to dir $C0 (cnt2 +-2, cnt3 = diff/2); callers BANK0:D402, D45A; Dark Queen only, 9 calls |
| BANK0:D547 | `sub_0_D547` | `planA_spr_blink_bank1` | high | Обёртка: вызывает planA_spr_blink в банке 1 (мигание спрайтов экрана) | LDX #$12 / LDY #1 / JMP jump_from_bank0 -> BANK1:$8015 JMP planA_spr_blink; callers sub_0_D54E, BANK0:D8E6, D9D1, DA55; between levels |
| BANK0:D54E | `sub_0_D54E` | `between_levels_card_nmi` | medium | Кадр экрана между уровнями: мигание, скролл, ждёт таймер или кнопку | NMI set by clears_between_levels? (D540); TXS $FF, planA_spr_blink, Camera_X $F8, write_VScrlReg_ScreenON_UpdMusic; counter or InputTap of a living player -> sub_0_D5C9; else bank6 $8039; 12 calls, between levels |
| BANK0:D5C9 | `sub_0_D5C9` | `start_level_plan_screen` | high | Следующий уровень: Level_ID из Level_ID_Table, звук $58, NMI = level_plans_NMI | Level_ID=Level_ID_Table[Levels_passed_cnt], sounds_stop, snd $58, tmp_var_8d=level_planA_pic, screen_off, bank6 $803C, set_nmi_func_ptr level_plans_NMI; 12 calls, once per level |
| BANK0:D6EF | `sub_0_D6EF` | `clinger_orb_flash_then_phase2` | medium | Электрошар Clinger Winger мигает, затем фаза 2 (тип $7B, музыка босса) | INC cnt3, bit7 -> TypeID=$7B, players Ypos $EE, dir $50, set_music_by_level_id $E; else blink frame by FrameCounter&4, play_sound_16; from object_electroball; Clinger only, 128 calls |
| BANK0:D71D | `sub_0_D71D` | `clinger_orb_chase` | high | Погоня электрошара: разгон, по трассе, на поворотах музыка быстрее, касание — смерть | from object_electroball: waits for TargetID, X_speed $A4 up to $F0, levels_physics_bank5, dir change -> X_speed $D5 and INC music_speed, contact -> bike_death_effects; Clinger only, 5266 calls |
| BANK0:D859 | `sub_0_D859` | `meanwhile_screen_load_bank6` | high | Обёртка: вызывает в банке 6 загрузку экрана «MEANWHILE...» с галактикой (слот $45) | LDX #$45 / LDY #6 / JMP jump_from_bank0 -> BANK6:8045 JMP sub_6000_AC24 (zastavki.ts 'meanwhile', caller 0xd859). Callers D860 (intro) and call_game_end_2 BANK0:F5FB (ending); ran once at 81205 |
| BANK0:D860 | `sub_0_D860` | `meanwhile_screen_init` | medium | Экран с галактикой: загрузка, сброс стека, звук $18, NMI = meanwhile_screen_nmi | JSR D859 (slot $45 meanwhile screen), clears stack page, Objects_various_flags=1, play_sound_ch4 $18, set_nmi_func_ptr D87D. Head entered from sub_0_D79D (Gargantua screen NMI) in the intro; in the ending call_game_end_2 jumps into loc_0_D863 after the ending text load, hence calls 0 but 14/15 instructions ran at 81229 |
| BANK0:D87D | `sub_0_D87D` | `meanwhile_screen_nmi` | medium | NMI экрана с галактикой: кадр заставки (полёт корабля), в концовке — ждёт кнопку и сброс | each frame calls bank6 slot $0F intro_credits_frame; with game_end_caller_var=0 (intro) any held button -> press_start_screen_init, end of script -> story card (D51B); with game_end_caller_var!=0 (ending) once Objects_X_speed>=$68 turns screen on and a tap -> screen_off_and_reset. Run: 2802 calls from 81229, reads game_end_caller_var, Objects_X_speed, InputTap_P1/P2 |
| BANK0:D946 | `sub_0_D946` | `attract_tv_static_nmi` | low | NMI заставки: шум в CHR и титульная музыка; хвост DA24 — выход после уровня на экран между уровнями | Head (never entered in run): 48 random bytes to CHR $1FD0 (static), pal fade, music $10 (= title music, see E51E), set up from D911 in attract chain D8C4->D8E6. Only tail loc_0_DA24 ran (23 instr x12): screen off, reset stack, Levels_passed==armageddon -> Level_ID, else bank6 $8057 (between-level screen load) + NMI=DA55; reached from level_completed/game end/game over |
| BANK0:DA55 | `sub_0_DA55` | `between_levels_screen_nmi` | high | NMI экрана между уровнями: ждёт нажатия и переходит к следующему уровню | Set as NMI by D946 tail after bank6 $8057 screen load; flush PPU (D547), scroll $F0, bank6 $805A anim each frame, InputTap -> clears_between_levels? (next level) or final level if game_end_caller_var; 11 calls, Level_ID $FE/$FF only |
| BANK0:DDAD | `sub_0_DDAD` | `anim_pick_up_object` | high | Команда анимации $E3: поднять палку или предмет — привязать к игроку и подбросить | obj_moves_code_ptr entry e3 (DB40); used by player anim move_pick_obj; check_hitting with Z table 1; have_stick -> set state, delete stick; else link objects (LinkedObj/Linker +$81), Z speed 5; 5 calls Ragnarok/Arctic/Surf City |
| BANK0:DDFB | `sub_0_DDFB` | `anim_pick_up_enemy` | high | Команда анимации $E4: схватить врага и поднять его над собой | obj_moves_code_ptr entry e4 (DB42); used by player anims move_pick_enemy etc.; check_hitting with Z table 2, clears target AnimID, raises Z by 8 (not on Wookie Hole), then shares link code with DDAD; 2 calls in Arctic Caverns |
| BANK0:DF83 | `sub_0_DF83` | `spawn_snowball_shot` | medium | Создаёт снаряд $3A (снежок/электрозаряд) или большой снежок $3D со скоростью и целью | Called from make_weapon (anim op) and object_robot (Terra Tubes); create_weapon then TypeID $3A, Z speed by up/down hold, X speed from tmp_1B, TargetID=thrower; bit7 -> type $3D large snowball; 118 calls Arctic/Intruder/Rat Race/Terra Tubes |
| BANK0:E183 | `sub_0_E183` | `psyko_pig_held` | medium | Psyko Pig в руках игрока: тормозит, двигается за держащим, кадр 8 | object_Psyko_Pig jumps here when Objects_Linker_ID != 0 (held after anim_pick_up_enemy); 9F8E decel+move, gfx frame 8. Entry never ran in run; only shared tail loc_0_E186 (frame 8) ran via E18C, Ragnarok/Volkmire |
| BANK0:E18C | `sub_0_E18C` | `enemy_dead_lie_remove` | medium | Поверженный враг: падает, лежит (кадр 8), по таймеру смерти удаляется | Z gravity + levels_physics_bank5, X speed 0, DEC Objects_death_timer: still negative -> frame 8, else clear_object_vars; called from object_tall_walker and Psyko Pig path (sub_0_88EF) when death_timer set; 207 calls |
| BANK0:E1A7 | `sub_0_E1A7` | `enemy_knockback_update` | medium | Враг после удара: отлетает, падает, кадры 4/5/7/8 и звук приземления | X speed toward 0 (-4), Z phys $C8, physics (floor 8 on Volkmire/Revolution), landing sound B057, gfx frames by Obj_anims_timer and damaged_heavy, then 9E59; called from tall_walker, giblet, BE74, Psyko Pig when anim timer set; 3357 calls |
| BANK0:E226 | `sub_0_E226` | `psyko_pig_walk_update` | high | Psyko Pig на свободе: идёт к цели, прыгает на ступеньки, бег и кадры шага | Fallthrough target of object_Psyko_Pig (Linker_ID == 0); dispatches to E1A7 (hit) / E18C (dead), else Z phys, physics, E271 step jump, running -> X speed $A0, anim or E317 + walk frames byte_0_E46D; 2066 calls, Ragnarok only |
| BANK0:E271 | `sub_0_E271` | `obj_jump_up_step` | medium | Объект на земле упёрся в ступеньку: Z-скорость прыжка по высоте ступеньки | If some_lvl_flag_cnt bit7 (step ahead) and on floor and some_for_Z? != $F0: Z speed = byte_0_E294[(height-Z)/16], sub $C0; callers Psyko Pig walk and object_tall_walker; 617 calls Ragnarok/Turbo/Surf City |
| BANK0:E30A | `sub_0_E30A` | `enemy_pick_random_target` | medium | Цель врага недоступна: выбрать случайную цель, при беге ограничить скорость | Reached from E317 when target is dead/hurt/held: set_target_random, running flag $10 -> speed_limit; 10 calls Turbo Tunnel |
| BANK0:E317 | `sub_0_E317` | `enemy_check_target_or_aim` | medium | Проверка цели врага: если цель вне игры — новая, иначе раз в 8 кадров нацелиться | Y=TargetID; death_timer\|Lives bit7, damaged_heavy or Linker_ID -> E30A; else (X^FrameCounter)&7 == 0 falls into E33B aim; callers Psyko Pig, tall_walker, giblet; 695 calls |
| BANK0:E33B | `sub_0_E33B` | `enemy_aim_at_target` | medium | Направление к цели: dx/dy до игрока в tmp_15..18, угол для свиньи/шагохода/дракона | dX/dY between X and target Y into tmp_var_15..18, Objects_dir set for types $0B/$11/$12/$17/$47, falls into E3C0; called from sub_0_96F4 and via E317; 172 calls |
| BANK0:E3C0 | `sub_0_E3C0` | `enemy_flip_to_target_pig_chase` | medium | Поворот спрайта к цели; для Psyko Pig ещё подход, удар ($28/$2A) или разбег | Sets flag $40 (turned left) from dX sign (doubled on Revolution); TypeID $0B only: X speed table E44F, close -> write_obj_Anim_ID $28/$2A by target life, random running flag; fallthrough of E33B, 172 calls |
| BANK0:E471 | `sub_0_E471` | `physics_ragnarok_bottom_edge` | high | Физика уровня; на Ragnarok ещё не даёт объекту уйти за нижний край экрана | Wrapper of levels_physics_bank5 (71007 calls, every level); on Ragnarok w/o timer_end_music: screen Y (Y-Z+floor-Camera_Y) in $D0..$D4 -> pushes Ypos up |
| BANK0:E4C2 | `sub_0_E4C2` | `fade_out_wait_load_nmi` | medium | NMI затемнения: гасит палитру, пока основной код не задал новый NMI | bank6 $8012 (pal_reduce +$10 every 4 frames), until jump_ptr_nmi+1 set, then enables NMI; button on restart -> 8313 (title); sibling entry game_start_nmi; title, from frame 15 |
| BANK0:E4FB | `sub_0_E4FB` | `title_screen_init` | high | Подготовка титульного экрана и установка его NMI | load_flag2=$28, bank6 $8015 (sub_6000_90E8 title VRAM setup), NMI=E50D; reached via 8313 (bank0 $8009 table); 1 call at title |
| BANK0:E50D | `sub_0_E50D` | `title_screen_nmi` | high | NMI титула: анимация логотипа, на кадре $48 титульная музыка и ожидание | bank6 $8018 each frame; Levels_passed==0: at FrameCounter $48 set_music_track $10 (title music), Level_ID=$FF, NMI=E55A; else plays music and at $98 -> level_completed; 73 calls |
| BANK0:E55A | `sub_0_E55A` | `title_wait_input_nmi` | high | NMI титула: ждёт кнопку, конец музыки или таймер, потом экран PRESS START | Clear_Scrolls_ScreenON_UpdMusic, joypads; button/music_active_flag==0/FrameCounter_Even $99 -> E58F; tail E571..E58C is the common NMI end (wait, PCM, frame_end_wait_nmi) |
| BANK0:E58F | `sub_0_E58F` | `press_start_screen_init` | high | Экран PRESS START TO PLAY и копирайт Rare: жизни $FF, NMI ожидания старта | Level_ID $FE, screen off, Lives P1/P2=$FF, bank6 $802D (sub_6000_90B2 draws text_d827 PRESS START / COPYRIGHT 1991 RARE), bank3 $8042, NMI=E5C4; also target of input skips in attract |
| BANK0:E5C4 | `sub_0_E5C4` | `press_start_screen_nmi` | high | NMI экрана PRESS START: Start — начать игру, по таймеру — в демо | InputTap & button_start -> sounds_stop, set_players_lifes, set_lvl_tmp_0; FrameCounter_Even $90 -> 8316 (sub_0_E646 attract); Level_ID $FE |
| BANK0:E6C3 | `sub_0_E6C3` | `ragnarok_intro_ship_init` | medium | Перед Ragnarok: сцена с кораблём — Levels_passed+1, загрузка, NMI E6E4 | From level_plans_NMI when Level_ID 0->1 (D65C) and D5C6; INC Levels_passed_cnt, clear slot 2, bank6 $8024 (9CB9 scene load), sound $38, NMI=E6E4; frame 1200 |
| BANK0:E6E4 | `sub_0_E6E4` | `ragnarok_intro_ship_nmi` | medium | NMI сцены с кораблём перед Ragnarok: спрайты корабля, гул $38, звук $42 | bank6 $8027 (starship_sprites?) each frame, sound $42 at FrameCounter_Even $90, loops sound $38 while sound_id_D==0, music update; 481 calls on Ragnarok start |
| BANK0:E820 | `sub_0_E820` | `spring_reset_base_z` | medium | Пружина: вернуть Z в сохранённую базу и сбросить шаг прыжка | Zpos = Objects_cnt2/cnt3 (saved base), various_flags=0; callers object_prujina (end of bounce table) and E98F; 171 calls Revolution/Intruder Excluder |
| BANK0:E832 | `sub_0_E832` | `spring_bounce_step` | medium | Шаг прыжка пружины: Z-скорость из таблицы, кадр, катапульта игроков | Fallthrough of object_prujina: Z speed from prujina_Z_spd, INC step, Y<$22 -> E988 else E98F with A, frame $69 when rising, obj_add_Z_by_Zspd?; 1764 calls |
| BANK0:E860 | `sub_0_E860` | `obj_save_base_z_once` | high | Один раз запоминает Z объекта в cnt2/cnt3 как базовую высоту | If Objects_cnt2==0: cnt2/cnt3 = Zpos_L/H; callers object_prujina, object_level4_platform_mov_down; 12150 calls Arctic/Revolution/Intruder |
| BANK0:E926 | `sub_0_E926` | `platform_shake_x` | medium | Платформа с флагами 3 дрожит по X на ±1 каждый кадр | Flags&3==3: Xpos +-1 by Ypos bit0 (entry E933 reused to shake the standing player); callers object_prujina, object_platform_last_level; 15862 calls |
| BANK0:E988 | `sub_0_E988` | `platform_delete_or_carry` | high | Платформа: за экраном — удалить, иначе нести стоящих игроков | Flags bit7 -> clear_object_vars (E977), else A=0 and fall into E98F; from spring step E844 and platforms; 15437 calls |
| BANK0:E98F | `sub_0_E98F` | `platform_carry_players` | high | Игроки на платформе: прилипают по Z, скорость платформы, пружина подбрасывает | For both players: alive, Z within 6, X dist $0E/$16 (Arctic) -> Zpos=plat+5, copy Z speed, state \|=$10; spring $36 launch Z 5/7, $3E carries X, shake; 49304 calls |
| BANK0:EE61 | `sub_0_EE61` | `elevator_touch_shock` | medium | Лифт: игрок рядом — флаг, при кадре $AC током; крысе даёт цель 2 | Called from object_elevator_platform; Z/X box vs player Y; non-player -> TargetID 2; player -> players_obj_unk16>=3, frame $AC and not invulnerable falls into damage_shock; 921 calls Intruder/Rat Race |
| BANK0:EEB7 | `sub_0_EEB7` | `karnath_snake_end_free_head` | medium | Karnath: удалить отработавшую змею и обнулить Zpos_H головы $4E | Bank0 $8024 trampoline target, called from bank2 snake code (type $4D life table end); clear_object_vars, get_obj_slot_type_by_ID $4E, Zpos_H=0; 17 calls Karnath only |
| BANK0:F025 | `sub_0_F025` | `gas_cloud_animate` | medium | Облако газа: кадры $A3/$A4, счётчик, сторона по Z, флаги по направлению | Called from object_gas (F0E9); gfx frame $A3+FrameCounter_Even&1, INC objects_some_anim, dir from Zpos bit1, obj_set_flags_by_dir; 467 calls Revolution/Intruder/Rat Race |
| BANK0:F10E | `sub_0_F10E` | `wind_blow_push_players` | high | Ветер: порождает частицы $56/$61 со звуком $A3 и сдувает игроков | Callers object_last_lvl_flying, object_last_lvl_head; spawn wind obj $56/$61 with random Y; per player: moved_by_wind frame $13, push X by distance, strong -> F5CA; 1350 calls Revolution/Intruder |
| BANK0:F4AB | `sub_0_F4AB` | `obj_spin_and_move_fixed_y` | medium | Поворот угла на cnt2, затем движение с высотой вместо Y | dir += Objects_cnt2, falls into F4B5; caller object_hammerfish; 1758 calls Clinger Winger/Terra Tubes |
| BANK0:F4B5 | `sub_0_F4B5` | `obj_move_y_into_height` | medium | Движение по скорости; сдвиг Y переводит в Z, Y держит на $D8 | obj_moving_by_speed, Z speed=$D8-Ypos, objects_add_Z?, Ypos=$D8; callers object_electrofish, object_shark, object_electroball_phase2; 6416 calls |
| BANK0:F5CA | `sub_0_F5CA` | `obj_kill_and_toss_up` | medium | Убить объект и подбросить: таймер смерти, Z-скорость 3 | loc_0_8F1B (death_timer $D0, Life 0), Obj_anims_timer $D4, unk16 $FF, Z speed 3; from wind push F23F and F559/F55D; body never ran, only shared RTS F5DC (Ragnarok) |
| BANK0:F639 | `sub_0_F639` | `arctic_snowman_clamp_z_speed` | high | Снеговик: ограничивает Z-скорость от -4 до +2 | Clamps Objects_Z_speed to [$FC..2]; only caller object_snowman (F663); 101 calls Arctic Caverns only |
| BANK0:F79F | `sub_0_F79F` | `arctic_ice_slide_update` | medium | Ледяной куб и большой снежок: скольжение, край, падение, затем урон касанием | Callers object_ice_cube, object_large_snowball; X>=$18 clamp, fall when Zpos_H>=$20, Y $D7 countdown, damaged_heavy, Z phys $B0 + physics, falls into obj_hitting_index_A; 2404 calls Arctic only |
| BANK0:FB0F | `sub_0_FB0F` | `projectile_hit_objects` | high | Снаряд против всех объектов: попал — урон и превращение в эффект удара | Loop X=$E..0 (labels check_collision_snowbal/next_collision_for_snowballs): X/Y/Z hit vs players/pig/dragon/snowman/wall, damage_from_tbl_heavy, TypeID $C (dmg_hit), frame $76/$F; 999 calls |
| BANK0:FC6C | `sub_0_FC6C` | `stone_block_push_players` | medium | Каменный блок: упирает и отталкивает игрока, давит сверху, дрожит от удара | Caller object_level4_sosulka_kamennaya; X dist hit -> stop player, player_razdavlen if falling, push 2px; death -> spawn $41 + create_obj_4; hit shake; frame $7E/$E6; 1891 calls |
| BANK1:8000 | `sub_1000_8000` | `bank1_call_jump_table` | high | Банк 1: прыжок по JumpTable_ptr_main в таблицу JMP с $8003; вход для jump_from_bankN | 3 bytes JMP (JumpTable_ptr_main); only caller BANK1:FFDC in the bank's trampoline; 9324 runs |
| BANK2:8000 | `sub_2000_8000` | `bank2_call_jump_table` | high | Вход в банк 2: JMP (JumpTable_ptr_main) на строку таблицы JMP с $8003; 216385 вызовов | 3 bytes JMP (JumpTable_ptr_main); only caller jump_from_bank2 at BANK2:FFDC; table at $8003 (gfx_animations_prepare, unpack_tiles_bank2, sub_EE65, level_moving...) |
| BANK2:ECBE | `sub_2000_ECBE` | `karnath_snake_head_hide` | medium | Голова змеи, уходящая в нору ($4E): флаги кроме $80 сбросить, кадр $98+ с покачиванием, шипение | bank2 table entry $800F, reached from object_snake_hide_head (BANK0:EED7 LDX #$F) for type $4E; Objects_Flags&=$80, JMP EF0D: gfx_frame=$98..$9A by Xpos&$1F, Ypos_L=$D8\|(FrameCounter&4), sound $21; Karnath only |
| BANK2:EE65 | `sub_2000_EE65` | `karnath_snake_update` | medium | Змея Karnath за кадр: сдвиг тайлов тела, вспышка палитры, путь по таблице, конец пути → $4E | bank2 entry $800C from object_snake_animation (type $4D); karnath_gfx_base += karnath_gfx_base_add/2; loc EE78 (entry $8009, object_snake $4C) does palette_ram flashes; path pointer via set_some_ptr_by_life (Life = path index), at path end TypeID=$4E / next cfg; 9935 calls, Karnath only |
| BANK2:EF9F | `sub_2000_EF9F` | `obj_moving_by_speed_bank2` | high | Из банка 2 вызвать obj_moving_by_speed_ банка 0 (X=$21, Y=0) | LDX #$21 / LDY #0 / JMP jump_from_bank2_; BANK0:8021 is JMP obj_moving_by_speed_; called by the snake's horizontal step at F041; 7930 calls |
| BANK2:EFA6 | `sub_2000_EFA6` | `karnath_snake_next_path_step` | medium | Змея: взять следующий шаг пути (длина, цель, направление) и выровнять X в клетке | entered with A = path byte (BNE at EF5F): Objects_cnt3 = length, TargetID and Objects_dir from (tmp_var_19),Y+2/+1; dir&$40 (vertical) -> EFE1; else Xpos = (Xpos&$E0)\|$1C/4/2; 162 calls, Karnath only |
| BANK2:EFE1 | `sub_2000_EFE1` | `karnath_snake_move` | medium | Змея: вертикальный шаг, затем движение, рисование тела в фон и запись клеток в карту блоков | aligns Zpos to $14/$1E in a cell for vertical steps; F01A per-frame part (entered from EF46 while cnt3>0): Z +-1 or obj_moving_by_speed_bank2, on-screen test, obj_scrl_cam_X/Y + obj_slotID_for_scroll to draw tiles, STA (tmp_var_19),Y into the $06xx block map, karnath_block_to_restore (bank7) for $4D |
| BANK2:F1CE | `sub_2000_F1CE` | `karnath_snake_face_dir` | medium | Змея: запомнить текущую клетку и выбрать кадр головы и флаги по направлению | Objects_cnt2 = Xpos, Objects_AnimID = $D8-Zpos (cell marks compared at F04B/F158); index = Objects_dir>>6 (+4 unless type $4C) into byte_F22F -> gfx_frame, byte_F237 -> Objects_Flags; 12605 calls, Karnath only |
| BANK2:F1FD | `sub_2000_F1FD` | `karnath_snake_body_block_id` | medium | Змея: код блока тела под головой — 1..4 по направлению (ленты), иначе TargetID или старый | if map cell (tmp_var_19),Y is 5..$C returns it; if cnt3<$10 returns TargetID; else dir 0->1, $80->2, $40->3, $C0->4; result is stored into the block map at F1CC; blocks 1/2/5/$A move a player in block_shapes_collide (B97A); 904 calls, Karnath only |
| BANK2:F5FF | `sub_2000_F5FF` | `camera_y_follow_players` | high | Камера по Y на вертикальных уровнях: по тени живых игроков (среднее в Arctic/Karnath/Clinger) | uses Objects_Y_shad - Z_floor of P1/P2, skips dead (Lives, death_timer, Flags), averages on arctic/karnath/clinger, Clinger takes pl1_or_pl2_xz, steps via Camera_Y_update by distance; camera_lock_cnt=5 near the bottom; called from level_moving paths F3D1/F4A6/F4ED; 39747 calls on 7 vertical levels |
| BANK2:F76F | `sub_2000_F76F` | `camera_y_target_by_x` | medium | Цель камеры по Y из таблицы: камера по X прошла точку — новая Camera_Y_pos_l_2 | 3-byte records byte_F793/F794/F795 indexed by camera_pos_inf?; when Camera_X >= record, Camera_Y_pos_l_2 = record[2], index += 3; only Level_ID < wookie_hole and Surf City (F767); called at F5F5; writes seen only 5 times |
| BANK2:F7A6 | `sub_2000_F7A6` | `camera_y_ease_to_target` | medium | Камера по Y: пока таймер tmp_var_c8 ≥ $28 — вниз на 2, иначе на 1 к Camera_Y_pos_l_2 | DEC tmp_var_c8 and Camera_Y_update X=2 while >= $28; else sign of Camera_Y_pos_l - Camera_Y_pos_l_2 gives step -1/+1 via Camera_Y_update; called at F5F8 and from camera_y_follow_players (Intruder, Rat Race); 32698 calls |
| BANK2:F7F1 | `sub_2000_F7F1` | `clinger_track_leading_player` | medium | Clinger Winger: считает пройденные клетки 32px каждого игрока и выбирает лидера для камеры | for X=1..0: if Xpos/Ypos changed 32-px cell vs players_obj_unk5/6, 16-bit counter players_obj_unk7/8 += 1; pl1_or_pl2_xz = player with the larger counter (kept on near tie); called at F4AA after camera_y_follow_players; 5418 calls, Clinger Winger only |
| BANK2:FAEE | `sub_2000_FAEE` | `electro_shafts_copy_tiles` | high | Электро-шахты: скопировать 8+8 байт плоскостей тайла из FA6E/FA7E в tmp_buffer, 2 или 4 тайла | loop of 8: byte_FA6E,Y -> tmp_buffer+$30,X, byte_FA7E,Y -> tmp_buffer+$38,X; X+=8, Y+=$18 until X=$20 or $50; called only from electro_shafts_anims (FB85, FC07) commented 'intruder and rat race'; writes $06B0-$06C7; ran on Intruder Excluder and Rat Race |
| BANK3:8000 | `sub_3000_8000` | `bank3_call_jump_table` | high | Банк 3: прыжок по JumpTable_ptr_main в таблицу JMP с $8003; вход для jump_from_bankN | 3 bytes JMP (JumpTable_ptr_main); only caller is the trampoline JSR at BANK3:FFDC; 235280 runs, every level |
| BANK3:856D | `sub_3000_856D` | `pcm_write_dac_sample` | high | PCM: отсчёт в $4011, пауза wait_after_pcm_cnt, шаг RandomValue_4; вход через jump_ptr_pcm | LSR x3, STA $4011, DEX delay loop on wait_after_pcm_cnt, INC RandomValue_4; address set by set_pcm_ptr (A=3 skips the LSRs), reached via JMP (jump_ptr_pcm) so calls=0; 382722 $4011 writes |
| BANK3:8A55 | `sub_3000_8A55` | `music_note_to_chip` | high | Новая нота голоса в чип: $4001, $4000\|громкость, $4002 и всегда $4003 (рестарт) | sets snd_tmp_var_3A=$FF so $4003 is always written, writes $4001 then falls into music_to_chip ($4000/$4002/$4003); JSR from note start BANK3:8928 when no SFX on the channel, JMP from 8B14 when an SFX ends over active music; io $4000-$400F |
| BANK3:8BD1 | `sub_3000_8BD1` | `order_sfx_release` | high | Команда $02 SFX_RELEASE: гасит бит 0 sounds_ids и читает следующий байт эффекта | order_routines[$02] (8B7F); AND #$FE on sounds_ids,X, INY, JMP loc_3000_8B02 (SFX byte loop); opcodes.js name SFX_RELEASE |
| BANK3:8BDD | `sub_3000_8BDD` | `order_length_per_note` | high | Команда $07 LENGTH_PER_NOTE: music_note_length=0, у каждой ноты свой байт длины | order_routines[$07]; STA #0 music_note_length,X, JMP read_track_loop2; opcodes.js LENGTH_PER_NOTE |
| BANK3:8BE5 | `sub_3000_8BE5` | `order_note_length` | high | Команда $06 NOTE_LENGTH: длительность по умолчанию из байта трека | order_routines[$06]; reads 1 arg into music_note_length,X; opcodes.js NOTE_LENGTH |
| BANK3:8C08 | `sub_3000_8C08` | `music_set_volume` | high | Ставит music_volume голоса; если включён FADE_EACH_NOTE, обновляет и его громкость | STA music_volume,X; if music_fade_restart_vol,X has bit 7, rewrites it as volume\|$80; called from order_instrument 8BF6, VOLUME 8D50, echo step 88A8, per-note volume 891B; 19645 runs |
| BANK3:8C19 | `sub_3000_8C19` | `order_goto` | high | Команда $01 GOTO: переход трека по абсолютному адресу из двух байт | order_routines[$01]; loads 2-byte pointer into snd_data_ptr_tmp, JMP read_track_loop1; opcodes.js GOTO |
| BANK3:8C2A | `sub_3000_8C2A` | `order_call_a` | high | Команда $23 CALL_A; в теле также CALL_B, RETURN_A/B и REPEAT ($24-$26, $1E) | order_routines[$23]; saves return in music_call_a_ret_l/h then jumps to 2-byte target; loc 8C3B/8C4C/8C5B/8C6A are CALL_B/RETURN_A/RETURN_B/REPEAT (music_repeat_passes, repeat_back) |
| BANK3:8C8F | `sub_3000_8C8F` | `order_repeat_end` | high | Команда $05 REPEAT_END: пока счётчик не 0, назад к началу блока REPEAT | order_routines[$05]; DEC music_repeat_passes,X, reload music_repeat_back_l/h, else skip; opcodes.js REPEAT_END; 2037 runs |
| BANK3:8CB2 | `sub_3000_8CB2` | `order_vibrato_from` | high | Команда $17 VIBRATO_FROM: вибрато как $08 плюс начальный счётчик кадров | order_routines[$17]; JSR order_vibrato_read_args then 4th arg into music_vib_frames_left,X; opcodes.js VIBRATO_FROM |
| BANK3:8CBE | `sub_3000_8CBE` | `order_vibrato` | high | Команда $08 VIBRATO: модуляция высоты, три аргумента | order_routines[$08]; JSR order_vibrato_read_args, JMP read_track_loop2; opcodes.js VIBRATO |
| BANK3:8CC4 | `sub_3000_8CC4` | `order_vibrato_read_args` | high | Читает 3 байта вибрато: шаги до разворота, кадров на шаг, размер шага | shared by $08 (8CBE) and $17 (8CB2); writes music_vib_steps, _steps_left (=steps/2), music_vib_frames(+1), _frames_left, music_vib_step (negated) |
| BANK3:8CE6 | `sub_3000_8CE6` | `order_vibrato_off` | high | Команда $09 VIBRATO_OFF: обнуляет music_vib_steps голоса | order_routines[$09]; STA #0 music_vib_steps,X; ran only in Terra Tubes and Surf City tracks (50 runs) |
| BANK3:8CEE | `sub_3000_8CEE` | `order_slide_down` | high | Команда $0B SLIDE_DOWN (период растёт); в теле и $0A SLIDE_UP с 8CF4 | order_routines[$0B]=8CEE, [$0A]=loc 8CF4 (negates step); JSR order_slide_read_args, stores music_slide_step and music_slide_back_steps |
| BANK3:8D08 | `sub_3000_8D08` | `order_slide_read_args` | high | Читает первые 4 аргумента слайда: ожидание, кадров на шаг, шагов, шаг | called from 8CEE and 8CF4; writes music_slide_wait, music_slide_frames(+1), _frames_left, music_slide_steps_left, returns step in A |
| BANK3:8D24 | `sub_3000_8D24` | `order_length_reset` | high | Команда $21 LENGTH_RESET; в теле $20 ECHO_OFF и $22 VOLUME_PER_NOTE | order_routines[$21]; music_note_length,X=0 and music_echo_pattern,X=0; loc 8D2B sets echo_pattern=$80 ($22), 8D2F clears it ($20) |
| BANK3:8D37 | `sub_3000_8D37` | `order_echo` | high | Команда $1F ECHO: чередование громкости; в теле и $0C VOLUME с 8D46 | order_routines[$1F]; writes music_echo_pattern, music_echo_level (\|$10), music_fade_on=0, then volume via music_set_volume; loc 8D46 is $0C VOLUME |
| BANK3:8D5E | `sub_3000_8D5E` | `order_fade_each_note` | high | Команда $16 FADE_EACH_NOTE: огибающая с перезапуском на каждой ноте; в теле $0D FADE | order_routines[$16]; music_fade_restart_vol=volume\|$80, then falls into $0D FADE (8D66): music_fade_on/wait/frames/level; 1624 runs |
| BANK3:8DBD | `sub_3000_8DBD` | `order_tempo` | high | Команда $10 TEMPO: music_speed = байт трека | order_routines[$10]; A=0 + arg -> music_speed; entry never ran (calls 0), only the shared tail from TEMPO_BY, 2 writes in Volkmire |
| BANK3:8DC8 | `sub_3000_8DC8` | `order_tempo_by` | high | Команда $11 TEMPO_BY: music_speed += байт трека | order_routines[$11]; LDA music_speed, JMP into order_tempo tail; ran twice, Volkmire only |
| BANK3:8DCD | `sub_3000_8DCD` | `order_transpose` | high | Команда $12 TRANSPOSE: транспонирование голоса = байт трека | order_routines[$12]; arg -> music_transpose,X (all 4 voices seen); opcodes.js TRANSPOSE |
| BANK3:8DD9 | `sub_3000_8DD9` | `order_transpose_by` | high | Команда $13 TRANSPOSE_BY: транспонирование голоса += байт трека | order_routines[$13]; LDA music_transpose,X, JMP into order_transpose tail; opcodes.js TRANSPOSE_BY |
| BANK3:8DF1 | `sub_3000_8DF1` | `order_pcm_81` | high | Команда $18 PCM_81: nmi_pcm_flags=$81, пауза после сэмпла из байта трека | order_routines[$18]; LDA #$81 -> nmi_pcm_flags, arg -> wait_after_pcm_cnt; shared tail 8DF3 for $19-$1B/$1D |
| BANK3:8DFD | `sub_3000_8DFD` | `order_pcm_82` | high | Команда $19 PCM_82; в теле PCM_83/84/85 и $1C PCM_PARAMS | order_routines[$19]; entry LDA #$82 never ran (calls 0), but 8E0D PCM_PARAMS ran: pcm_info1, pcm_info2, set_pcm_ptr |
| BANK3:CD8F | `sub_3000_CD8F` | `play_sound_ch2_keep_x` | high | Эффект id A на канал 2, X снова = Object_RamSlotID_tmp | STA snd_tmp_var_39, JSR set_play_sound_ch2, LDX Object_RamSlotID_tmp; callers CD99 (gear, sound $9B) and CE65 (elevator, $98); Intruder Excluder and Terra Tubes |
| BANK3:CD97 | `sub_3000_CD97` | `terra_shesterenka_next_step` | medium | Terra Tubes, шестерёнка: следующий шаг пути из таблицы CCE5 (направление, длительность) | bank3 table $2D, called from object_shesterenka BANK0:C377; sound $9B, Objects_dir from byte_3000_CCE5[objects_some_anim], $FF = path end (noise sound $B), Objects_cnt2=next<<4, index+=2; Terra Tubes only, 88 runs |
| BANK3:CDC4 | `sub_3000_CDC4` | `level_init_finish` | medium | Конец старта уровня: фон/спрайты, доп. init 4 уровней, панель счёта, $4015=$0F | bank3 table $30, called from level init BANK0:835E before set_level_music; background_vs_sprites_pos, bank2 $1B for armageddon/clinger/terra/arctic, update_info_scores_lifes, Ragnarok camera Y; 13 runs = once per level |
| BANK3:CE45 | `sub_3000_CE45` | `elevator_platform_move_x` | medium | Платформа-лифт: ход по X между $3A и $CC, разворот со звуком, перерисовка тайлов | bank3 table $33, called from object_elevator_platform BANK0:EE3D; Xpos += objects_some_anim, reverse at $CC/$3A with sound $79, flashing frame + sound $98, every 8 px fills bkg_update_buff; Intruder Excluder and Rat Race |
| BANK3:CF17 | `sub_3000_CF17` | `remove_objects_except_type_b6` | low | Удаляет объекты (кроме типа tmp_var_15) и возвращает в банк 6, а не 0 | bank3 table $36; JSR remove_objects_except_type, then previous_bankID=6 via CF60 (the shared tail stores 0); 2 runs, Ragnarok only, caller not found by grep |
| BANK3:CF1E | `sub_3000_CF1E` | `remove_objects_except_type` | medium | Удаляет объекты со слота 0 (tmp_var_15<0) или 2, кроме типа tmp_var_15 и $19/$1A | bank3 table $42; loops slots to $F calling clear_object_vars (bank0 $0F), skips TypeID == tmp_var_15, $19, $1A; caller BANK0:E5B4 sets tmp_var_15=$C0 before Level_ID++ ; 3 runs |
| BANK3:D08A | `sub_3000_D08A` | `remove_object_by_type` | medium | Ищет объект типа A (слоты 2-14) и удаляет его через clear_object_vars | JSR get_slot_with_obj_42 (CMP Objects_TypeID,Y), if found Object_RamSlotID_tmp=Y and bank0 $0F clear_object_vars; called from D09B with A=$42; Karnath only |
| BANK3:D099 | `sub_3000_D099` | `karnath_restart_on_checkpoint` | medium | Karnath: рестарт с чекпойнта — убрать змею $42, конфиг точки, затем restart_on_checkpoint | bank3 table $3F, from restart_for_karnath BANK0:8584; removes obj $42, karnath_read_restart_cfg, obj $42 objects_some_anim = restart_point_id+9, JMP restart_on_checkpoint; 3 runs |
| BANK3:D263 | `sub_3000_D263` | `set_lvl_cfg_ptr_by_respawn` | high | LevelCfgAdr = levels_sub_ptr[tmp_var_15] — конфиг объектов от точки возрождения | bank3 table $24; from restart_on_checkpoint D082 and checkpoint touch BANK0:FDF4 (tmp_var_15 = objects_some_anim*2), BANK2:EF82; writes LevelCfgAdr_L/H; 4 levels with checkpoints |
| BANK3:D270 | `sub_3000_D270` | `karnath_read_restart_cfg` | medium | Karnath: LevelCfgAdr по restart_point_id из lvl_sub_ptl/pth и чтение конфига | bank3 table $27, JSR from karnath_restart_on_checkpoint D09E; LDY restart_point_id, LevelCfgAdr_L/H, JMP level_config_reading; Karnath only, 3 runs |
| BANK4:8000 | `sub_4000_8000` | `bank4_call_jump_table` | high | Банк 4: прыжок по JumpTable_ptr_main в таблицу JMP с $8003; вход для jump_from_bankN | 3 bytes JMP (JumpTable_ptr_main); only caller BANK4:FFDC in the bank's trampoline; 16 runs |
| BANK5:8000 | `sub_5000_8000` | `bank5_call_jump_table` | high | Вход в банк 5: JMP (JumpTable_ptr_main) на строку таблицы JMP с $8003; 191932 вызова | 3 bytes JMP (JumpTable_ptr_main); only caller jump_from_bank5 at BANK5:FFDC, which stores X into JumpTable_ptr_main; the JMP table follows at $8003 (level_backgnd_scroll, levels_physics...) |
| BANK5:B4BF | `sub_5000_B4BF` | `block_hazard_kill` | medium | Форма блока вида 7 (смертельная): игрок гибнет (Life=0, звуки $88/$80), враг становится типом 4 | reached only via B80F from B838 (shape kind 7 in block_shapes_collide); players: Objects_Life=0, death_timer=$90, state\|=damaged_heavy, sounds $89,$89,$81; others: sound $81, TypeID=4 unless grabbed or Terra Tubes; ran on Arctic, Intruder, Karnath, Rat Race, Terra; tail B539 dispatches wall pushes to BA44/BA87 |
| BANK5:B557 | `sub_5000_B557` | `block_levels_physics` | high | Физика блочных уровней: по X и высоте находит большой блок, раздаёт по уровню (Revolution, Karnath…) | defaults Z_floor=8 / Flags\|8 (in air), row = $BF-Zpos (Clinger: Ypos-$40), rat_race_screens remap, JSR level_get_big_block_ptr, then branches to revolution_xz/intr_excl_and_ratrace_xz/karnath/clinger_winger_xz/terra_tubes_blocks_code, else JSR sub_B818 (twice for players); 67493 calls, 7 block levels; entered from levels_physics_all via BC24 |
| BANK5:B615 | `sub_5000_B615` | `block_wall_height_check` | medium | Стены (вид 3/4): стена выше объекта в блоке — толкнуть; в Karnath прыжок игрока с блока 4 | reached via B815 for shape kinds 3 and 4; tmp_var_20 = Zpos&$1F compared with FE62 height, carry -> B539 -> BA44/BA87; Karnath branch for players on block 4 sets X_speed $40/0 from InputHold, Z_speed 2 (+1 with A), players_obj_unk3=8; 16338 calls |
| BANK5:B7B3 | `sub_5000_B7B3` | `karnath_block_shapes_collide` | medium | Karnath: код блока с подменой (клетка, занятая змеёй), отскок игрока с блоков 1/2/5/$A, затем формы | reads (tmp_var_1B),Y but returns some_dat_saver when the pointer equals some_ptr_saver_l/h (written by the snake at BANK2:F1B9); for players low in block on blocks 1,2,5,$A with players_obj_unk3: X_speed $50, Z_speed 4; else FD4D,Y -> B822 shape loop; Karnath only, 11671 calls |
| BANK5:B80F | `sub_5000_B80F` | `block_hazard_kill_` | high | Переходник: JMP на block_hazard_kill (BEQ из B838 не достаёт) | 3 bytes JMP sub_5000_B4BF, target of BEQ at B838 (shape kind 7); house style for jump islands is a trailing underscore (revolution_xz_, Create_water_splash_) |
| BANK5:B818 | `sub_5000_B818` | `block_shapes_collide` | high | Столкновение объекта с формами блока: пол, скаты, стены, шипы, ленты; ставит some_lvl_flag_cnt | block code (tmp_var_1B),Y -> FD0C -> list of 2-byte shapes in FE61/FE62 walked by INY INY (B9FF); kind nibble: 3/4 walls (B815), 7 hazard (B80F), 8 conveyor (moves X by karnath_gfx_base_add, $4A elevator carry), 9 one-way; lands by setting Zpos and some_lvl_flag_cnt=kind+1, slope slide player1_updown_slide_cnt; 13990 calls on 6 block levels |
| BANK5:BA44 | `sub_5000_BA44` | `block_wall_push_right` | medium | Стена вида 3: держит объект справа от линии стены, при сдвиге 0 — в начало следующего блока | wall x = FE61>>3; 0 -> Xpos = (Xpos+$20)&$E0 and next block ptr, else within 6 px left of the wall -> BAAE snap to the wall; Karnath only when Xpos&$1F<$18; entered from B54D when tmp_var_15==3 |
| BANK5:BA87 | `sub_5000_BA87` | `block_wall_push_left` | medium | Стена вида 4: держит объект слева; враги отскакивают (скорость, звук, разворот), игрок стоп | wall x = FE61>>3; 0 -> Xpos=(Xpos\|$1F)-$20, previous block; within 6 px right of the wall -> Xpos=wall-1; enemies add_to_obj_X_speed + JSR BB59 + Objects_dir^=$80 (Terra: ^=$7F); players X_speed=0, updown_slide=0; re-runs block_shapes_collide or intr_excl_and_ratrace_xz |
| BANK5:BB59 | `sub_5000_BB59` | `wall_bump_sound` | medium | Звук $82 удара о стену (канал $C), если объект не помечен на удаление | Objects_Flags bit7 set -> RTS, else LDA #$82 LDX #$C JMP sound_for_bank5; called after an enemy is pushed back by a wall (BAC7, BB1C) and when the Wookie Hole retro blaster ($31) turns (BBC1); 58 calls; the rest of the IDA range (BB65..) is Wookie Hole's X clamp $28..$D6 |
| BANK5:BBB2 | `sub_5000_BBB2` | `wookie_wall_turn_around` | medium | Wookie Hole: объект упёрся в край ($28/$D6) — развернуть, у ретробластера звук, игроку Z_floor=$10 | Objects_dir^=$80, type $31 object_retro_blaster -> wall_bump_sound, players Z_floor=$10; reached only from the Wookie Hole clamp at BBAA (types other than $2D saturn_toadtrap); 108 calls, Wookie Hole only |
| BANK5:BBDA | `sub_5000_BBDA` | `clamp_obj_x_level_bounds` | high | Зажать X объекта в рамки уровня из таблиц BBCE/BBD2 (Y=уровень 7..$A); врагу дать направление | Xpos clamped to [byte_BBCE-7,Y .. byte_BBD2-7,Y-1] ($50/$20/$40/$38 .. $E9/$E0/$F0/$F5); players get X_speed=0 (BBAC), others Objects_dir = bound&$80; callers BC0A (Y=Level_ID, bosses $7C/$7D), BC33 (Y=$A, players), BC8E (Y=8, Dark Queen level) |
| BANK5:BBFF | `sub_5000_BBFF` | `block_physics_clamp_bosses` | medium | Вход блочной физики: босс $7C/$7D в рамках уровня, игрок в прыжке/на палке — без пола, иначе блоки | TypeID&$FE==$7C (object_general_slaughter/object_robu_manus) -> clamp_obj_x_level_bounds Y=Level_ID; players with players_obj_unk -> set_Z_floor_8_obj_flags_8, with state bit $10 -> some_lvl_flag_cnt=1 and BCA2; else JMP block_levels_physics; BC0D part is the entry for Arctic/Clinger/Terra/Karnath |
| BANK5:BC2D | `sub_5000_BC2D` | `intruder_ratrace_physics` | high | Intruder Excluder и Rat Race: игроков зажать по X в $38..$F4, затем блочная физика | BEQ from levels_physics_all at BC79 (intruder_excluder) and BC7D (rat_race); players (X<2): LDY #$A, JSR clamp_obj_x_level_bounds; JMP sub_BBFF; ran on Intruder Excluder and Rat Race only |
| BANK5:BCB0 | `sub_5000_BCB0` | `revolution_block_physics` | high | The Revolution: блочная физика с X, всегда равным $0090 (колонка башни) | tmp_var_1A/19 = $00/$90, JMP loc_B561 (inside block_levels_physics, skips loading the object's X); called only from the revolution branch of levels_physics_all (BC9D/BC9F); 7961 calls, Revolution only |
| BANK5:BCBC | `sub_5000_BCBC` | `floor_map_3d_resolve` | high | Пол по 3D-карте: вход Volkmire (с палкой/за X $0E00 без пола), с BCD2 общий разбор полос | entry is levels_physics_all's volkmire branch (BC5F); BCD2 = the resolver of docs/en/LEVEL_3D_COLLISION_FORMAT.md: get_cfg_ptr_3d_levels, walk bands, $F0 wall -> push Ypos back, else Z_floor = Zpos - floor, landing via obj_ZposL_tmp; ran on Ragnarok, Turbo, Volkmire, Surf City (and the block levels through the shared tail) |
| BANK5:BE02 | `sub_5000_BE02` | `floor_band_depth` | high | Глубина границы полосы 3D-карты: байт0*4 плюс наклон по X&31 (Volkmire вдвое) | tmp_var_16:15 = byte0<<2; low nibble 1 adds Xpos&$1F, 2 adds (Xpos^$1F)&$1F, doubled via tmp_var_8b on volkmire_inferno; called from the band loop BCE9 (and B331 in objects_3d_lvls_phys); 40555 calls on Ragnarok/Turbo/Volkmire/Surf |
| BANK6:8000 | `sub_6000_8000` | `bank6_call_jump_table` | high | Банк 6: прыжок по JumpTable_ptr_main в таблицу JMP с $8003; вход для jump_from_bankN | 3-byte JMP (JumpTable_ptr_main); only caller is the trampoline jump_from_bank6 at BANK6:FFDC; 74509 calls, every level; same pattern as other banks' $8000 |
| BANK6:854B | `sub_6000_854B` | `surf_render_scroll_buff` | high | Surf City: копия цикла render_scroll_buff банка 5 — набирает тайлы блоков полосы скролла в стек | Byte-for-byte mirror of BANK5:8485-84C7 (render_scroll_buff_loop); bank5 jumps here via to_bank6 when Level_ID==SurfCity (surf blocks live in bank6); ran only on Surf City, 2893 calls; ends JMP get_byte_from_bank5 |
| BANK6:8594 | `sub_6000_8594` | `surf_render_scroll_block` | high | Surf City: блок 32x32 → указатель тайлов и атрибут, пуш тайлов в стек буфера скролла | Mirror of BANK5:84CD-8514 (comment there: 'sub_6000_8594 (surf city mirror)'); reads lvl_blk_tiles_ptr/lvl_blk_attrib_ptr, writes tmp_19/1A ptr; entered from get_byte_from_bank5 FF69; Surf City only, 23767 calls |
| BANK6:8815 | `sub_6000_8815` | `rope_segment_sprite` | high | Один спрайт верёвки: тайл, атрибут, X со сдвигом по шагу, Y; следующий слот OAM | Only caller rope_sprites BANK6:87D5 loop; writes Sprites_Adress/Attrib/Xpos/Ypos,X from Objects_cnt3/Obj_various_cnt, adds step to tmp_18/tmp_8b; ran on Ragnarok, Wookie Hole, Turbo Tunnel, Surf City (rope descents), 59968 calls |
| BANK6:8A4B | `sub_6000_8A4B` | `stilt_leg_x_step` | medium | Ходули: шаг X ноги = (A - X объекта)/8 (или /16 для типа < $12), число сегментов в tmp_22 | Called from hoduli_spr_sub BANK6:8A07 (tall_walker_sprites); SBC Objects_Xpos_L, signed shift into tmp_1B/tmp_1C, tmp_22=4 or 8 by Objects_TypeID<$12; 473 calls on Ragnarok/Wookie Hole/Surf City |
| BANK6:8E74 | `sub_6000_8E74` | `ragnarok_boss_screen_enter` | high | Ragnarok: вход в экран босса — камера $6C0, игроки пересчитаны, графика и палитры босса | Bank6 entry $805D, called from BANK0 music_for_noga (object_level1_boss_noga counter $E0); sets Camera_X=$06C0, Y=8, remaps both players' X from Y, Z+$40, loads palettes and tiles; once on Ragnarok, frame 4313 |
| BANK6:8F1B | `sub_6000_8F1B` | `ragnarok_boss_screen_exit` | high | Ragnarok: выход с экрана побеждённого босса — камера $520, игроки на месте, таймеры конца уровня | Bank6 entry $8060, called from BANK0 object_level1_boss (loc_0_91EE) when its death timer runs out; Camera_X=$0520, fixed player positions, player1/2_endLvL_timer=$FF/$F0, timer_end_music=$88, LevelCfgAdr++; once, frame 5182, level ends at 5593 |
| BANK6:8FB2 | `sub_6000_8FB2` | `ending_text_screen_load` | high | Финальный экран: чистит экран, цвет $25, текст «AND SO, THE DARK QUEEN IS DEFEATED...», звёзды | bank6 slot $63, only caller call_game_end_2 (BANK0:F5FE); logo_screen_base_load + clear_tilemaps, writes $25 to palette $3F03, write_some_text_to_vram text_d9d5 (decodes to 'AND SO, THE DARK QUEEN IS DEFEATED ONCE AGAIN ... UNTIL THE NEXT TIME.'), sub_6000_8FD9 CHR, intro_sprites_and_stars_init. Ran once at 81214, $2006 x2/$2007 x1 |
| BANK6:8FD9 | `sub_6000_8FD9` | `intro_logos_chr_load` | medium | Тайлы для текста/логотипов: набор 4 из банка 1, набор $A из банка 4, чистка 36 тайлов CHR | call_unpack_tiles_bank1 #4, call_unpack_tiles_bank_y #$A/#4 (intro_logos set per zastavki.ts), title_logo_chr_clear_masks #$C. Callers: ending_text screen BANK6:8FD0 and title_logo_or_warp_init BANK6:90FF (MEGA WARP branch); ran once at 81224 |
| BANK6:901D | `sub_6000_901D` | `logo_screen_base_load` | medium | База экрана логотипа: чистит экраны и спрайты, тайлы банка 7 (0 и 2), палитры $24/$26, CHR $1C70 | clear_tilemaps, clear_sprites, load_attributes 0, bank7 unpack_tiles sets 0 and 2, load_palettes $24/$26, falls into sub_9047 with A=$1C; called from title-logo init 90F8, press-start screen 90C3 and the ending 8FB2 |
| BANK6:9047 | `sub_6000_9047` | `title_logo_chr_clear_masks` | medium | Логотип: обнуляет 36 тайлов CHR с $xC70 и строит таблицы байт/бит-маска для рисования пикселей | Writes $240 zero bytes to PPU $1C70/$0C70 (A-$10 loop), sets ppu_adr_map=$0C70, fills gfx_buff_adr_h[X]=X/8 and byte_740[X]=rotating bit 1..$80 for 64 entries; used before the spinning-logo bitmap (title_logo_spin_frame); 5 calls on title |
| BANK6:9089 | `sub_6000_9089` | `add_offset_to_nt_tiles` | high | Прибавляет A к каждому ненулевому тайлу экрана $2200-$23FF (смещение шрифта) | Loops PPU $2200-$23FF: dummy read + read, if nonzero writes back tile+A; called once from press-start screen 90C0 with A=$C8 right after write_some_text_to_vram |
| BANK6:90B2 | `sub_6000_90B2` | `press_start_screen_load` | high | Экран «PRESS START TO PLAY»: тексты копирайта, логотип $9407, палитры $34/$26 | Bank6 entry $802D, called from BANK0 sub_0_E58F (Level_ID=$FE, lives $FF) after any key on the logo; writes text_d827 (PRESS START TO PLAY, COPYRIGHT 1991 RARE LTD, LICENSED TO TRADEWEST), unpacks tilemap_pack1 at $2085; then E5C4 waits for Start; once, frame 1164 |
| BANK6:90E8 | `sub_6000_90E8` | `title_logo_or_warp_init` | high | Экран логотипа BATTLETOADS (или «MEGA WARP» при Levels_passed_cnt≠0): тайлмапы, затемнение $40 | Bank6 entry $8015 from BANK0 sub_0_E4FB; clears PPU ctrl and logo vars, logo_screen_base_load; Levels_passed_cnt==0 -> tilemap_pack1 at $2085, else text_da6d 'MEGA WARP / ADVANCE 2 LEVELS'; three tilemap_pack0 pieces; pal_reduce_value=$40; once on title, frame 1080 |
| BANK6:9154 | `sub_6000_9154` | `title_logo_screen_frame` | high | Кадр экрана логотипа: проявление палитры, выгрузка битмапа логотипа, рост и вращение (банк 7) | Bank6 entry $8018, NMI func of BANK0 sub_0_E50D; fades pal_reduce_value by $10 every 4 frames, else title_logo_upload_tiles; grows global_var7, global_counter+=4; calls bank7 $8003 (title_logo_spin_frame); 73 calls on title |
| BANK6:91EF | `sub_6000_91EF` | `title_logo_upload_tiles` | high | Выгружает 14 тайлов битмапа логотипа из стека $0170+ в CHR по ppu_adr_map (8 байт + 8 нулей) | Saves SP, points SP to $016F, sets PPU addr from ppu_adr_map, then 14-15 times PLA x8 -> $2007 and 8 zero bytes (or blank tile by global_counter/check_xz0 bit 5); 536 calls, 120320 $2007 writes; callers logo frame 9176 and intro A581 |
| BANK6:9257 | `sub_6000_9257` | `unpack_tilemap_pack0` | high | Распаковать tilemap_pack0 по адресу A (кусок логотипа); проваливается в unpack_tilemap | LDX/LDY #tilemap_pack0 then falls into unpack_tilemap at 925B; called 3 times from logo init 9128/9132/913C for PPU $21CD, $2284, $2296 |
| BANK6:98EA | `sub_6000_98EA` | `clear_scroll_tilemap_buff` | medium | Обнуляет scroll_tilemap_buff ($C0 байт), ставит метки буферов фона; дальше game over или корабль | Selects bank6, stores 0 to scroll_tilemap_buff,X for X<$C0, bkg_update_buff=1/$FF markers; Y=0 -> game_over_event path 989F, else starship scene 9D16; called once from 9D13 before Ragnarok, frame 1207 |
| BANK6:9910 | `sub_6000_9910` | `starship_column_vram_addr` | high | Сцена корабля: адрес VRAM столбца слоя по его скроллу, шаг +32, X=8 | PPU addr = ($20\|layer) : ((bkg_update_buff2[layer]>>3)&$1F)\|$80, PPU_CTRL=$14 (vertical increment), X=8; called twice per column copy from 9933/994A; 1924 calls in the pre-Ragnarok ship scene |
| BANK6:992E | `sub_6000_992E` | `starship_copy_nt_column` | high | Сцена корабля: столбец 8 тайлов из второго экрана (AxROM $16) с маской → в первый | Switches mapper to $16 (nametable page 1), reads 8 tiles down a column AND bkg_upd_buff2a_adr_l3 into bkg_update_buff3, switches back to bank 6/page 0, writes them to the same column; called per layer from starship_sprites? 9E7C/9E82/9E8D; 962 calls |
| BANK6:9D78 | `sub_6000_9D78` | `starship_scene_set_scroll` | high | Сцена корабля: скролл X из bkg_update_buff2 (−8 в режиме 0), Y из object_3_Zpos_L с обходом 240 | Two writes to $2005: X=bkg_update_buff2 (+$F8 when object2_some_anim==0), Y=object_3_Zpos_L adjusted +$10 outside $30..$EF; called each frame from 9E93; 481 calls before Ragnarok |
| BANK6:9D9A | `sub_6000_9D9A` | `starship_draw_tile_rows` | low | Сцена корабля: 13 строк по 11 тайлов из таблицы $8082 в экран с $21E3, затем общий кадр | Head copies 13-byte records (PPU addr + 11 tiles) from byte_6000_8082 for Y<$A9, then JMP 9E90; reached by BMI from 9DF6 when pal_reduce_value is negative; the head itself never ran (0 calls), the rest of the region is the ship-scene frame (starship_sprites? at 9E53) |
| BANK6:A1D2 | `sub_6000_A1D2` | `intro_sprites_and_stars_init` | medium | Заставка: 28 спрайтов с тайлами $C7-$E2 в два ряда, затем звёзды случайно (A1FA) | Writes tiles $C7.. to sprite15_adress,X and +$E to Sprites_Adress,X, attr 0, X<$38; then falls through A1F4 into scatter_random_star_sprites with X=$70, mask $FF, tile $6F; called from first_load A1CC (frame 15) and the ending 8FD3 |
| BANK6:A1FA | `sub_6000_A1FA` | `scatter_random_star_sprites` | high | Звёзды: спрайты с X до конца OAM — случайные тайл (база Y+0..3), палитра, Y (маска A), X | random6 four times per sprite: attr=(r&3)^$23, tile=tmp_16+(r&3), Y=r&tmp_15, X=r; loop X+=4 to 0; callers intro A1F4 and ship scene 9D66 (A=$BF, Y=$2B/$BC) |
| BANK6:A4F5 | `sub_6000_A4F5` | `intro_credits_frame` | medium | Кадр заставки (TRADEWEST/RARE/копирайт/STARRING): затемнение, тексты по шагу, сплит-скролл | Bank6 entry $800F, per-frame on title (1039 calls); fades palette by pal_reduce_value to $3F00, step Objects_Zpos_H 2/3 writes text_d7ba/text_d7de (COPYRIGHT 1991 RARE LTD, LICENSED BY NINTENDO), title_logo_upload_tiles, mapper $16 and $2005 split; falls into A600 |
| BANK6:A5F0 | `sub_6000_A5F0` | `intro_vscroll_step` | high | Vscroll_value +1 с переходом 240→0, стоп на 80 | Pure Vscroll_value counter: CPY #80 stop, INY, wrap at 240; called from intro A61A and A5E8; 163 calls on title |
| BANK6:A600 | `sub_6000_A600` | `intro_credits_advance` | medium | Заставка: шаг сцены (Zpos_L до $8C → Zpos_H+1), звук $18 на шаге 4, конец по X_speed=$6C | Reached from A4F5 every frame (1039); global_flags&3 -> logo spin (A6D8); counts Objects_Zpos_L to $8C then Objects_Zpos_H++, at step 4 sound $18 via A66C; Objects_X_speed==$6C -> intro_credits_stop |
| BANK6:A66C | `sub_6000_A66C` | `call_bank3_with_snd_arg` | high | Положить A в snd_tmp_var_39 и вызвать вход X банка 3 (звуковые функции) | STA snd_tmp_var_39 / LDY #3 / JMP jump_from_bank6; once from A660 with X=$15 (bank3 set_play_sound_ch4), A=$18 |
| BANK6:A673 | `sub_6000_A673` | `intro_credits_stop` | medium | Конец заставки: чистит объект 0, сбрасывает затемнение, снимает NMI-функцию | Branch target of A613 (Objects_X_speed==$6C); bank0 $800F clear_object_vars on slot 0, pal_reduce_value=pal_vram_upd_off=0, jump_ptr_nmi+1=0; head ran once; the IDA span also holds the $8012 fade-out (A68E) used on every level |
| BANK6:A88A | `sub_6000_A88A` | `framed_portrait_talk_load` | low | Экран разговора между уровнями: рамка, портрет tilemap13, текстовая область, начало реплики | Bank6 entry $8033; fills nametable $F7, vertical bars at columns 7 and $16, tilemap_pack12 at $22A1, tilemap_pack13 at $2068, palettes $36/$38, Level_ID=$FF, loc_E584 starts packed text; 12 calls = before level 1 and after levels 1-11 |
| BANK6:A934 | `sub_6000_A934` | `talk_text_type_char` | high | Печать реплики: следующий символ текста в буфер строк; $FD — пауза $60, ≥$80 — новая строка | reads (timer_cont_scrn_sec),Y with Y=global_var1 (text index), X=global_var2 (buffer pos); $FD sets global_var_cnt=$60; >=$80: low 5 bits = indent, next row start $2A/$44/$5E/$78/$92, past last row scrolls scroll_tilemap_buff up one $1A-wide row; else tile = byte_6000_DA8B[c-$20]+$C8 into scroll_tilemap_buff. Only caller A9AB; 285 calls from 78716 |
| BANK6:A9AB | `sub_6000_A9AB` | `talk_text_type_tick` | high | Шаг печати реплики: если нет паузы, на каждом втором кадре печатает один символ | returns if global_var_cnt!=0 or FrameCounter odd, else JSR talk_text_type_char. Bank6 slot $4E, called by the story-screen NMIs BANK0:D8FE (toads), DA06 (bosses), DA96 (Dark Queen) and by A9B9; 758 calls from 78716 |
| BANK6:A9B9 | `sub_6000_A9B9` | `framed_portrait_talk_frame` | medium | Кадр экрана разговора между уровнями: печать текста, анимация спрайтов портрета (рот, глаза) | bank6 slot $36, called each frame from between_levels_card_nmi (BANK0:D586) set up after framed_portrait_talk_load (slot $33); JSR talk_text_type_tick, random6 into status_bar_buff+3..+$12, then some_sprites_ptr groups at fixed spots animated by FrameCounter/FrameCounter_Even, extra group when cont_screen_cnt<0, hide_sprites_by_Y. Run: 326 calls from 79590, level $FF |
| BANK6:AA70 | `sub_6000_AA70` | `level_number_screen_load` | high | Экран «LEVEL N» перед уровнем: картинка по tmp_var_8d, номер Levels_passed_cnt+1 | Bank6 entry $8039; tilemaps some_tmap_ptr/some_tmap2_ptr by tmp_var_8d, tilemap_pack19, text_d883 'LEVEL' at $2342 then the decimal level number; 12 calls, one per level, first at frame 1187 |
| BANK6:AC24 | `sub_6000_AC24` | `meanwhile_screen_load` | high | Экран «MEANWHILE, BACK ON THE SPACESHIP VULTURE»: тайлы, галактика на обе страницы, тексты | zastavki.ts screen 'meanwhile' (slot $45): game_end_event_starter, clear_tilemaps/sprites, sets intro_logos (bank4 $A), bank1 #4, galaxy_end (bank7 $1C); AxROM page $16 then $06, each with AC9E + text_d9d8 / text_d933; seeds Objects_Zpos_H=6, Objects_X_speed=$4C, cnt2/cnt3, anim ptr $84, RandomValue_1/3/4=3 for intro_credits_frame; stars init. In the ending reached via call_game_end_2 at 81205 |
| BANK6:AC9E | `sub_6000_AC9E` | `meanwhile_galaxy_page_draw` | high | Рисует галактику на текущую страницу: атрибуты $7E, палитры $28/$2A, тайлмап $9611 в $22CE | load_attributes #$7E, load_palettes $28/$2A, PPU $22CE, unpack_tilemap from BANK6:9611 (galaxy_end tilemap pack, zastavki.ts tilemap cpu 0x9611 ppu 0x22ce). Called twice from AC24 (BANK6:AC4C, AC62), once per AxROM nametable page; 2 calls at 81211 |
| BANK6:AD7A | `sub_6000_AD7A` | `face_sprite_talk_load` | low | Экран разговора после уровня: tilemap26, лицо спрайтами, реплика по уровню/жизням/концу игры | Bank6 entry $8057; tilemap_pack26 at $2084, palettes $4A/$48; global_var3 = Levels_passed_cnt*2-1, or $1B when both lives <0, or $1C with game_end_caller_var; face via some_sprites_ptr Y=$A at ($80,$77), mouth via AE15; 11 calls, first at 5593 after Ragnarok |
| BANK6:AE15 | `sub_6000_AE15` | `talk_mouth_anim` | medium | Разговор: 12 тайлов лица спрайтами из E124 по FrameCounter/4, рот закрыт после реплики | Index byte_6000_AE43[FrameCounter>>2] (forced to 5 when global_var_cnt? set, i.e. text finished) *12 into byte_6000_E124, writes Sprites_Adress for 12 sprites; called from face_sprite_talk_load AE0B and the $805A per-frame entry; 22 calls |
| BANK6:DAE5 | `sub_6000_DAE5` | `call_unpack_tiles_bank2` | high | Распаковать набор тайлов A из банка 2 (unpack_tiles_bank2) | STA tmp_var_15 / LDX #6 / LDY #2 / JMP jump_from_bank6 -> BANK2:8006 unpack_tiles_bank2; callers AD85 and Armageddon branch of level_values_load DB5C/DB61 |
| BANK6:DB92 | `sub_6000_DB92` | `call_unpack_tiles_bank1` | high | Распаковать набор тайлов A из банка 1 (LDY #1, дальше call_unpack_tiles_bank_y) | LDY #1 and falls into DB94 -> BANK1:8003 unpack_tiles_bank1; 91 calls from level_values_load, logo, talk and boss screens |
| BANK6:DB94 | `sub_6000_DB94` | `call_unpack_tiles_bank_y` | high | Распаковать набор тайлов A из банка Y (вход $8003: unpack_tiles_bank1/4) | STA tmp_var_15 / LDX #3 / JMP jump_from_bank6; Y=4 in all direct callers (BANK4:8003 unpack_tiles_bank4), Y=1 via DB92; 110 calls |
| BANK6:DB9B | `sub_6000_DB9B` | `call_unpack_tiles_bank7` | high | Распаковать набор тайлов A из банка 7 (unpack_tiles_bank7) | LDY #7 / STA tmp_var_15 / LDX #$12 / JMP jump_from_bank6 -> BANK7:8012 unpack_tiles_bank7; IDA span 2720 bytes runs into level tables; 65 calls from level_values_load, talk and LEVEL screens |
| BANK7:8000 | `sub_7000_8000` | `bank7_call_jump_table` | high | Банк 7: прыжок по JumpTable_ptr_main в таблицу JMP с $8003; вход для jump_from_bankN | 3 bytes JMP (JumpTable_ptr_main); only caller BANK7:FFDC in the bank's trampoline; 1120 runs |
| BANK7:802A | `sub_7000_802A` | `title_logo_scale_by_zoom` | medium | Титул: X*(global_var7-1)/256 и сдвиг от центра — шаг и начало строки логотипа | 8-bit multiply of X by global_var7-1 (zoom, set >= $20 by bank6 9184), result into tmp_var_15/global_var3, centred around Y ($1C or $20); called from 8556/85B9 of the title logo renderer; title only, 518 runs |
| BANK7:8517 | `sub_7000_8517` | `title_logo_spin_frame` | medium | Титул: кадр вращающегося и растущего логотипа — выборка строк по таблице 1/cos | bank7 table $03, called from bank6 919B/A7F4 on the title; secant-like table byte_7000_80AC by global_counter, zoom global_var7, stack-page tricks (TXS), samples source bits (tmp_var_19),Y into buffers, bank switch $FFBA; title only, 553 runs |
| BANK7:8EF1 | `sub_7000_8EF1` | `muhi_next_move_step` | medium | Мухи: следующий шаг полёта из 5-байтной таблицы (время, направление, скорость X, анимация) | bank7 table $18, called from object_muhi BANK0:B4E4 when Objects_cnt2 hits 0; loads Objects_cnt2, Objects_dir, Objects_X_speed, Objects_cnt3, Objects_AnimID from byte_7000_8EA2+Y, index+=5; 7 levels, 106 runs |

## Never ran: 58 whole functions

`sub_0_994E` (55), `sub_0_9E4E` (5), `sub_0_B8AD` (17), `sub_0_B8D9` (5), `obj_inc_to_X_by_` (1), `object_turbo_tunnel_rat_rocket` (29), `object_turbo_tunnel_fly_obstacle` (14), `sub_0_C5B4` (22), `sub_0_C69A` (8), `sub_0_C829` (42), `bike_death_effects` (15), `sub_0_CBDE` (2), `object_general_slaughter` (33), `sub_0_D78C` (6), `sub_0_D79D` (32), `sub_0_D7E7` (6), `sub_0_D7F8` (25), `sub_0_D832` (16), `sub_0_D8C4` (16), `sub_0_D8E6` (39), `fill_sprite_buffer` (11), `direction_set_by_Xlow` (3), `add_obj_x_speed` (6), `anim_create_obj_32` (3), `anim_create_obj_32_` (24), `sub_0_E646` (8), `sub_0_E65B` (10), `sub_0_E672` (33), `sub_0_E6BC` (3), `continue_screen` (27), `nmi_func_cont_screen2` (39), `sub_0_F319` (26), `object_retro_blaster_shoot` (20), `player_razdavlen` (20), `IRQ0` (1), `sub_2000_F83F` (40), `sub_3000_8D56` (3), `sub_3000_8D91` (17), `sub_3000_8DB5` (3), `sub_3000_8DDF` (7), `get_vscroll_plus_8` (7), `objects_3d_lvls_phys` (87), `sub_5000_BBD6` (2), `sub_6000_8FEA` (24), `sub_6000_91BA` (13), `sub_6000_91DB` (8), `game_over_event` (132), `sub_6000_A994` (11), `sub_6000_AB3B` (32), `sub_6000_AB8A` (37), `sub_6000_ABE5` (26), `continue_game_end` (26), `sub_6000_ACF7` (57), `RESET6` (3), `gfx_copy_code` (47), `level2_anim_code` (60), `IRQ` (1), `RESET` (3)

## Never ran: the 420 blocks, largest first (instructions, the function they are in, their labels)

- BANK6:97BD-98E9 133  game_over_event, loc_6000_97EF, loc_6000_9800, loc_6000_9815
- BANK6:92D7-93CB 123  loc_6000_930D, loc_6000_9319, loc_6000_932F, loc_6000_9344
- BANK7:8CA3-8EA1 107 in `gfx_copy_code` gfx_copy_code, loc_7000_8CB6, level2_anim_tiles, level2_anim_code
- BANK0:D946-DA23 99 in `attract_tv_static_nmi` attract_tv_static_nmi, loc_0_D94E, loc_0_D95B, loc_0_D978
- BANK6:AB3B-AC23 95 in `sub_6000_AB3B` sub_6000_AB3B, sub_6000_AB8A, sub_6000_ABE5
- BANK0:D78C-D858 87 in `sub_0_D78C` sub_0_D78C, loc_0_D79A, sub_0_D79D, loc_0_D7C2
- BANK5:B309-B3C9 87 in `objects_3d_lvls_phys` objects_3d_lvls_phys, objects_3d_lvls_phys_more_ptr, loc_5000_B328, loc_5000_B34B
- BANK6:ACB8-AD79 83 in `continue_game_end` continue_game_end, sub_6000_ACF7, loc_6000_AD1A, loc_6000_AD1C
- BANK6:995C-9A14 78 in `Cont_screen_sprites?` Cont_screen_sprites?, loc_6000_9984, loc_6000_998E, loc_6000_99C6
- BANK6:9D9A-9E52 77 in `starship_draw_tile_rows` starship_draw_tile_rows, loc_6000_9D9C, loc_6000_9DF6, loc_6000_9E08
- BANK0:E71F-E7B1 66 in `continue_screen` continue_screen, loc_0_E735, loc_0_E744, nmi_func_cont_screen2
- BANK0:D8C1-D93B 57 in `meanwhile_screen_nmi` loc_0_D8C1, sub_0_D8C4, loc_0_D8CF, loc_0_D8E3
- BANK0:994E-99D2 56 in `sub_0_994E` sub_0_994E, loc_0_9982, loc_0_9990, locret_0_99CF
- BANK0:E646-E6C2 55 in `sub_0_E646` sub_0_E646, sub_0_E65B, sub_0_E672, loc_0_E685
- BANK6:9F1F-9F94 50 in `starship_draw_tile_rows` loc_6000_9F1F, loc_6000_9F44, loc_6000_9F51, loc_6000_9F66
- BANK0:C829-C88C 42 in `sub_0_C829` sub_0_C829, loc_0_C83F, loc_0_C86B, loc_0_C86E
- BANK0:F84D-F8A5 41 in `obj_hitting_index_A` loc_0_F84D, locret_0_F866, loc_0_F867, slizen_link
- BANK6:A023-A07A 41 in `starship_draw_tile_rows` loc_6000_A05B, loc_6000_A073
- BANK2:F83F-F890 40 in `sub_2000_F83F` sub_2000_F83F, loc_2000_F845, loc_2000_F864, loc_2000_F866
- BANK0:A1F8-A247 38 in `play_sound_89` loc_0_A200, loc_0_A213, shocked_on_lvl2, player_shocked
- BANK0:BBB4-BC09 38 in `electro_damage` electro_damage, loc_0_BBDF, loc_0_BC03
- BANK0:97E7-9839 36 in `flyer_swoop_grab_carry` loc_0_982C, loc_0_9837
- BANK0:CDB6-CE0B 33 in `object_general_slaughter` object_general_slaughter, loc_0_CDC2, loc_0_CDE6, loc_0_CDEE
- BANK0:9514-9557 31 in `object_tall_walker` loc_0_952F, loc_0_953F, loc_0_9549
- BANK0:88FA-893C 29 in `vehicle_follow_rider` loc_0_890C, loc_0_8920, loc_0_892D
- BANK0:B92D-B975 29 in `object_turbo_tunnel_rat_rocket` object_turbo_tunnel_rat_rocket, loc_0_B93F, loc_0_B95B, loc_0_B970
- BANK0:BDCB-BE0A 29 in `object_retro_blaster` loc_0_BDEC, loc_0_BDF5, loc_0_BE03
- BANK0:C469-C4AB 29 in `robot_hit_react` loc_0_C47B, loc_0_C491, loc_0_C4A2
- BANK0:CE1A-CE5E 29 in `intruder_slaughter_intro` intruder_slaughter_intro, loc_0_CE2A, loc_0_CE34, loc_0_CE5A
- BANK5:FF78-FFB2 28  NMI5
- BANK0:F319-F34F 26 in `sub_0_F319` sub_0_F319, loc_0_F343
- BANK0:9876-98AE 25 in `flyer_swoop_grab_carry` loc_0_9876, loc_0_98A4, loc_0_98AB
- BANK0:A14D-A185 24 in `play_sound_89` loc_0_A158, loc_0_A15D, fall_from_surfboard_frame, frame_fall_from_bike
- BANK0:A1B5-A1EC 24 in `play_sound_89` frame_when_slizen, loc_0_A1E8
- BANK0:DF37-DF6C 24 in `anim_create_obj_32_` anim_create_obj_32_, loc_0_DF4F
- BANK6:8FEA-901C 24 in `sub_6000_8FEA` sub_6000_8FEA, loc_6000_9008
- BANK0:A2FF-A330 23 in `play_sound_89` loc_0_A31A, loc_0_A324, write_pl_wanted_frameY__
- BANK0:C5B1-C5E7 23  loc_0_C5B1, sub_0_C5B4, loc_0_C5C7, loc_0_C5D8
- BANK0:A29D-A2CF 22 in `play_sound_89` loc_0_A2C0, popal_v_ventilyator
- BANK0:B8AD-B8E3 22 in `sub_0_B8AD` sub_0_B8AD, stop_bikes_scroll, sub_0_B8D9
- BANK0:BA49-BA7A 21 in `object_saturn_toadtrap` loc_0_BA5B
- BANK0:CA48-CA78 21 in `object_brevno` brevno_dmg, death_effects_on_bikes, loc_0_CA76
- BANK0:F608-F638 21  loc_0_F608, object_retro_blaster_shoot, loc_0_F621, locret_0_F638
- BANK2:F626-F652 21 in `camera_y_follow_players` loc_2000_F626, loc_2000_F64F
- BANK3:8D91-8DBE 21 in `sub_3000_8D91` sub_3000_8D91, sub_3000_8DB5, order_tempo
- BANK6:91BA-91EE 21 in `sub_6000_91BA` sub_6000_91BA, sub_6000_91DB, loc_6000_91EC
- BANK0:89D6-8A07 20 in `vehicle_follow_rider` loc_0_89E9
- BANK0:FCFB-FD2B 20 in `player_razdavlen` player_razdavlen
- BANK0:A3B2-A3DC 19 in `play_sound_89` clinger_winger_respawn
- BANK0:95FC-9623 18 in `object_dead_raven` 
- BANK0:9849-9872 18 in `flyer_swoop_grab_carry` 
- BANK2:F426-F44D 18 in `level_moving` loc_2000_F434, loc_2000_F43F, loc_2000_F446, loc_2000_F44B
- BANK0:94CB-94ED 17 in `object_tall_walker` loc_0_94E7
- BANK3:8A07-8A31 17 in `music_playing_sub` loc_3000_8A19
- BANK0:B802-B828 16 in `bike_crash_and_ramp_jump` bike_crash_and_ramp_jump, reset_bikes_speed
- BANK0:D41A-D444 16 in `dark_queen_spin_attack` 
- BANK0:C58E-C5AF 15 in `robot_explosion` robot_explode_dmg
- BANK0:CA7F-CAA0 15 in `bike_death_effects` bike_death_effects
- BANK0:CC71-CC91 15 in `big_blag_and_electroball_sub` loc_0_CC71, loc_0_CC85
- BANK0:D4B4-D4D4 15 in `dark_queen_spin_attack` 
- BANK1:FF78-FF97 15  
- BANK2:FF78-FF97 15  bank2_end
- BANK4:FF78-FF97 15  
- BANK7:FF78-FF97 15  
- BANK0:A422-A443 14 in `play_sound_89` loc_0_A422, ragnarok_canyon_restart, respawn_player
- BANK0:AA1B-AA3C 14 in `play_sound_89` loc_0_AA38
- BANK0:B698-B6BB 14 in `play_sound_89` loc_0_B698, object_turbo_tunnel_falling_obstacle, loc_0_B6B9
- BANK0:B988-B9AA 14 in `object_turbo_tunnel_fly_obstacle` object_turbo_tunnel_fly_obstacle, loc_0_B99D, loc_0_B9A5
- BANK0:F928-F947 14 in `obj_hitting_index_A` loc_0_F928
- BANK0:A24B-A268 13 in `play_sound_89` take_dmg_on_a_rope, unused_shocked_on_rope
- BANK0:C68C-C6AB 13 in `object_electrofish` loc_0_C68C, loc_0_C692, sub_0_C69A
- BANK0:EDFE-EE1A 13 in `object_turbo_tunnel_warning_sprite` object_turbo_tunnel_warning_sprite, loc_0_EE09, loc_0_EE17
- BANK2:EF7B-EF93 13 in `karnath_snake_update` 
- BANK6:A9D1-A9EC 13 in `framed_portrait_talk_frame` 
- BANK0:83DA-83F2 12 in `level_nextframe` loc_0_83F0
- BANK0:A03F-A05A 12 in `play_sound_89` 
- BANK0:A567-A580 12 in `play_sound_89` botinkami_po_pushke, udar_po_pushkam_l2
- BANK0:D0F9-D10D 12 in `object_last_lvl_flying` loc_0_D0F9
- BANK0:E2EF-E304 12 in `set_target_random` 
- BANK0:F237-F24F 12 in `wind_blow_push_players` 
- BANK0:B709-B71E 11 in `play_sound_89` 
- BANK0:C5F5-C612 11 in `object_utka` 
- BANK0:DAC0-DAD6 11 in `fill_sprite_buffer` fill_sprite_buffer, loc_0_DAC4
- BANK0:EF85-EFA1 11 in `object_slizen` loc_0_EF9D
- BANK6:9E5E-9E76 11 in `starship_draw_tile_rows` loc_6000_9E68
- BANK6:A994-A9AA 11 in `sub_6000_A994` sub_6000_A994
- BANK0:8085-8099 10  loc_0_8091
- BANK0:9688-96A1 10 in `object_raven_large` loc_0_9688
- BANK0:A2D9-A2F0 10 in `play_sound_89` loc_0_A2E8
- BANK0:A654-A669 10 in `play_sound_89` udar_loktem?, uppercut
- BANK0:BEC9-BEE2 10 in `revolution_hordhead_hit` loc_0_BEC9
- BANK0:CD46-CD5F 10 in `boss_landing_crush_player` 
- BANK0:EEA0-EEB5 10 in `damage_shock` damage_shock
- BANK6:9D37-9D4D 10 in `Cont_screen_sprites?` loc_6000_9D3F
- BANK0:83C2-83D5 9 in `level_nextframe` loc_0_83D3
- BANK0:A40D-A41E 9 in `play_sound_89` 
- BANK0:A5DA-A5EF 9 in `play_sound_89` po_robotam
- BANK0:B272-B284 9 in `play_sound_89` 
- BANK0:DB9C-DBAF 9 in `direction_set_by_Xlow` direction_set_by_Xlow, add_obj_x_speed
- BANK0:E426-E43A 9 in `enemy_flip_to_target_pig_chase` loc_0_E426, loc_0_E438
- BANK0:EFD1-EFE6 9 in `object_slizen` 
- BANK0:FD31-FD46 9 in `object_large_snowball` loc_0_FD44
- BANK4:FFEA-FFF9 9  wait4, loc_4000_FFF2
- BANK6:9EAA-9EB9 9 in `starship_draw_tile_rows` loc_6000_9EAC
- BANK6:A5D4-A5E7 9 in `intro_credits_frame` loc_6000_A5DC
- BANK7:FFEA-FFF9 9  wait7, RESET
- BANK0:A348-A35A 8 in `play_sound_89` loc_0_A348, loc_0_A350
- BANK0:BD20-BD34 8 in `add_scores` 
- BANK0:BD97-BDAC 8 in `enemy_knockback_recover` 
- BANK0:D893-D8A3 8 in `meanwhile_screen_nmi` 
- BANK0:E1E4-E1F6 8 in `enemy_knockback_update` 
- BANK0:E57A-E58B 8 in `title_wait_input_nmi` loc_0_E57A
- BANK1:FFEB-FFF9 8  wait1, loc_1000_FFF2
- BANK2:FFEB-FFF9 8  wait2, loc_2000_FFF2
- BANK3:D05B-D06D 8 in `restart_on_checkpoint` 
- BANK3:FFEB-FFF9 8  wait3, loc_3000_FFF2
- BANK4:FFCB-FFDB 8  
- BANK5:B404-B417 8 in `Surf_City_gnd_Z` 
- BANK5:FFEB-FFF9 8  wait5, loc_5000_FFF2
- BANK6:90FF-9112 8 in `title_logo_or_warp_init` 
- BANK7:FFCB-FFDB 8  
- BANK0:C904-C913 7 in `object_terra_tubes_xz` loc_0_C904, loc_0_C90F
- BANK0:CCA5-CCB7 7 in `big_blag_and_electroball_sub` 
- BANK0:D0D7-D0E2 7 in `object_last_lvl_flying` loc_0_D0D7
- BANK0:E4DE-E4ED 7 in `fade_out_wait_load_nmi` 
- BANK0:EFB1-EFC3 7 in `object_slizen` 
- BANK0:F5CA-F5DB 7 in `obj_kill_and_toss_up` obj_kill_and_toss_up
- BANK0:F6A2-F6B4 7 in `object_snowman` 
- BANK1:820B-8216 7  loc_1000_820B
- BANK2:F684-F690 7 in `camera_y_follow_players` loc_2000_F68D
- BANK2:FE14-FE21 7 in `update_players_chars_gfx` 
- BANK3:8DDF-8DF0 7 in `sub_3000_8DDF` sub_3000_8DDF
- BANK5:86C5-86D1 7 in `get_vscroll_plus_8` get_vscroll_plus_8
- BANK0:86DE-86EC 6 in `levels_std_music_and_scrolls_upd` 
- BANK0:9747-9753 6 in `flyer_swoop_grab_carry` 
- BANK0:978A-9794 6 in `flyer_swoop_grab_carry` 
- BANK0:B458-B464 6 in `play_sound_89` object_rat_race_palette_fade
- BANK0:BC2B-BC39 6 in `object_raven_claw` 
- BANK0:BFD5-BFE2 6 in `revolution_hordhead_hit` 
- BANK0:C964-C971 6  
- BANK0:DA8A-DA95 6 in `between_levels_screen_nmi` loc_0_DA8A, loc_0_DA90
- BANK0:E535-E542 6 in `title_screen_nmi` loc_0_E535
- BANK0:EC59-EC67 6 in `object_dead_robo_manus_ili_begushaya_krisa` 
- BANK0:EF14-EF23 6 in `warp_sub` 
- BANK0:EF32-EF41 6 in `warp_sub` warp_end
- BANK0:F552-F55F 6 in `obj_ratbomb_sub?` loc_0_F552
- BANK2:F3DC-F3E8 6 in `level_moving` 
- BANK2:F663-F66F 6 in `camera_y_follow_players` loc_2000_F66E
- BANK3:8978-8985 6 in `music_playing_sub` 
- BANK3:FF83-FF8D 6  
- BANK0:97AE-97B9 5 in `flyer_swoop_grab_carry` 
- BANK0:98C5-98CE 5 in `flyer_swoop_grab_carry` loc_0_98C5, loc_0_98CD
- BANK0:9E4E-9E58 5 in `sub_0_9E4E` sub_0_9E4E
- BANK0:9E67-9E73 5 in `obj_stun_timer_tick` 
- BANK0:A06C-A077 5 in `play_sound_89` 
- BANK0:A13B-A147 5 in `play_sound_89` 
- BANK0:A633-A63C 5 in `play_sound_89` 
- BANK0:AAE1-AAEA 5 in `play_sound_89` 
- BANK0:AD79-AD84 5 in `play_sound_89` 
- BANK0:B045-B050 5 in `play_sound_89` 
- BANK0:C767-C774 5 in `object_hammerfish` loc_0_C767, loc_0_C76D
- BANK0:C7F4-C801 5 in `object_shark` loc_0_C7F4, loc_0_C7FA
- BANK0:D644-D64F 5 in `level_plans_NMI` 
- BANK0:D8A7-D8B1 5 in `meanwhile_screen_nmi` loc_0_D8A7
- BANK0:DCA5-DCAD 5 in `anim_damage_by_table` 
- BANK0:E5D2-E5DD 5 in `press_start_screen_nmi` loc_0_E5DB
- BANK0:E617-E621 5 in `set_players_lifes` 
- BANK0:ED09-ED13 5 in `object_giblet` loc_0_ED09
- BANK0:F295-F2A0 5 in `wind_blow_push_players` 
- BANK0:F6B9-F6C4 5 in `object_snowman` 
- BANK0:F95A-F966 5 in `obj_hitting_index_A` 
- BANK0:FA6D-FA77 5 in `object_sosulka` 
- BANK1:FFA3-FFAD 5  
- BANK2:F2A5-F2B0 5 in `level_moving` 
- BANK2:FFA3-FFAD 5  
- BANK3:FFA3-FFAD 5  
- BANK4:FFA3-FFAD 5  
- BANK6:8CA4-8CAB 5 in `objects_set_sprites` 
- BANK6:FF78-FF83 5  
- BANK6:FFA3-FFAD 5  
- BANK7:FFA3-FFAD 5 in `NMI` 
- BANK0:80F7-80FE 4  
- BANK0:95C0-95C4 4 in `obj_x_ahead_by_facing` 
- BANK0:A0D7-A0DF 4 in `play_sound_89` 
- BANK0:AB43-AB4D 4 in `play_sound_89` 
- BANK0:B154-B15C 4 in `play_sound_89` 
- BANK0:BF7F-BF88 4 in `revolution_hordhead_hit` 
- BANK0:C20D-C215 4 in `object_level7_fires` 
- BANK0:C6B1-C6BB 4 in `terra_electrofish_zap` 
- BANK0:CC4A-CC53 4 in `big_blag_and_electroball_sub` 
- BANK0:DAA0-DAA9 4 in `between_levels_screen_nmi` screen_off_and_reset, game_end
- BANK0:E38D-E395 4 in `enemy_aim_at_target` 
- BANK0:F2D0-F2D7 4 in `wind_blow_push_players` 
- BANK0:F7BA-F7C3 4 in `arctic_ice_slide_update` 
- BANK0:F7DC-F7E6 4 in `arctic_ice_slide_update` loc_0_F7E2
- BANK0:FBF2-FBF8 4  loc_0_FBF2
- BANK0:FC7C-FC84 4 in `stone_block_push_players` 
- BANK0:FD6D-FD76 4 in `object_large_snowball` 
- BANK0:FF8E-FF96 4 in `music_play_bank3` 
- BANK3:8DFD-8E04 4 in `order_pcm_82` order_pcm_82, loc_3000_8E01
- BANK5:BB2A-BB33 4 in `block_wall_push_left` loc_5000_BB2A
- BANK6:8D94-8D9B 4 in `write_obj_sprites` shocked_spr_pal
- BANK6:8DA0-8DA7 4 in `write_obj_sprites` 
- BANK6:FF8E-FF96 4  
- BANK0:8015-801D 3  
- BANK0:9573-957A 3 in `object_tall_walker` loc_0_9573
- BANK0:9723-9728 3 in `flyer_swoop_grab_carry` 
- BANK0:98B4-98B9 3 in `flyer_swoop_grab_carry` 
- BANK0:99EE-99F4 3 in `object_invader` 
- BANK0:9FB6-9FBD 3 in `level1_on_rope_` 
- BANK0:A4E3-A4E9 3 in `play_sound_89` loc_0_A4E3
- BANK0:A52A-A52F 3 in `play_sound_89` 
- BANK0:A5CC-A5D2 3 in `play_sound_89` 
- BANK0:AC55-AC5B 3 in `play_sound_89` 
- BANK0:BAB2-BAB7 3 in `object_saturn_toadtrap` 
- BANK0:BFA8-BFAE 3 in `revolution_hordhead_hit` 
- BANK0:C9D0-C9D4 3 in `object_vodovorot` loc_0_C9D0
- BANK0:CD36-CD3B 3 in `boss_landing_crush_player` 
- BANK0:DE10-DE18 3 in `anim_pick_up_enemy` 
- BANK0:DE54-DE5B 3 in `damage_linked_object` 
- BANK0:DEAA-DEAF 3 in `damage_linked_object` loc_0_DEAA
- BANK0:DF02-DF09 3 in `anim_create_obj_32` anim_create_obj_32
- BANK0:DFF8-DFFE 3 in `set_z_speed` 
- BANK0:E0B7-E0BD 3 in `gen_damage_effects` 
- BANK0:E25C-E263 3 in `psyko_pig_walk_update` 
- BANK0:ECE0-ECE7 3 in `object_giblet` 
- BANK0:EFF5-EFFC 3 in `object_slizen` 
- BANK0:F47F-F486 3 in `object_ball` loc_0_F47F
- BANK0:F4DB-F4E2 3 in `obj_ratbomb_sub?` loc_0_F4DB
- BANK0:F7AB-F7B2 3 in `arctic_ice_slide_update` 
- BANK0:FEC8-FECC 3 in `NMI_` 
- BANK0:FF7B-FF82 3 in `karnath_lair_bank3_f` 
- BANK2:F566-F56B 3 in `level_moving` 
- BANK3:8D56-8D5D 3 in `sub_3000_8D56` sub_3000_8D56
- BANK3:CEF3-CEFA 3 in `elevator_platform_move_x` 
- BANK6:801B-8023 3  
- BANK6:803C-8044 3  
- BANK6:91A5-91AB 3  
- BANK6:A146-A14B 3 in `starship_draw_tile_rows` 
- BANK6:ADC8-ADCD 3 in `face_sprite_talk_load` 
- BANK6:FF62-FF68 3  
- BANK6:FFF2-FFF9 3 in `RESET6` RESET6
- BANK0:8316-831B 2  loc_0_8316, loc_0_8319
- BANK0:8A42-8A45 2 in `vehicle_follow_rider` 
- BANK0:8A6B-8A6F 2 in `set_on_transport` 
- BANK0:9586-9587 2 in `object_tall_walker` 
- BANK0:96CB-96CE 2 in `flyer_wait_or_fly` 
- BANK0:9923-9927 2 in `flyer_swoop_grab_carry` loc_0_9923
- BANK0:9F76-9F7A 2  
- BANK0:9F84-9F88 2 in `player_taken_by_enemy` taken_by_flower
- BANK0:A293-A297 2 in `play_sound_89` 
- BANK0:A2F6-A2F9 2 in `play_sound_89` 
- BANK0:A3A6-A3AB 2 in `play_sound_89` 
- BANK0:A49A-A49E 2 in `play_sound_89` udar_s_propellera
- BANK0:A5A8-A5AB 2 in `play_sound_89` po_cvetky_na_verevke
- BANK0:A5F8-A5FC 2 in `play_sound_89` 
- BANK0:A64A-A64D 2 in `play_sound_89` power_punch
- BANK0:ACBE-ACC1 2 in `play_sound_89` 
- BANK0:B67A-B67E 2 in `play_sound_89` loc_0_B67A
- BANK0:B6D0-B6D3 2 in `play_sound_89` object_turbo_tunnel_obstacle_up
- BANK0:B91A-B91F 2  loc_0_B91A, obj_inc_to_X_by_
- BANK0:B9EE-B9F1 2 in `object_saturn_toadtrap` 
- BANK0:BB0A-BB0E 2 in `object_saturn_toadtrap` 
- BANK0:BCFB-BCFD 2 in `add_scores` 
- BANK0:BE1D-BE20 2 in `object_retro_blaster` loc_0_BE1D
- BANK0:C0BE-C0C2 2 in `object_inferno_race_electricity` loc_0_C0BE
- BANK0:C1BA-C1BE 2 in `object_level7_fires` 
- BANK0:C643-C647 2 in `object_utka` 
- BANK0:C701-C705 2 in `terra_electrofish_zap` 
- BANK0:CB94-CB99 2 in `object_electroball_phase2` 
- BANK0:CBDE-CBE3 2 in `sub_0_CBDE` sub_0_CBDE
- BANK0:CC28-CC2C 2 in `big_blag_and_electroball_sub` 
- BANK0:CD1D-CD21 2 in `boss_landing_crush_player` 
- BANK0:D142-D146 2 in `object_palka_v_stene` 
- BANK0:D4FF-D502 2 in `dark_queen_pick_turn` 
- BANK0:E40D-E410 2 in `enemy_flip_to_target_pig_chase` 
- BANK0:ED5A-ED5D 2 in `object_giblet` 
- BANK0:ED85-ED89 2 in `object_giblet` 
- BANK0:F007-F00B 2 in `object_slizen` 
- BANK0:F01E-F021 2 in `object_slizen` 
- BANK0:F162-F166 2 in `wind_blow_push_players` 
- BANK0:F642-F645 2 in `arctic_snowman_clamp_z_speed` 
- BANK0:F6D2-F6D7 2 in `object_snowman` 
- BANK0:F8DE-F8E1 2 in `obj_hitting_index_A` 
- BANK0:F8EB-F8EF 2 in `obj_hitting_index_A` 
- BANK0:FBA0-FBA3 2 in `projectile_hit_objects` 
- BANK0:FE1C-FE20 2 in `delete_object_except_checkp_and_DQ` 
- BANK0:FF71-FF76 2 in `read_anims_dat` 
- BANK2:F14E-F151 2 in `karnath_snake_move` 
- BANK2:F305-F308 2 in `level_moving` 
- BANK3:856D-856E 2 in `pcm_write_dac_sample` pcm_write_dac_sample
- BANK3:8E09-8E0C 2 in `order_pcm_82` loc_3000_8E09
- BANK3:FF77-FF7A 2  
- BANK5:8015-816A 2  level3_blk_map
- BANK5:BBD6-BBD9 2 in `sub_5000_BBD6` sub_5000_BBD6
- BANK5:FF50-FF55 2  loc_5000_FF50
- BANK5:FF5D-FF61 2  
- BANK6:8048-804D 2  
- BANK6:8051-8056 2  
- BANK6:9AC0-9AC3 2 in `Cont_screen_sprites?` 
- BANK6:9E8A-9E8F 2 in `starship_draw_tile_rows` 
- BANK6:A169-A16C 2 in `starship_draw_tile_rows` locret_6000_A169, loc_6000_A16A
- BANK6:FF50-FF55 2  
- BANK7:800C-8011 2  
- BANK0:802D-802F 1  
- BANK0:8308-8309 1 in `RESET_0` 
- BANK0:832E-832F 1 in `set_game_end` 
- BANK0:8769-876A 1  
- BANK0:884B-884D 1 in `objects_functions` 
- BANK0:8A30-8A32 1 in `vehicle_follow_rider` 
- BANK0:8D38-8D38 1 in `obj_cmp_and_get_X_dist` 
- BANK0:8F14-8F15 1 in `objects_add_Z?` 
- BANK0:9410-9412 1 in `drop_and_remove_stick` 
- BANK0:9566-9567 1 in `object_tall_walker` 
- BANK0:966A-966B 1 in `object_raven_large` 
- BANK0:96E3-96E4 1 in `flyer_wait_or_fly` 
- BANK0:9F9C-9F9E 1 in `level1_on_rope_` 
- BANK0:AA7B-AA7D 1 in `play_sound_89` 
- BANK0:AF45-AF47 1 in `play_sound_89` 
- BANK0:B520-B520 1 in `play_sound_89` locret_0_B520
- BANK0:BA24-BA25 1 in `object_saturn_toadtrap` 
- BANK0:BBAD-BBAF 1 in `object_electro_trap` 
- BANK0:BC22-BC22 1 in `object_raven_claw` 
- BANK0:BCC2-BCC2 1 in `powerup_float_up` locret_0_BCC2
- BANK0:BDC1-BDC2 1 in `object_retro_blaster` 
- BANK0:C2F9-C2FA 1 in `shesterenka_sub` 
- BANK0:C3CC-C3CE 1 in `object_shesterenka` 
- BANK0:C461-C463 1  loc_0_C461
- BANK0:C653-C655 1 in `object_utka` loc_0_C653
- BANK0:C915-C917 1 in `object_terra_tubes_xz` 
- BANK0:CB04-CB06 1 in `big_blag_face_target` loc_0_CB04
- BANK0:CD66-CD67 1 in `boss_landing_crush_player` 
- BANK0:D09F-D0A1 1  
- BANK0:D223-D225 1 in `object_swellcheeks` 
- BANK0:D395-D396 1 in `dark_queen_defeated_escape` 
- BANK0:D59D-D59F 1 in `between_levels_card_nmi` 
- BANK0:D5A3-D5A5 1 in `between_levels_card_nmi` loc_0_D5A3
- BANK0:D5B4-D5B6 1  loc_0_D5B4
- BANK0:D77D-D77F 1 in `clinger_orb_chase` 
- BANK0:D860-D862 1 in `meanwhile_screen_init` meanwhile_screen_init
- BANK0:DA52-DA54 1  loc_0_DA52
- BANK0:DC8B-DC8C 1 in `anim_damage_by_table` 
- BANK0:DE1F-DE21 1 in `anim_pick_up_enemy` 
- BANK0:E09E-E09F 1 in `gen_damage_effects` 
- BANK0:E183-E185 1 in `psyko_pig_held` psyko_pig_held
- BANK0:E1A4-E1A6 1  
- BANK0:E223-E225 1 in `object_Psyko_Pig` 
- BANK0:E314-E316 1 in `enemy_pick_random_target` 
- BANK0:E3EF-E3F1 1 in `enemy_flip_to_target_pig_chase` 
- BANK0:E4A9-E4AB 1 in `physics_ragnarok_bottom_edge` 
- BANK0:E4F1-E4F3 1 in `fade_out_wait_load_nmi` loc_0_E4F1
- BANK0:E700-E701 1 in `ragnarok_intro_ship_nmi` 
- BANK0:E88F-E891 1 in `object_level4_platform_mov_down` 
- BANK0:EC3F-EC40 1 in `object_dead_robo_manus_ili_begushaya_krisa` 
- BANK0:F0F9-F0FB 1 in `object_ventilyator` 
- BANK0:F48F-F491 1 in `object_ball` 
- BANK0:F91F-F920 1 in `obj_hitting_index_A` loc_0_F91F
- BANK0:FC10-FC11 1 in `damage_from_tbl_heavy` 
- BANK0:FE74-FE74 1 in `IRQ0` IRQ0
- BANK1:8009-800B 1  
- BANK1:FF65-FF65 1  locret_1000_FF65
- BANK2:801E-8020 1  
- BANK2:EF6C-EF6D 1 in `karnath_snake_update` 
- BANK2:F266-F268 1 in `level_moving` 
- BANK2:F73E-F740 1 in `camera_y_follow_players` 
- BANK2:F838-F83A 1 in `clinger_track_leading_player` 
- BANK2:FA29-FA2A 1 in `revolution_anim_prepare` 
- BANK2:FE2C-FE2D 1 in `update_players_chars_gfx` 
- BANK3:8006-8008 1  
- BANK3:8018-801A 1  
- BANK3:8021-8023 1  
- BANK3:8027-8029 1  
- BANK3:8036-8038 1  
- BANK3:804E-8050 1  
- BANK3:857E-857F 1 in `pcm_write_dac_sample` 
- BANK3:8795-8795 1 in `pcm_play_m1` 
- BANK3:CFAD-CFAE 1 in `restart_on_bikes` 
- BANK3:D1D2-D1D3 1 in `background_vs_sprites_pos` 
- BANK3:FF6E-FF70 1  
- BANK3:FF97-FF97 1  
- BANK4:FF71-FF71 1  locret_4000_FF71
- BANK5:800F-8011 1  
- BANK5:B2CA-B2CB 1 in `clinger_winger_xz` 
- BANK5:B46C-B46D 1 in `get_cfg_ptr_3d_levels` 
- BANK5:B49E-B49E 1 in `get_cfg_ptr_3d_levels` 
- BANK5:B7B2-B7B2 1 in `terra_tubes_blocks_code` locret_5000_B7B2
- BANK5:B8B2-B8B4 1 in `block_shapes_collide` 
- BANK5:B92A-B92C 1 in `block_shapes_collide` loc_5000_B92A
- BANK5:B977-B979 1 in `block_shapes_collide` 
- BANK5:BA82-BA83 1 in `block_wall_push_right` 
- BANK5:BB0B-BB0C 1 in `block_wall_push_left` 
- BANK5:BB51-BB53 1 in `block_wall_push_left` loc_5000_BB51
- BANK5:BCBB-BCBB 1  locret_5000_BCBB
- BANK5:FF3D-FF3D 1  locret_5000_FF3D
- BANK5:FF69-FF6B 1  loc_5000_FF69
- BANK6:8009-800B 1  
- BANK6:8030-8032 1  
- BANK6:85DE-85DE 1  locret_6000_85DE
- BANK6:87D3-87D4 1 in `rope_sprites` 
- BANK6:87F4-87F4 1 in `rope_sprites` locret_6000_87F4
- BANK6:887A-887C 1 in `electro_sprites` loc_6000_887A
- BANK6:898D-898F 1  loc_6000_898D
- BANK6:89FD-89FD 1 in `tall_walker_sprites` locret_6000_89FD
- BANK6:8B31-8B31 1 in `tongue_sprites` locret_6000_8B31
- BANK6:8B5C-8B5E 1 in `stick_wall_sprites?` 
- BANK6:8FAD-8FAE 1 in `ragnarok_boss_screen_exit` 
- BANK6:9D5F-9D60 1 in `Cont_screen_sprites?` 
- BANK6:9D75-9D77 1 in `Cont_screen_sprites?` loc_6000_9D75
- BANK6:9EEB-9EED 1 in `starship_draw_tile_rows` 
- BANK6:A6D4-A6D5 1 in `intro_credits_stop` 
- BANK6:A882-A882 1  
- BANK6:ADF5-ADF7 1 in `face_sprite_talk_load` loc_6000_ADF5
- BANK6:D775-D776 1 in `write_some_text_to_vram` 
- BANK6:D77F-D780 1 in `write_some_text_to_vram` 
- BANK6:D790-D791 1 in `write_some_text_to_vram` 
- BANK6:E5E7-E5E8 1 in `call_unpack_tiles_bank7` 
- BANK7:8076-8077 1 in `title_logo_scale_by_zoom` 
- BANK7:854D-854E 1 in `title_logo_spin_frame` 
- BANK7:8648-8649 1 in `title_logo_spin_frame` 
- BANK7:FF3F-FF3F 1 in `IRQ` IRQ
