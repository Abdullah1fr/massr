// Cuts the HTML of index.html into per-feature files and replaces them with include markers.
// index.html then becomes a generated file: node tools/build.mjs rebuilds it from src/index.template.html.
// Safety: nothing is written unless the rebuilt file equals the current index.html byte for byte.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const OUT = '_refactor';
const TEMPLATE = 'src/index.template.html';

// [first element id, last element id (same parent, later sibling or the same), target file]
const SPECS = [
  ['topHeaderBar', 'globalSearchWrap', 'core/shell/header.html'],
  ['section-tasks', 'section-tasks', 'pages/tasks/tasks.html'],
  ['section-timer', 'section-timer', 'pages/timer/timer.html'],
  ['section-notes', 'section-notes', 'pages/notes/notes.html'],
  ['section-analytics', 'section-analytics', 'pages/reports/reports.html'],
  ['section-quran', 'quranTajweedExplainOverlay', 'pages/more/quran/quran.html'],
  ['section-more', 'section-more', 'pages/more/more.html'],
  ['section-taskTable', 'taskTableCellMenu', 'pages/more/task-table/task-table.html'],
  ['section-weekgrid', 'section-weekgrid', 'pages/tasks/week-calendar/week-calendar.html'],
  ['section-exports', 'section-exports', 'pages/more/exports/exports.html'],
  ['section-alarms', 'section-alarms', 'pages/alarms/alarms.html'],
  ['section-matrix', 'section-matrix', 'pages/more/matrix/matrix.html'],
  ['section-ai-assistant', 'aiAttachSheetOverlay', 'pages/more/ai-coach/ai-coach.html'],
  ['quranPlayerBar', 'quranPlayerBar', 'pages/more/quran/player-bar.html'],
  ['bottomNav', 'bottomNav', 'core/shell/bottom-nav.html'],
  ['webSplashScreen', 'webSplashScreen', 'core/splash/splash.html'],
  ['appLockScreen', 'appLockScreen', 'pages/more/app-lock/app-lock.html'],
  ['quranPlayerSheetBackdrop', 'quranTafsirViewModal', 'pages/more/quran/sheets.html'],
  ['settingsModal', 'settingsModal', 'pages/more/settings/settings.html'],
  ['newTaskTableModal', 'newTaskTableModal', 'pages/more/task-table/new-table-modal.html'],
  ['dayDetailModal', 'dayDetailModal', 'pages/reports/day-detail/day-detail.html'],
  ['postponeModal', 'postponedTasksModal', 'pages/tasks/postpone/postpone.html'],
  ['dayPlannerModal', 'dayPlannerModal', 'pages/tasks/day-planner/day-planner.html'],
  ['smartPriorityModal', 'smartPriorityModal', 'pages/tasks/smart-priority/smart-priority.html'],
  ['reminderAlertModal', 'reminderChoiceModal', 'pages/tasks/reminders/reminders.html'],
  ['alarmEditModal', 'alarmRingingModal', 'pages/alarms/alarm-modals/alarm-modals.html'],
  ['dailyGoalModal', 'dailyGoalModal', 'pages/reports/daily-goal/daily-goal.html'],
  ['recoveryCodeModal', 'forgotPasswordModal', 'pages/more/account/password-recovery.html'],
  ['customRepeatModal', 'customRepeatModal', 'pages/tasks/repeat-picker/repeat-picker.html'],
  ['aiNameGateModal', 'aiNameGateModal', 'pages/more/ai-coach/name-gate/name-gate.html'],
  ['templateNameModal', 'templateNameModal', 'pages/tasks/templates/templates.html'],
  ['categoryModal', 'taskRepeatPickerModal', 'pages/tasks/pickers/pickers.html'],
  ['timerModal', 'timerModal', 'pages/timer/timer-modal/timer-modal.html'],
  ['mostImportantModal', 'mostImportantModal', 'pages/tasks/most-important/most-important.html'],
  ['pdfExportModal', 'multiExportModal', 'pages/notes/pdf-export/pdf-export.html'],
  ['pdfSizeModal', 'pdfSizeModal', 'core/pdf/pdf-size.html'],
  ['syncModal', 'syncModal', 'pages/more/device-sync/device-sync.html'],
  ['dlModal', 'dlModal', 'core/downloads/downloads.html'],
  ['imageMarkupModal', 'imageMarkupModal', 'pages/more/ai-coach/image-viewer/image-viewer.html'],
  ['pdfViewerModal', 'imagesToPdfPickInput', 'core/pdf/pdf-viewer.html'],
  ['addImageToNoteModal', 'addImageToNoteModal', 'pages/more/ai-coach/image-viewer/add-to-note.html'],
  ['gdriveBackupModal', 'gdriveBackupModal', 'pages/more/backup/google-drive/google-drive.html'],
];

const BUILD = `// Builds index.html from src/index.template.html by replacing each <!--@include path--> marker with that file.
// Run: node tools/build.mjs   (index.html is a GENERATED file: edit the files under pages/ and core/ instead)
import fs from 'node:fs';
const tpl = fs.readFileSync('src/index.template.html', 'utf8');
const out = tpl.replace(/<!--@include (.+?)-->/g, (m, p) => fs.readFileSync(p.trim(), 'utf8'));
fs.writeFileSync('index.html', out);
console.log('index.html built:', out.length, 'bytes');
`;

