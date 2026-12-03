# Phase 1b report (staging, nothing applied)

VERIFY (rebuild == original index.html, byte for byte, plus syntax check of extracted JS): OK
original: 7708.9 KB, staged index.html: 2087.3 KB
extracted blocks: 44, kept inline: 39

## Data moved out of the main script
- QURAN_OFFLINE_DATA: 714.8 KB -> legacy/js/data/quran-offline-data.js (original line 28256, indent 4)
  - context before: ضع "القراءة من غير نت" // يشتغل فورًا من غير أي طلب شبكة. المصدر: نفس بيانات القرآن اللي جهزها المستخدم (بدون صوت). 
  - context after:  // نقاط بداية كل جزء (رقم السورة:رقم الآية) — بيانات ثابتة معروفة const QURAN_JUZ_STARTS = [ [1,1],[2,1

## Extracted (document order)
| file | lines in index.html | size | id | refs to id |
|---|---|---|---|---|
| legacy/js/001-aiGatewayShim.js | 32-172 | 9.9 KB | aiGatewayShim | 0 |
| legacy/css/002-style-inline.css | 184-2791 | 101.3 KB |  |  |
| legacy/css/003-style-inline.css | 2794-2829 | 3.1 KB |  |  |
| legacy/css/004-style-inline.css | 2832-2880 | 6.0 KB |  |  |
| legacy/css/005-style-inline.css | 2884-2977 | 12.1 KB |  |  |
| legacy/css/006-style-inline.css | 2980-4234 | 307.8 KB |  |  |
| legacy/css/007-tw-mark-fonts.css | 4235-4260 | 989.0 KB | tw-mark-fonts | 0 |
| legacy/css/008-desktop-shell.css | 4261-4392 | 11.3 KB | desktop-shell | 0 |
| legacy/css/009-aiCoachIconStyle.css | 4393-4438 | 147.1 KB | aiCoachIconStyle | 0 |
| legacy/css/010-desktop-fluid.css | 4439-4513 | 5.1 KB | desktop-fluid | 0 |
| legacy/css/011-desktop-quran.css | 4514-4582 | 4.7 KB | desktop-quran | 0 |
| legacy/css/012-desktop-app.css | 4583-4624 | 2.8 KB | desktop-app | 0 |
| legacy/css/013-desktop-quran2.css | 4625-4651 | 1.6 KB | desktop-quran2 | 0 |
| legacy/css/014-aixCss.css | 4652-4694 | 3.9 KB | aixCss | 0 |
| legacy/css/015-style-inline.css | 4701-4713 | 1.6 KB |  |  |
| legacy/js/016-script-inline.js | 4737-4862 | 9.6 KB |  |  |
| legacy/js/017-script-inline.js | 7784-36219 | 2676.4 KB |  |  |
| legacy/js/018-webPushSchedule.js | 36220-36388 | 11.3 KB | webPushSchedule | 0 |
| legacy/css/019-aiShellStyle.css | 36458-36503 | 5.1 KB | aiShellStyle | 0 |
| legacy/css/020-aiShellStyle2.css | 36504-36537 | 3.2 KB | aiShellStyle2 | 0 |
| legacy/js/021-aiShellScript.js | 36538-36697 | 23.9 KB | aiShellScript | 0 |
| legacy/js/022-aiPowerTools.js | 36698-36860 | 28.9 KB | aiPowerTools | 1 |
| legacy/js/023-aiPower2.js | 36861-37319 | 96.5 KB | aiPower2 | 1 |
| legacy/css/024-aiPolish.css | 37321-37332 | 1.1 KB | aiPolish | 0 |
| legacy/css/025-desktop-ai-narrow.css | 37333-37357 | 2.0 KB | desktop-ai-narrow | 0 |
| legacy/css/026-desktop-ai-narrow2.css | 37358-37386 | 1.7 KB | desktop-ai-narrow2 | 0 |
| legacy/js/027-desktop-ai-narrow2-js.js | 37387-37416 | 1.3 KB | desktop-ai-narrow2-js | 0 |
| legacy/css/028-desktop-ai-titlebar.css | 37417-37435 | 1.4 KB | desktop-ai-titlebar | 0 |
| legacy/js/029-desktop-theme-sync.js | 37452-37475 | 1.3 KB | desktop-theme-sync | 0 |
| legacy/js/030-aiTools30.js | 37476-38426 | 72.5 KB | aiTools30 | 1 |
| legacy/js/031-aiAgentCore.js | 38427-38549 | 13.1 KB | aiAgentCore | 1 |
| legacy/js/032-appModulesRegistry.js | 38550-38563 | 1.0 KB | appModulesRegistry | 0 |
| legacy/css/033-aiInchatCss.css | 38566-38588 | 2.9 KB | aiInchatCss | 0 |
| legacy/js/034-socialGuardScript.js | 38600-38644 | 2.6 KB | socialGuardScript | 0 |
| legacy/js/035-deviceLinkScript.js | 38645-39660 | 63.4 KB | deviceLinkScript | 0 |
| legacy/css/036-proStyle.css | 39661-39705 | 4.5 KB | proStyle | 0 |
| legacy/css/037-amStyle.css | 39706-39795 | 9.1 KB | amStyle | 0 |
| legacy/js/038-amScript.js | 39796-40030 | 19.9 KB | amScript | 0 |
| legacy/css/039-v7Style.css | 40031-40079 | 4.8 KB | v7Style | 0 |
| legacy/js/040-v7Script.js | 40080-40276 | 10.9 KB | v7Script | 0 |
| legacy/js/041-aiDictScript.js | 40277-40514 | 12.5 KB | aiDictScript | 0 |
| legacy/js/042-aiReadAloudScript.js | 40525-40634 | 5.4 KB | aiReadAloudScript | 0 |
| legacy/js/043-acctRestoreScript.js | 40635-40836 | 11.4 KB | acctRestoreScript | 0 |
| legacy/js/044-aixJs.js | 40856-41314 | 40.6 KB | aixJs | 0 |

