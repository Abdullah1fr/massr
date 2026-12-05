// Step 6 — fix: the "scroll to latest message" arrow (#aiJumpLatest) stayed on screen after leaving the AI coach page.
// Cause (legacy/js/044-aixJs.js): the button lives on <body>, and its "on" class was only recomputed on scroll events of #aiChatMessages,
// so when the user left the chat while the arrow was visible, nothing ever hid it.
// Fix (same file, nothing else touched):
//  - checkJump() hides the arrow whenever the chat is not rendered (and never creates it in that case)
//  - while the arrow is visible a 600ms watch re-checks (stops by itself once the arrow is hidden), so any way of leaving the chat hides it
//  - switchTab() is wrapped to re-check at once, so it disappears in the same moment the page changes
// Then: new ?v= hash in src/index.template.html and APP_CODE in sw.js (+ VERSION+1), index.html rebuilt.
// Nothing is written unless every check passes (a failing check exits with code 1, so the workflow stops before commit and deploy).
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const OUT = '_refactor';
const FILE = 'legacy/js/044-aixJs.js';
const sha8 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
const must = (cond, msg) => { if (!cond) throw new Error(msg); };

const NEW_FN = `function checkJump() {
    var m = document.getElementById('aiChatMessages');
    // الشات مش ظاهر (المستخدم في أي صفحة تانية): السهم يختفي ومايظهرش برا شات المدرب
    if (!m || m.offsetParent === null) { if (jb) jb.classList.remove('on'); jumpWatch(false); return; }
    var far = m.scrollHeight - m.scrollTop - m.clientHeight > 320;
    var jbb = ensureJump(), row = document.querySelector('.ai-chat-input-row');
    if (row) jbb.style.bottom = Math.round(window.innerHeight - row.getBoundingClientRect().top + 12) + 'px';
    jbb.classList.toggle('on', !!far);
    jumpWatch(!!far);
  }
  // طول ما السهم ظاهر بنراجع كل 600ms (بيتقفل لوحده لو الشات اتقفل بأي طريقة)، ولما يختفي المراجعة بتقف
  var jbT = 0;
  function jumpWatch(on) {
    if (on && !jbT) jbT = setInterval(checkJump, 600);
    else if (!on && jbT) { clearInterval(jbT); jbT = 0; }
  }
  `;
const SCROLL = "document.addEventListener('scroll', function (e) { if (e.target && e.target.id === 'aiChatMessages') checkJump(); }, true);";
const ADD = `
  // أول ما المستخدم يغيّر الصفحة السهم يتقفل في نفس اللحظة
  var _swTab = window.switchTab;
  if (typeof _swTab === 'function') window.switchTab = function () { var r = _swTab.apply(this, arguments); setTimeout(checkJump, 0); return r; };`;

