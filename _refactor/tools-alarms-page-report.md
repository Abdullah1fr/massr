tools split step 2: alarms-page (one folder for the alerts page, a sub-folder per section)

Checks that passed before writing:
- smoke test of the 11 new tools in a sandbox (115 checks: create / list / update / toggle / delete flows, bad input, ambiguous names)
- no new tool name existed anywhere else in the code
- the 4 moved alarm tools: body identical to before, only the path in the first comment line changed
- every tool file runs alone and defines exactly its own tool (description, parameters, handler)
- legacy/js/031-aiAgentCore.js still parses, all new names are in the "timer" group (read-only ones also in READ)
- built index.html has all 15 tool tags in order, after app-actions.js and before files.js, and no reference to the old tools/alarms folder

Files:
- pages/more/ai-coach/tools/alarms-page/alarms/create_alarm.js?v=a46b3021 (moved)
- pages/more/ai-coach/tools/alarms-page/alarms/list_alarms.js?v=5e8339a1 (moved)
- pages/more/ai-coach/tools/alarms-page/alarms/delete_alarm.js?v=f3d063e7 (moved)
- pages/more/ai-coach/tools/alarms-page/alarms/link_alarm_to_task.js?v=dc85a845 (moved)
- pages/more/ai-coach/tools/alarms-page/alarms/update_alarm.js?v=e3b5528e (new)
- pages/more/ai-coach/tools/alarms-page/alarms/toggle_alarm.js?v=53980a6d (new)
- pages/more/ai-coach/tools/alarms-page/self-notes/create_self_note.js?v=bbaf1145 (new)
- pages/more/ai-coach/tools/alarms-page/self-notes/list_self_notes.js?v=114dab3e (new)
- pages/more/ai-coach/tools/alarms-page/self-notes/update_self_note.js?v=000a9d6b (new)
- pages/more/ai-coach/tools/alarms-page/self-notes/delete_self_note.js?v=206a3adc (new)
- pages/more/ai-coach/tools/alarms-page/self-notes/toggle_self_note.js?v=44c5d5dd (new)
- pages/more/ai-coach/tools/alarms-page/task-reminders/set_task_reminder.js?v=089ade79 (new)
- pages/more/ai-coach/tools/alarms-page/task-reminders/list_task_reminders.js?v=5ccb6ff4 (new)
- pages/more/ai-coach/tools/alarms-page/timer-end-sound/set_timer_end_sound.js?v=21c034ea (new)
- pages/more/ai-coach/tools/alarms-page/timer-end-sound/get_timer_end_sound.js?v=b3794581 (new)
- legacy/js/031-aiAgentCore.js?v=372495c5

sw.js VERSION bumped to v89
