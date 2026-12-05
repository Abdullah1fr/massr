// Smoke test for the shared "pick a file" dialog (pages/more/ai-coach/tools/app-control/6-more/notifications/_shared/ask-user-to-pick-file.js).
// Sandbox (vm) with a tiny DOM. Throws on the first failed check.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STUBS = `
var window = this;
var __dom = {}, __els = [], __toasts = [], __timers = [];
function showToast(m){ __toasts.push(m); }
var setTimeout = function(fn, ms){ __timers.push({ fn: fn, ms: ms }); return __timers.length; };
function __mk(tag){
  var e = { tagName: tag, style: {}, children: [], attrs: {}, clicked: false, removed: false,
    appendChild: function(c){ this.children.push(c); return c; },
    setAttribute: function(k, v){ this.attrs[k] = v; },
    remove: function(){ this.removed = true; if (this.id && __dom[this.id] === this) delete __dom[this.id]; },
    click: function(){ this.clicked = true; } };
  __els.push(e); return e;
}
var document = { getElementById: function(id){ return __dom[id] || null; }, createElement: __mk, body: { appendChild: function(c){ if (c.id) __dom[c.id] = c; return c; } } };
`;

export function runSmoke(baseDir) {
  let checks = 0;
  const ok = (cond, msg) => { checks++; if (!cond) throw new Error('smoke check failed (pick-card): ' + msg); };
  const ctx = vm.createContext({});
  vm.runInContext(STUBS, ctx);
  const ev = (code) => vm.runInContext(code, ctx);
  const file = path.join(baseDir, '_shared', 'ask-user-to-pick-file.js');
  ok(fs.existsSync(file), 'missing helper file');
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file, timeout: 5000 });
  const open = (opts) => { ev('__els.length = 0; __timers.length = 0'); return ev('window.aiAskUserToPickFile')(opts); };
  const input = () => ev('__els').filter((e) => e.tagName === 'input').pop();
  const button = (text) => ev('__els').filter((e) => e.tagName === 'button' && String(e.textContent).includes(text)).pop();
  const overlay = () => ev('__dom["aiPickFilePrompt"]');
  const choose = (f) => { const i = input(); i.files = f ? [f] : []; i.onchange(); };

  // opens a centered dialog over the page
  let got = null;
  ok(open({ message: 'اختار', onFile: (f) => { got = f.name; } }) === true, 'returns true');
  let o = overlay();
  ok(!!o && o.attrs.role === 'dialog' && o.attrs['aria-modal'] === 'true', 'overlay is an accessible dialog');
  ok(/position:fixed/.test(o.style.cssText) && /align-items:center/.test(o.style.cssText) && /justify-content:center/.test(o.style.cssText) && /z-index:99999/.test(o.style.cssText), 'overlay is fixed, centered, above the voice-call screen');
  ok(o.children.length === 1 && o.children[0].children.some((c) => c.textContent === 'اختار'), 'card shows the message');

  // the pick button opens the file picker (real tap) for audio by default
  ok(typeof button('اختار الملف').onclick === 'function', 'has a pick button');
  button('اختار الملف').onclick();
  ok(input().clicked === true && input().type === 'file' && input().accept === 'audio/*', 'tap opens the audio picker');

  // choosing a file closes the dialog and delivers the file
  choose({ name: 'a.mp3', size: 10 });
  ok(got === 'a.mp3' && o.removed === true && !overlay(), 'chosen file reaches onFile and the dialog closes');

  // cancel button, tap outside, tap inside the card
  got = null; open({ onFile: (f) => { got = f.name; } }); o = overlay();
  button('إلغاء').onclick();
  ok(o.removed === true && got === null, 'cancel closes and never calls onFile');
  open({ onFile: () => {} }); o = overlay();
  o.onclick({ target: o.children[0] });
  ok(o.removed === false && !!overlay(), 'tapping inside the card does not close it');
  o.onclick({ target: o });
  ok(o.removed === true && !overlay(), 'tapping outside the card closes it');

  // nothing chosen (picker dismissed)
  got = null; open({ onFile: (f) => { got = f; } }); o = overlay();
  choose(null);
  ok(o.removed === true && got === null, 'empty selection just closes');

  // custom accept + default message
  open({ accept: 'image/*' });
  ok(input().accept === 'image/*', 'custom accept is respected');
  ok(overlay().children[0].children[0].textContent === 'اختار الملف من جهازك', 'default message');

  // a new dialog replaces the old one
  open({}); const first = overlay(); open({});
  ok(first.removed === true && overlay() !== first, 'a new dialog replaces the old one');

  // onFile that throws must not break the page
  ev('__toasts.length = 0');
  open({ onFile: () => { throw new Error('boom'); } });
  choose({ name: 'x.mp3' });
  ok(ev('__toasts.length') === 1 && !overlay(), 'a failing onFile shows a toast and does not throw');

  // auto close after 2 minutes so a forgotten dialog never blocks the app
  open({}); o = overlay();
  const t = ev('__timers');
  ok(t.length === 1 && t[0].ms === 120000, 'auto-close timer is set to 2 minutes');
  t[0].fn();
  ok(o.removed === true && !overlay(), 'auto-close removes the dialog');
  return checks;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log('smoke ok, checks passed:', runSmoke(path.resolve(process.argv[2] || '.')));
}
