tools foundation (step 8): app-control / other-tools skeleton + alarms-page moved to app-control/6-more/notifications

Folders (each holds only an empty .gitkeep):
- pages/more/ai-coach/tools/app-control/1-settings
- pages/more/ai-coach/tools/app-control/2-tasks
- pages/more/ai-coach/tools/app-control/3-timer
- pages/more/ai-coach/tools/app-control/4-notes
- pages/more/ai-coach/tools/app-control/5-reports
- pages/more/ai-coach/tools/other-tools

Moved 21 files: pages/more/ai-coach/tools/alarms-page -> pages/more/ai-coach/tools/app-control/6-more/notifications (self-notes folder renamed reminders). Bodies are identical; only the path in the first-line comment changed.
- _shared/ask-user-to-pick-file.js -> _shared/ask-user-to-pick-file.js
- alarms/create_alarm.js -> alarms/create_alarm.js
- alarms/delete_alarm.js -> alarms/delete_alarm.js
- alarms/link_alarm_to_task.js -> alarms/link_alarm_to_task.js
- alarms/list_alarms.js -> alarms/list_alarms.js
- alarms/pick_alarm_sound_file.js -> alarms/pick_alarm_sound_file.js
- alarms/stop_ringing_alarm.js -> alarms/stop_ringing_alarm.js
- alarms/toggle_alarm.js -> alarms/toggle_alarm.js
- alarms/update_alarm.js -> alarms/update_alarm.js
- self-notes/create_self_note.js -> reminders/create_self_note.js
- self-notes/delete_self_note.js -> reminders/delete_self_note.js
- self-notes/list_self_notes.js -> reminders/list_self_notes.js
- self-notes/toggle_self_note.js -> reminders/toggle_self_note.js
- self-notes/update_self_note.js -> reminders/update_self_note.js
- sound-preview/preview_sounds.js -> sound-preview/preview_sounds.js
- sound-preview/stop_sound_preview.js -> sound-preview/stop_sound_preview.js
- task-reminders/list_task_reminders.js -> task-reminders/list_task_reminders.js
- task-reminders/set_task_reminder.js -> task-reminders/set_task_reminder.js
- timer-end-sound/get_timer_end_sound.js -> timer-end-sound/get_timer_end_sound.js
- timer-end-sound/pick_timer_end_sound_file.js -> timer-end-sound/pick_timer_end_sound_file.js
- timer-end-sound/set_timer_end_sound.js -> timer-end-sound/set_timer_end_sound.js

Checks that passed before writing: exact 21-file list, first line holds the path once, every new file parses, exactly one template tag and one APP_CODE entry per file, script tag order unchanged, smoke tests give the same number of checks before and after ({"a":161,"s":36,"p":18}).
Checks after writing: built index.html holds the 21 new urls and no old path, tools/ holds app-control and other-tools only, every empty folder holds just an empty .gitkeep.

PROJECT_MAP.md: no mention of the old path
sw.js VERSION bumped to v95

Moved files that still mention "alarms-page" in their body (left as is):
- none

Other files that still mention "alarms-page" (for reference):
- none