function main() {
  if (fs.existsSync(TEMPLATE)) { console.log('already applied, nothing to do'); return; }
  execSync('npm install --prefix /tmp/tools --no-audit --no-fund parse5@7.2.1', { stdio: 'inherit' });
  const parse5 = createRequire('/tmp/tools/')('parse5');
  const html = fs.readFileSync('index.html', 'utf8');
  if (html.includes('<!--@include')) throw new Error('index.html already contains include markers');
  const doc = parse5.parse(html, { sourceCodeLocationInfo: true });

  const byId = new Map(); const dups = [];
  (function walk(n, parent) {
    if (n.tagName) {
      const id = ((n.attrs || []).find((a) => a.name === 'id') || {}).value;
      if (id) { if (byId.has(id)) dups.push(id); else byId.set(id, { node: n, parent }); }
    }
    for (const c of n.childNodes || []) walk(c, n);
  })(doc, null);

  const isWs = (n) => n.nodeName === '#text' && /^\s*$/.test(n.value);
  const ranges = [];
  for (const [first, last, file] of SPECS) {
    const a = byId.get(first), b = byId.get(last);
    if (!a || !b) throw new Error(`id not found: ${!a ? first : last}`);
    if (dups.includes(first) || dups.includes(last)) throw new Error(`duplicate id: ${first} / ${last}`);
    if (a.parent !== b.parent) throw new Error(`${first} and ${last} are not siblings`);
    const sibs = a.parent.childNodes;
    const i = sibs.indexOf(a.node), j = sibs.indexOf(b.node);
    if (i > j) throw new Error(`${last} comes before ${first}`);
    // absorb comments directly above the first element
    let startNode = a.node;
    for (let k = i - 1; k >= 0; k--) {
      const s = sibs[k];
      if (isWs(s)) continue;
      if (s.nodeName === '#comment') { startNode = s; continue; }
      break;
    }
    let start = startNode.sourceCodeLocation.startOffset;
    const ls = html.lastIndexOf('\n', start - 1) + 1;
    if (/^[ \t]*$/.test(html.slice(ls, start))) start = ls;
    const end = b.node.sourceCodeLocation.endOffset;
    ranges.push({ first, last, file, start, end });
  }
  ranges.sort((x, y) => x.start - y.start);
  for (let k = 1; k < ranges.length; k++) if (ranges[k].start < ranges[k - 1].end) throw new Error(`ranges overlap: ${ranges[k - 1].file} / ${ranges[k].file}`);
  if (new Set(ranges.map((r) => r.file)).size !== ranges.length) throw new Error('duplicate target file');

  // template + include files
  let tpl = '', last = 0;
  const parts = [];
  for (const r of ranges) {
    tpl += html.slice(last, r.start) + `<!--@include ${r.file}-->`;
    parts.push({ file: r.file, text: html.slice(r.start, r.end) });
    last = r.end;
  }
  tpl += html.slice(last);

  // verify: rebuild from the pieces equals the original
  const rebuilt = tpl.replace(/<!--@include (.+?)-->/g, (m, p) => parts.find((x) => x.file === p.trim()).text);
  if (rebuilt !== html) throw new Error('rebuild does not equal the original index.html');

  for (const p of parts) { fs.mkdirSync(path.dirname(p.file), { recursive: true }); fs.writeFileSync(p.file, p.text); }
  fs.mkdirSync('src', { recursive: true });
  fs.writeFileSync(TEMPLATE, tpl);
  fs.writeFileSync('tools/build.mjs', BUILD);
  execSync('node tools/build.mjs', { stdio: 'inherit' });
  if (fs.readFileSync('index.html', 'utf8') !== html) throw new Error('build output differs from the original index.html');

  // project map
  let map = fs.existsSync('PROJECT_MAP.md') ? fs.readFileSync('PROJECT_MAP.md', 'utf8') : '';
  map += '\n## ملفات HTML\n\nملف index.html بقى بيتبني تلقائيًا من src/index.template.html + ملفات HTML دي (بسكربت tools/build.mjs). عدّل في الملفات دي مش في index.html، وبعدين شغّل: node tools/build.mjs\n\n| الملف | الحجم (KB) |\n|---|---|\n';
  for (const p of parts) map += `| ${p.file} | ${(p.text.length / 1024).toFixed(1)} |\n`;
  fs.writeFileSync('PROJECT_MAP.md', map);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/html-split-report.md`, `html pieces: ${parts.length}\ntemplate: ${(tpl.length / 1024).toFixed(1)} KB (was ${(html.length / 1024).toFixed(1)} KB)\nverified: rebuilt index.html == original, byte for byte\n` + parts.map((p) => `- ${p.file} ${(p.text.length / 1024).toFixed(1)} KB`).join('\n') + '\n');
  console.log('html split into', parts.length, 'files');
}

try {
  main();
} catch (e) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/error-html-split.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
}
