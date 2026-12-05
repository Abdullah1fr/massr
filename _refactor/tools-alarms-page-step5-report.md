tools split step 5: alarms-page — UX polish (sound preview strip + wait-for-finish, centered file dialog)

Checks that passed before writing:
- smoke tests in a sandbox (215 checks): the 14 older tools + helper, preview_sounds / stop_sound_preview (waits and reports finished, on-screen strip text, stop button, stop tool, replaced run, background mode for long lists, no DOM), the pick dialog (centered, tap outside, cancel, auto-close, failing callback)
- the 18 untouched tool files are byte for byte the same; every file runs alone and defines exactly its own tool
- built index.html has all 21 tags in order, after app-actions.js and before files.js

Files:
- pages/more/ai-coach/tools/alarms-page/_shared/ask-user-to-pick-file.js?v=098915ff (changed)
- pages/more/ai-coach/tools/alarms-page/sound-preview/preview_sounds.js?v=17f8ca24 (changed)
- pages/more/ai-coach/tools/alarms-page/sound-preview/stop_sound_preview.js?v=23493d35 (changed)

sw.js VERSION bumped to v92
