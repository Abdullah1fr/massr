// Splits the main app script (legacy/js/017-script-inline.js) into one file per feature, in the SAME order.
// Safety: nothing is written unless (a) the pieces glued back together equal the original byte for byte
// and (b) every piece is a complete, valid script on its own.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const OUT = '_refactor';
const SRC_FILE = 'legacy/js/017-script-inline.js';

// [first line of the piece, target file]. Each piece runs until the next entry starts.
const PLAN = [
  [1, 'core/state/state.js'],
  [182, 'pages/more/ai-coach/core/ai-core.js'],
  [602, 'core/daily/daily-reset.js'],
  [688, 'core/boot/boot.js'],
  [858, 'core/reliability/exact-alarms.js'],
  [936, 'core/shortcuts/home-shortcuts.js'],
  [1158, 'core/navigation/navigation.js'],
  [1349, 'pages/tasks/tasks.js'],
  [1464, 'pages/tasks/smart-priority/smart-priority.js'],
  [1825, 'pages/tasks/week-calendar/week-calendar.js'],
  [1925, 'pages/tasks/day-planner/day-planner.js'],
  [2323, 'pages/tasks/templates/templates.js'],
  [2461, 'pages/tasks/subtasks/subtasks.js'],
  [2765, 'pages/tasks/reminders/reminders.js'],
  [2988, 'pages/tasks/export-pdf/export-pdf.js'],
  [3165, 'pages/alarms/sound-preview/sound-preview.js'],
  [3263, 'pages/alarms/alarms.js'],
  [3746, 'pages/alarms/self-notes/self-notes.js'],
  [3973, 'pages/alarms/audio-unlock/audio-unlock.js'],
  [4068, 'pages/tasks/most-important/most-important.js'],
  [4134, 'pages/timer/timer.js'],
  [4326, 'pages/timer/end-sound/end-sound.js'],
  [4660, 'pages/timer/ambient-sound/ambient-sound.js'],
  [4834, 'pages/reports/badges/badges.js'],
  [4957, 'core/pdf/pdf-viewer.js'],
  [5117, 'pages/reports/stats/stats.js'],
  [5299, 'pages/reports/quran-reports/quran-reports.js'],
  [5839, 'pages/reports/tour/tour.js'],
  [6088, 'pages/reports/chart-toggle/chart-toggle.js'],
  [6164, 'pages/reports/levels/levels.js'],
  [6322, 'core/pdf/pdf-size.js'],
  [6660, 'pages/notes/formatting/formatting.js'],
  [7249, 'pages/notes/pdf-export/pdf-export.js'],
  [7972, 'core/search/global-search.js'],
  [8121, 'pages/tasks/pickers/pickers.js'],
  [8446, 'pages/reports/heatmap/heatmap.js'],
  [8619, 'pages/reports/productivity-report/productivity-report.js'],
  [8842, 'pages/more/backup/local-backup/local-backup.js'],
  [9051, 'pages/more/device-sync/device-sync.js'],
  [9464, 'pages/more/app-lock/app-lock.js'],
  [10180, 'pages/more/backup/google-drive/google-drive.js'],
  [10445, 'pages/more/notifications/notifications.js'],
  [10676, 'pages/more/appearance/appearance.js'],
  [11248, 'pages/more/account/account.js'],
  [11516, 'pages/more/ai-coach/keys/keys.js'],
  [11739, 'pages/more/ai-coach/chat/chat.js'],
  [12430, 'pages/more/ai-coach/history/history.js'],
  [12761, 'pages/more/ai-coach/actions/nav-and-flags.js'],
  [12990, 'pages/more/ai-coach/web-search/web-search.js'],
  [13621, 'pages/more/ai-coach/media-player/media-player.js'],
  [13864, 'pages/more/ai-coach/actions/app-actions.js'],
  [15724, 'pages/more/ai-coach/actions/tool-declarations.js'],
  [15790, 'pages/more/ai-coach/files/files.js'],
  [16310, 'pages/more/ai-coach/image-viewer/image-viewer.js'],
  [16825, 'pages/more/ai-coach/uploads/uploads.js'],
  [17276, 'pages/more/ai-coach/voice-input/voice-input.js'],
  [18005, 'pages/more/ai-coach/engine/engine.js'],
  [18719, 'pages/more/ai-coach/voice-call/voice-call.js'],
  [19502, 'pages/more/task-table/task-table.js'],
  [20324, 'pages/more/quran/listen-download/reciters.js'],
  [20786, 'pages/more/quran/listen-download/downloads.js'],
  [21231, 'pages/more/quran/bookmarks/bookmarks.js'],
  [21267, 'pages/more/quran/search/search.js'],
  [21737, 'pages/more/quran/home-and-list/home-and-list.js'],
  [22159, 'pages/more/quran/tajweed/render.js'],
  [23494, 'pages/more/quran/reader/tools.js'],
  [24144, 'pages/more/quran/audio/playback.js'],
  [24610, 'pages/more/quran/fonts/fonts.js'],
  [24905, 'pages/more/quran/tafsir/tafsir.js'],
  [25676, 'pages/more/quran/tafsir-audio/tafsir-audio.js'],
  [26674, 'pages/more/quran/tajweed/settings-and-explain.js'],
  [27889, 'pages/more/quran/audio/player-bar.js'],
];

