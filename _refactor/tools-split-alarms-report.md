tools split (pilot: alarms)

Checks that passed before writing:
- each of the 4 tools found exactly once in pages/more/ai-coach/actions/app-actions.js as a plain object-literal property
- new pages/more/ai-coach/actions/app-actions.js parses, and its remaining 72 properties are identical (source text) to the original ones
- code outside the APP_ACTIONS literal is unchanged
- each new tool file parses, runs alone, and gives the same description, parameters and handler source as the original
- built index.html contains the new tags, in order, before files.js

Files:
- pages/more/ai-coach/tools/alarms/create_alarm.js?v=3ca0ca72 (4358 chars)
- pages/more/ai-coach/tools/alarms/list_alarms.js?v=18971803 (859 chars)
- pages/more/ai-coach/tools/alarms/delete_alarm.js?v=276fe0f7 (1189 chars)
- pages/more/ai-coach/tools/alarms/link_alarm_to_task.js?v=6f7422bc (1458 chars)
- pages/more/ai-coach/actions/app-actions.js?v=a9ef39dc

Position in Object.keys(APP_ACTIONS) (before → after): create_alarm: 61 → 73, list_alarms: 62 → 74, delete_alarm: 63 → 75, link_alarm_to_task: 64 → 76. The 4 tools now register right after the other app-actions tools instead of in the middle of them.
sw.js VERSION bumped to v88
