// Small, exact edits on the split files of THIS branch (safe to run twice).
// 1) Show the animated splash for first-time / logged-out visitors too (it used to be hidden when html has class onb-new).
// 2) Refresh the ?v= hashes in index.html and sw.js, and bump the service worker version, so the change is picked up.
import fs from 'node:fs';
import crypto from 'node:crypto';

let changed = false;
function edit(file, from, to) {
  const s = fs.readFileSync(file, 'utf8');
  const i = s.indexOf(from);
  if (i === -1) {
    if (to === '' || s.includes(to)) return; // already applied
    throw new Error('anchor not found in ' + file + ': ' + from.slice(0, 60));
  }
  if (i !== s.lastIndexOf(from)) throw new Error('anchor not unique in ' + file + ': ' + from.slice(0, 60));
  fs.writeFileSync(file, s.replace(from, () => to));
  changed = true;
}

// splash: JS no longer skips it for onb-new visitors (it still shows once per session)
edit('legacy/js/016-script-inline.js',
  "if (document.documentElement.classList.contains('onb-new') || sessionStorage.getItem('ws_seen') === '1') { el.remove(); return; }",
  "if (sessionStorage.getItem('ws_seen') === '1') { el.remove(); return; }");
// splash: CSS no longer hides it for onb-new visitors
edit('legacy/css/015-style-inline.css',
  '\n        html.onb-new #webSplashScreen{display:none!important}',
  '');

function rehash(file) {
  const s = fs.readFileSync(file, 'utf8');
  const out = s.replace(/(legacy\/(?:css|js)\/[^"'?\s]+)\?v=[0-9a-f]{8}/g, (m, p) => {
    if (!fs.existsSync(p)) return m;
    return p + '?v=' + crypto.createHash('sha256').update(fs.readFileSync(p, 'utf8')).digest('hex').slice(0, 8);
  });
  if (out !== s) { fs.writeFileSync(file, out); changed = true; }
}
rehash('index.html');
rehash('sw.js');

if (changed) {
  const sw = fs.readFileSync('sw.js', 'utf8');
  const m = /const VERSION = 'v(\d+)';/.exec(sw);
  if (!m) throw new Error('VERSION not found in sw.js');
  fs.writeFileSync('sw.js', sw.replace(m[0], () => `const VERSION = 'v${Number(m[1]) + 1}';`));
  console.log('edited; sw.js version bumped to v' + (Number(m[1]) + 1));
} else {
  console.log('nothing to change');
}