const sha8 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
const kb = (n) => (n / 1024).toFixed(1);

function main() {
  const html0 = fs.readFileSync('index.html', 'utf8');
  const TAG = /<script src="legacy\/js\/017-script-inline\.js\?v=[0-9a-f]{8}"><\/script>/g;
  const found = html0.match(TAG) || [];
  if (found.length === 0 && !fs.existsSync(SRC_FILE)) { console.log('already applied, nothing to do'); return; }
  if (found.length !== 1) throw new Error('expected exactly one 017 script tag in index.html, found ' + found.length);

  execSync('npm install --prefix /tmp/acorn --no-audit --no-fund acorn@8.14.0', { stdio: 'inherit' });
  const acorn = createRequire('/tmp/acorn/')('acorn');
  const src = fs.readFileSync(SRC_FILE, 'utf8');

  const comments = [];
  const ast = acorn.parse(src, {
    ecmaVersion: 'latest', sourceType: 'script', locations: true, allowReturnOutsideFunction: true,
    onComment: (block, text, start, end, sl, el) => comments.push({ start, end, line: sl.line, endLine: el.line, text }),
  });
  const stmts = ast.body;

  // candidate cut points = the gap before each top-level statement (starts at the gap's first comment)
  const gaps = new Map();
  let j = 0;
  for (const c of comments) {
    while (j < stmts.length && stmts[j].end <= c.start) j++;
    if (j < stmts.length && stmts[j].start <= c.start) continue;
    if (!gaps.has(j)) gaps.set(j, []);
    gaps.get(j).push(c);
  }
  const cands = stmts.map((s, i) => {
    const cs = gaps.get(i) || [];
    return { offset: cs.length ? cs[0].start : s.start, cs, stmtLine: s.loc.start.line, i };
  });
  const clean = (t) => t.replace(/[=\-\u2500\u2501#*~]{3,}/g, ' ').replace(/\s+/g, ' ').trim();

  const pieces = [];
  PLAN.forEach(([line, file], k) => {
    if (k === 0) { pieces.push({ file, offset: 0, line: 1, title: clean((gaps.get(0) || []).map((c) => c.text).join(' ')) }); return; }
    const hit = cands.find((c) => c.cs.some((x) => line >= x.line && line <= x.endLine)) || cands.find((c) => c.stmtLine === line);
    if (!hit) {
      const near = cands.filter((c) => Math.abs(c.stmtLine - line) < 12).map((c) => `stmt@${c.stmtLine}${c.cs.length ? ' comments@' + c.cs.map((x) => x.line).join('/') : ''}`);
      throw new Error(`no cut point for line ${line} (${file}); nearby: ${near.join(', ')}`);
    }
    const title = clean(hit.cs.map((c) => c.text).join(' '));
    pieces.push({ file, offset: hit.offset, line, title });
  });
  for (let k = 1; k < pieces.length; k++) if (pieces[k].offset <= pieces[k - 1].offset) throw new Error('cut points out of order at ' + pieces[k].file);
  pieces.forEach((p, k) => { p.end = k + 1 < pieces.length ? pieces[k + 1].offset : src.length; p.body = src.slice(p.offset, p.end); });

  // (a) glued back together == original
  if (pieces.map((p) => p.body).join('') !== src) throw new Error('pieces do not rebuild the original script');
  // (b) each piece is a complete script on its own
  for (const p of pieces) {
    try { acorn.parse(p.body, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true }); }
    catch (e) { throw new Error(`piece ${p.file} (from line ${p.line}) is not a complete script: ${e.message}`); }
  }
  // unique target files
  if (new Set(pieces.map((p) => p.file)).size !== pieces.length) throw new Error('duplicate target file in PLAN');

  // write
  const urls = [];
  for (const p of pieces) {
    const desc = (p.title || '').replace(/\*\//g, '* /').slice(0, 110);
    const header = `/* ${p.file}${desc ? ' — ' + desc : ''} */\n`;
    const content = header + p.body;
    fs.mkdirSync(path.dirname(p.file), { recursive: true });
    fs.writeFileSync(p.file, content);
    p.url = `${p.file}?v=${sha8(content)}`;
    p.size = content.length;
    urls.push(p.url);
  }
  // index.html: one script tag per piece, same order
  const newTags = urls.map((u) => `<script src="${u}"></script>`).join('\n');
  fs.writeFileSync('index.html', html0.replace(TAG, () => newTags));
  // sw.js: precache the new files instead of the old one, bump version
  let sw = fs.readFileSync('sw.js', 'utf8');
  const m = /const APP_CODE = (\[[\s\S]*?\]);/.exec(sw);
  if (!m) throw new Error('APP_CODE not found in sw.js');
  const arr = JSON.parse(m[1]);
  const at = arr.findIndex((x) => x.startsWith('legacy/js/017-script-inline.js'));
  if (at === -1) throw new Error('017 entry not found in APP_CODE');
  arr.splice(at, 1, ...urls);
  sw = sw.replace(m[0], () => 'const APP_CODE = ' + JSON.stringify(arr, null, 1) + ';');
  const v = /const VERSION = 'v(\d+)';/.exec(sw);
  sw = sw.replace(v[0], () => `const VERSION = 'v${Number(v[1]) + 1}';`);
  fs.writeFileSync('sw.js', sw);
  fs.rmSync(SRC_FILE);

  // project map
  const L = ['# خريطة المشروع (PROJECT_MAP)', '', 'كل ملف JS هنا جزء من التطبيق الأصلي، مقسوم بحسب الميزة وبنفس ترتيب التحميل الأصلي (الترتيب مهم، ما تغيّرهوش من index.html).', '',
    'لتعديل ميزة: افتح ملفها من الجدول. الملفات بتتحمّل بالترتيب نفسه الموجود في index.html.', '', '| الملف | الحجم (KB) | بيعمل إيه |', '|---|---|---|'];
  for (const p of pieces) L.push(`| ${p.file} | ${kb(p.size)} | ${(p.title || '').slice(0, 90)} |`);
  fs.writeFileSync('PROJECT_MAP.md', L.join('\n') + '\n');
  fs.writeFileSync(`${OUT}/split-report.md`, L.join('\n') + `\n\nverified: pieces rebuild the original (${src.length} bytes) and each piece parses on its own\n`);
  console.log('split into', pieces.length, 'files');
}

try {
  main();
} catch (e) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/error-split.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
}
