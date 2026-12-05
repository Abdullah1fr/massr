chat footer UI (mobile): requests counter under the input card + cleaner jump arrow

Before: #aiRequestCounter was a pill floating 26px above the input card (024-aiPolish.css) over the last message, next to the arrow (12px above the card), overlapping it; its text rendered as "1500 / 1498" in RTL.

Changes:
- legacy/css/033-aiInchatCss.css: block "ui-chat-footer-fix" appended (mobile counter is a centred caption in the flow under the card and hidden while recording; arrow is a 38px glass circle with an SVG chevron). Desktop counter rules untouched.
- pages/more/ai-coach/chat/chat.js: counter text "الطلبات المتبقية: N من LIMIT"

Checks that passed before writing: chat.js still parses and only that one string changed; old CSS kept as is, new block has 5 balanced rules; both files have exactly one tag in the template and one APP_CODE entry; built index.html contains both new urls.

Other files that mention the counter or the arrow (for reference):
- coach/call.css : aiRequestCounter
- coach/call.css : aiJumpLatest
- legacy/css/024-aiPolish.css : aiRequestCounter
- legacy/css/024-aiPolish.css : الطلبات المتبقية
- legacy/css/025-desktop-ai-narrow.css : aiRequestCounter
- legacy/css/028-desktop-ai-titlebar.css : aiRequestCounter
- legacy/css/028-desktop-ai-titlebar.css : الطلبات المتبقية
- legacy/css/033-aiInchatCss.css : aiJumpLatest
- legacy/js/044-aixJs.js : aiJumpLatest
- pages/more/ai-coach/ai-coach.html : aiRequestCounter
- pages/more/ai-coach/chat/chat.js : aiRequestCounter
- pages/more/ai-coach/chat/chat.js : الطلبات المتبقية

sw.js VERSION bumped to v94