// ---------- smoke test: the jump-arrow IIFE alone, with a tiny fake DOM ----------
function mkEl(tag) {
  const cls = new Set(); const h = {};
  return {
    tag, style: {}, attrs: {},
    classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle(c, on) { if (on === undefined) on = !cls.has(c); if (on) cls.add(c); else cls.delete(c); return on; } },
    setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(t, f) { h[t] = f; }, fire(t) { if (h[t]) h[t](); }
  };
}
function world(src, opts = {}) {
  const body = [], listeners = {}, ints = new Map(), timeouts = []; let nid = 1; let switched = 0;
  const m = { scrollHeight: 2000, scrollTop: 0, clientHeight: 600, offsetParent: {}, scrolledTo: null, scrollTo(o) { this.scrolledTo = o; } };
  const row = { getBoundingClientRect: () => ({ top: 700 }) };
  const W = { missingMessages: false };
  const sandbox = {
    document: {
      getElementById: (id) => (id === 'aiChatMessages' && !W.missingMessages ? m : null),
      querySelector: (s) => (s === '.ai-chat-input-row' ? row : null),
      createElement: (tag) => mkEl(tag),
      body: { appendChild: (el) => body.push(el) },
      addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); }
    },
    innerHeight: 800,
    setInterval: (fn) => { ints.set(nid, fn); return nid++; },
    clearInterval: (id) => { ints.delete(id); },
    setTimeout: (fn) => { timeouts.push(fn); return 0; }
  };
  sandbox.window = sandbox;
  if (!opts.noSwitch) sandbox.switchTab = function () { switched++; return 'ok'; };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { timeout: 5000 });
  return {
    m, body, ints, sandbox, W,
    scroll: (id = 'aiChatMessages') => (listeners.scroll || []).forEach((f) => f({ target: { id } })),
    flush: () => { while (timeouts.length) timeouts.shift()(); },
    isOn: () => !!(body[0] && body[0].classList.contains('on')),
    tick: () => [...ints.values()].forEach((f) => f()),
    switched: () => switched
  };
}
function runSmoke(newContent) {
  const starts = [...newContent.matchAll(/\(function \(\) \{\s*var _h = window\.handleAILiveServerMessage;/g)];
  must(starts.length >= 1, 'jump-arrow IIFE not found for the smoke test');
  const src = newContent.slice(starts[starts.length - 1].index);
  let n = 0; const ok = (c, msg) => { must(c, 'smoke: ' + msg); n++; };

  let w = world(src);
  ok(w.body.length === 0, 'no button before any scroll');
  w.scroll('some-other-list'); ok(w.body.length === 0, 'scroll of another element is ignored');
  w.scroll();
  ok(w.body.length === 1 && w.body[0].id === 'aiJumpLatest' && w.isOn(), 'arrow shows when scrolled far up inside the chat');
  ok(w.ints.size === 1, 'watch runs while the arrow is visible');
  ok(w.body[0].style.bottom === '112px', 'arrow sits above the input row');
  w.body[0].fire('click'); ok(!!w.m.scrolledTo && w.m.scrolledTo.top === 2000, 'click scrolls the chat to the bottom');
  // leaving through switchTab
  w.m.offsetParent = null;
  ok(w.sandbox.switchTab('tasks') === 'ok' && w.switched() === 1, 'switchTab still runs the original and returns its result');
  w.flush();
  ok(!w.isOn() && w.ints.size === 0, 'arrow hidden right after switchTab leaves the chat, watch stopped');
  // coming back while still scrolled up
  w.m.offsetParent = {}; w.sandbox.switchTab('ai-assistant'); w.flush();
  ok(w.isOn() && w.ints.size === 1, 'arrow is back when the chat is shown again and still scrolled up');
  // leaving by some other way (no switchTab call): the watch hides it
  w.m.offsetParent = null; w.tick();
  ok(!w.isOn() && w.ints.size === 0, 'watch hides the arrow even when switchTab is not used');
  // near the bottom: hidden
  w.m.offsetParent = {}; w.m.scrollTop = 1500; w.scroll();
  ok(!w.isOn() && w.ints.size === 0, 'arrow hidden when the chat is near its last message');
  // chat not rendered from the start: the button is never even created
  w = world(src); w.m.offsetParent = null; w.scroll();
  ok(w.body.length === 0 && w.ints.size === 0, 'no button created while the chat is not visible');
  // no messages element at all / no switchTab at all: nothing throws
  w = world(src); w.W.missingMessages = true; w.scroll(); w.sandbox.switchTab('x'); w.flush();
  ok(w.body.length === 0, 'no button and no error without the messages element');
  w = world(src, { noSwitch: true }); w.scroll();
  ok(w.isOn() && w.sandbox.switchTab === undefined, 'works when switchTab does not exist');
  return n;
}

async function main() {
  must(fs.existsSync(FILE), 'missing ' + FILE);
  const old = fs.readFileSync(FILE, 'utf8');
  if (old.includes('jumpWatch')) { console.log('already applied, nothing to do'); return; }

  const i1 = old.indexOf('function checkJump() {');
  must(i1 !== -1 && i1 === old.lastIndexOf('function checkJump() {'), 'checkJump() not found exactly once');
  const i2 = old.indexOf(SCROLL);
  must(i2 > i1 && i2 === old.lastIndexOf(SCROLL), 'scroll listener of the arrow not found exactly once after checkJump()');
  const oldFn = old.slice(i1, i2);
  must(oldFn.includes('var far = m.scrollHeight - m.scrollTop - m.clientHeight > 320') && oldFn.includes("jbb.classList.toggle('on', !!far)") && oldFn.length < 700, 'unexpected old checkJump body');
  const end2 = i2 + SCROLL.length;
  const next = old.slice(0, i1) + NEW_FN + old.slice(i2, end2) + ADD + old.slice(end2);
  must(next.length === old.length - oldFn.length + NEW_FN.length + ADD.length, 'length mismatch after replacing');
  must(next.startsWith(old.slice(0, i1)) && next.endsWith(old.slice(end2)), 'code outside the replaced part changed');
  new vm.Script(next, { filename: FILE }); // whole file still parses
  const checks = runSmoke(next);

  const url = `${FILE}?v=${sha8(next)}`;
  must(fs.existsSync('src/index.template.html'), 'src/index.template.html missing');
  let tpl = fs.readFileSync('src/index.template.html', 'utf8');
  const tagRe = /(<script\b[^>]*\bsrc=")legacy\/js\/044-aixJs\.js(?:\?v=[0-9a-f]+)?(")/g;
  must([...tpl.matchAll(tagRe)].length === 1, 'expected exactly one script tag for 044-aixJs.js in the template');
  tpl = tpl.replace(tagRe, (m0, a, b) => `${a}${url}${b}`);

  let sw = fs.readFileSync('sw.js', 'utf8');
  const m = /const APP_CODE = (\[[\s\S]*?\]);/.exec(sw);
  must(!!m, 'APP_CODE not found in sw.js');
  const arr = JSON.parse(m[1]);
  const idx = arr.map((x, i) => (String(x).split('?')[0] === FILE ? i : -1)).filter((i) => i !== -1);
  must(idx.length === 1, 'expected exactly one APP_CODE entry for ' + FILE + ', found ' + idx.length);
  arr[idx[0]] = url;

  // everything verified: write
  fs.writeFileSync(FILE, next);
  fs.writeFileSync('src/index.template.html', tpl);
  execSync('node tools/build.mjs', { stdio: 'inherit' });
  const built = fs.readFileSync('index.html', 'utf8');
  must(built.includes(url), 'new script url missing from built index.html');
  sw = sw.replace(m[0], () => 'const APP_CODE = ' + JSON.stringify(arr, null, 1) + ';');
  const v = /const VERSION = 'v(\d+)';/.exec(sw);
  must(!!v, 'VERSION not found in sw.js');
  sw = sw.replace(v[0], () => `const VERSION = 'v${Number(v[1]) + 1}';`);
  fs.writeFileSync('sw.js', sw);

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/jump-arrow-fix-report.md`,
    `fix: the scroll-to-latest arrow (#aiJumpLatest) now shows only inside the AI coach chat\n\n` +
    `Cause: the button is appended to <body>; its \"on\" class was recomputed only on scroll events of #aiChatMessages, so leaving the chat while it was visible left it on screen.\n\n` +
    `Change (only ${FILE}):\n` +
    `- checkJump(): hides the arrow (and does not create it) whenever #aiChatMessages is not rendered\n` +
    `- jumpWatch(): 600ms re-check only while the arrow is visible, stops by itself when hidden\n` +
    `- window.switchTab wrapped: re-checks right after every page change\n\n` +
    `Checks that passed before writing:\n` +
    `- smoke test in a sandbox with a fake DOM (${checks} checks): shows when scrolled up in the chat, click scrolls to bottom, hidden after switchTab leaves, returns when coming back still scrolled up, watch hides it without switchTab, hidden near the bottom, never created while the chat is hidden, no error without the messages element or without switchTab\n` +
    `- code outside the replaced function is byte for byte the same; the whole file still parses\n` +
    `- built index.html contains ${url}\n\n` +
    `sw.js VERSION bumped to v${Number(v[1]) + 1}\n`);
  console.log('jump arrow fix applied:', url);
}

main().catch((e) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/error-tools-split.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
});
