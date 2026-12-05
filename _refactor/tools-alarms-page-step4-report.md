tools split step 4: alarms-page — preview_sounds / stop_sound_preview

Checks that passed before writing:
- smoke tests in a sandbox (185 checks): the 14 existing tools + shared helper, and the new sound-preview tools (all sounds in order in one call, explicit order, custom file, stop in the middle, new run replaces the old one, bad input, gap clamp, list cap)
- the new names did not exist anywhere else in the code
- set_timer_end_sound patched at one exact anchor (preview description only)
- legacy/js/031-aiAgentCore.js still parses, the 2 new names are in the "timer" group
- built index.html has all 21 tags in order, after app-actions.js and before files.js

Files:
- pages/more/ai-coach/tools/alarms-page/timer-end-sound/set_timer_end_sound.js?v=2eddf10f (patched)
- pages/more/ai-coach/tools/alarms-page/sound-preview/preview_sounds.js?v=da97c4f2 (new)
- pages/more/ai-coach/tools/alarms-page/sound-preview/stop_sound_preview.js?v=7f41ecea (new)
- legacy/js/031-aiAgentCore.js?v=637d6631

sw.js VERSION bumped to v91