## Kept inline
- line 6: script 0.7 KB  -> small (< 1 KB), kept inline
- line 13: style 0.1 KB id=devMin -> small (< 1 KB), kept inline (refs: 0)
- line 30: script 0.1 KB  -> external src
- line 31: script 0.1 KB  -> external src
- line 4715: script 1.0 KB  -> small (< 1 KB), kept inline
- line 7769: script 0.1 KB  -> external src
- line 7770: script 0.1 KB  -> external src
- line 7771: script 0.1 KB  -> external src
- line 7772: script 0.1 KB  -> external src
- line 7775: script 0.2 KB  -> external src
- line 7777: script 0.1 KB  -> external src
- line 7778: script 0.1 KB  -> external src
- line 7779: script 0.2 KB  -> external src
- line 36389: script 480.2 KB id=embPdfJs -> type=text/plain (refs: 1)
- line 36417: script 1267.6 KB id=embPdfWorker -> type=text/plain (refs: 1)
- line 36445: script 95.4 KB id=embJSZip -> type=text/plain (refs: 1)
    - SZip' && !window.JSZip) { const e = document.getElementById('embJSZip'); if (e) { const sc = document.createElement('script'); sc.textContent = e.textContent; d
- line 37436: style 0.2 KB id=desktop-ai-rtl -> small (< 1 KB), kept inline (refs: 0)
- line 37442: style 0.4 KB id=desktop-ai-rtl2 -> small (< 1 KB), kept inline (refs: 0)
- line 37449: style 0.1 KB id=ai-thinking-lock -> small (< 1 KB), kept inline (refs: 0)
- line 38564: script 0.2 KB  -> small (< 1 KB), kept inline
- line 38565: script 0.1 KB  -> external src
- line 38589: script 0.1 KB  -> external src
- line 38590: script 0.1 KB  -> external src
- line 38591: script 0.0 KB  -> external src
- line 38592: script 0.0 KB  -> external src
- line 38593: script 0.0 KB  -> external src
- line 38594: script 0.1 KB  -> external src
- line 38595: script 0.1 KB  -> external src
- line 38596: script 0.0 KB  -> external src
- line 38597: script 0.1 KB  -> external src
- line 38598: script 0.1 KB  -> external src
- line 38599: script 0.1 KB  -> external src
- line 40515: style 0.6 KB id=aiBatchFixCss -> small (< 1 KB), kept inline (refs: 0)
- line 40837: script 0.8 KB id=aiUserKeysAuthHook -> small (< 1 KB), kept inline (refs: 0)
- line 41316: script 0.1 KB  -> external src
- line 41317: script 0.1 KB  -> external src
- line 41318: script 0.1 KB  -> external src
- line 41319: script 0.1 KB  -> external src
- line 41320: script 0.1 KB  -> external src

## Sample references for extracted blocks that have an id
- aiPowerTools (1):
    - ردّتش. استنى دقيقة وجرّب تاني.')} } }catch(e){console.error('aiPowerTools',e)} })(); </script> <script id="aiPower2"> (function(){ try{ const AA=APP_ACTIONS,DE
- aiPower2 (1):
    - p)}catch(e){}}return r};a.__w=1}); }catch(e){console.error('aiPower2',e)} })(); </script> <style id="aiPolish"> /* عداد الطلبات المتبقية: شريحة صغيرة فوق خانة
- aiTools30 (1):
    - un(a)}catch(e){return aiFail(e)}}); }catch(e){console.error('aiTools30 init failed',e)} })(); </script> <script id="aiAgentCore"> (function(){ try{ // =========
- aiAgentCore (1):
    - ame).filter(n=>!mapped.has(n))}; }catch(e){try{console.warn('aiAgentCore failed',e)}catch(_){}} })(); </script> <script id="appModulesRegistry"> /* سجل الأقسام

## Function names declared more than once in index.html (cleanup phase input): 20
- sync: 3
- onDown: 3
- onMove: 3
- onUp: 3
- switchTab: 2
- hexToHsl: 2
- hslToHex: 2
- collect: 2
- render: 2
- setStatus: 2
- page: 2
- draw: 2
- toast: 2
- hash: 2
- saveState: 2
- push: 2
- start: 2
- stop: 2
- boot: 2
- go: 2
