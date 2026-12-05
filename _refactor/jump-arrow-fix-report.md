fix: the scroll-to-latest arrow (#aiJumpLatest) now shows only inside the AI coach chat

Cause: the button is appended to <body>; its "on" class was recomputed only on scroll events of #aiChatMessages, so leaving the chat while it was visible left it on screen.

Change (only legacy/js/044-aixJs.js):
- checkJump(): hides the arrow (and does not create it) whenever #aiChatMessages is not rendered
- jumpWatch(): 600ms re-check only while the arrow is visible, stops by itself when hidden
- window.switchTab wrapped: re-checks right after every page change

Checks that passed before writing:
- smoke test in a sandbox with a fake DOM (14 checks): shows when scrolled up in the chat, click scrolls to bottom, hidden after switchTab leaves, returns when coming back still scrolled up, watch hides it without switchTab, hidden near the bottom, never created while the chat is hidden, no error without the messages element or without switchTab
- code outside the replaced function is byte for byte the same; the whole file still parses
- built index.html contains legacy/js/044-aixJs.js?v=7f3762ae

sw.js VERSION bumped to v93
