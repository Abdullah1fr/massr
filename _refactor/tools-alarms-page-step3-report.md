tools split step 3: alarms-page — "من الجهاز" picker tools + stop ringing alarm

Checks that passed before writing:
- smoke test of all 14 tools + the shared picker helper in a sandbox (161 checks: picker card flow, custom sound for alarm and timer, stop ringing alarm, update / toggle / delete / self notes / task reminders, bad input, ambiguous names)
- the new names did not exist anywhere else in the code
- every tool file runs alone and defines exactly its own tool; the helper defines window.aiAskUserToPickFile
- legacy/js/031-aiAgentCore.js still parses, the 3 new names are in the "timer" group, keyword regex widened
- built index.html has all 19 tags in order, after app-actions.js and before files.js

Files:
- pages/more/ai-coach/tools/alarms-page/_shared/ask-user-to-pick-file.js?v=6f040fa4 (new)
- pages/more/ai-coach/tools/alarms-page/alarms/create_alarm.js?v=a46b3021
- pages/more/ai-coach/tools/alarms-page/alarms/list_alarms.js?v=5e8339a1
- pages/more/ai-coach/tools/alarms-page/alarms/delete_alarm.js?v=f3d063e7
- pages/more/ai-coach/tools/alarms-page/alarms/link_alarm_to_task.js?v=dc85a845
- pages/more/ai-coach/tools/alarms-page/alarms/update_alarm.js?v=0b227a92 (rewritten)
- pages/more/ai-coach/tools/alarms-page/alarms/toggle_alarm.js?v=53980a6d
- pages/more/ai-coach/tools/alarms-page/alarms/stop_ringing_alarm.js?v=5618e1f0 (new)
- pages/more/ai-coach/tools/alarms-page/alarms/pick_alarm_sound_file.js?v=94eb3c81 (new)
- pages/more/ai-coach/tools/alarms-page/self-notes/create_self_note.js?v=bbaf1145
- pages/more/ai-coach/tools/alarms-page/self-notes/list_self_notes.js?v=114dab3e
- pages/more/ai-coach/tools/alarms-page/self-notes/update_self_note.js?v=000a9d6b
- pages/more/ai-coach/tools/alarms-page/self-notes/delete_self_note.js?v=206a3adc
- pages/more/ai-coach/tools/alarms-page/self-notes/toggle_self_note.js?v=44c5d5dd
- pages/more/ai-coach/tools/alarms-page/task-reminders/set_task_reminder.js?v=089ade79
- pages/more/ai-coach/tools/alarms-page/task-reminders/list_task_reminders.js?v=5ccb6ff4
- pages/more/ai-coach/tools/alarms-page/timer-end-sound/set_timer_end_sound.js?v=3cb3c25e (rewritten)
- pages/more/ai-coach/tools/alarms-page/timer-end-sound/get_timer_end_sound.js?v=7602a034 (rewritten)
- pages/more/ai-coach/tools/alarms-page/timer-end-sound/pick_timer_end_sound_file.js?v=741ca747 (new)
- legacy/js/031-aiAgentCore.js?v=98e5c270

sw.js VERSION bumped to v90
