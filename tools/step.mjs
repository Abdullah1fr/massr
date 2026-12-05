// Pilot of the AI-coach tools split: moves the 4 alarm tools out of actions/app-actions.js into ONE FILE PER TOOL
// under pages/more/ai-coach/tools/alarms/. Each tool's source is copied character-for-character
// (APP_ACTIONS.<name> = <the same object literal>;). Nothing is committed unless every check below passes
// (a failing check exits with code 1, so the workflow stops before commit and deploy).
// Also: adds the script tags right after app-actions.js in src/index.template.html, refreshes ?v= hashes there and in sw.js
// (APP_CODE), bumps the service worker version, rebuilds index.html (node tools/build.mjs).
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const OUT = '_refactor';
const SRC = 'pages/more/ai-coach/actions/app-actions.js';
const DIR = 'pages/more/ai-coach/tools/alarms';
const TOOLS = ['create_alarm', 'list_alarms', 'delete_alarm', 'link_alarm_to_task'];

const sha8 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
const skipWs = (s, i) => { while (i < s.length && /\s/.test(s[i])) i++; return i; };
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

function actionsProps(acorn, code) {
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script' });
  const decls = ast.body.filter((n) => n.type === 'VariableDeclaration' && n.declarations.some((d) => d.id.type === 'Identifier' && d.id.name === 'APP_ACTIONS'));
  if (decls.length !== 1 || decls[0].declarations.length !== 1) throw new Error('expected exactly one "const APP_ACTIONS" declaration');
  const obj = decls[0].declarations[0].init;
  if (!obj || obj.type !== 'ObjectExpression') throw new Error('APP_ACTIONS is not an object literal');
  const props = obj.properties.map((p) => {
    if (p.type !== 'Property' || p.computed || p.kind !== 'init') throw new Error('unsupported entry in APP_ACTIONS at offset ' + p.start + ' (' + p.type + ')');
    const name = p.key.type === 'Identifier' ? p.key.name : String(p.key.value);
    return { name, node: p, text: code.slice(p.start, p.end) };
  });
  return { ast, decl: decls[0], obj, props };
}

function main() {
  const exists = TOOLS.map((t) => fs.existsSync(`${DIR}/${t}.js`));
  if (exists.every(Boolean)) { console.log('already applied, nothing to do'); return; }
  if (exists.some(Boolean)) throw new Error('partial state: only some alarm tool files exist');

  execSync('npm install --prefix /tmp/tools --no-audit --no-fund acorn@8.14.0', { stdio: 'inherit' });
  const acorn = createRequire('/tmp/tools/')('acorn');

  const code = fs.readFileSync(SRC, 'utf8');
  const A = actionsProps(acorn, code);
  const names = A.props.map((p) => p.name);

  // 1) locate the tools: each must appear exactly once as a plain `name: { ... }` property
  const idxs = TOOLS.map((t) => {
    const hit = names.map((n, i) => (n === t ? i : -1)).filter((i) => i !== -1);
    if (hit.length !== 1) throw new Error(`tool ${t} found ${hit.length} times in ${SRC} (expected 1)`);
    const p = A.props[hit[0]].node;
    if (p.method || p.shorthand || p.value.type !== 'ObjectExpression') throw new Error(`tool ${t} is not a plain object-literal property`);
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(t)) throw new Error('bad tool name ' + t);
    return hit[0];
  });

  // 2) removal ranges (property + its trailing comma + the comment gap in front of it, which moves with the tool)
  const ranges = idxs.map((i) => {
    const p = A.props[i].node;
    let a;
    if (i === 0) a = A.obj.start + 1;
    else {
      const prev = A.props[i - 1].node;
      const j = skipWs(code, prev.end);
      if (code[j] !== ',') throw new Error('expected a comma after property ' + A.props[i - 1].name);
      a = j + 1;
    }
    const j2 = skipWs(code, p.end);
    const b = code[j2] === ',' ? j2 + 1 : p.end;
    const gap = code.slice(a, p.start);
    if (stripComments(gap).trim() !== '') throw new Error('unexpected code between properties in front of ' + A.props[i].name);
    return { i, a, b, gap: gap.trim(), p };
  });
  const sorted = [...ranges].sort((x, y) => x.a - y.a);
  for (let k = 0; k + 1 < sorted.length; k++) if (sorted[k].b > sorted[k + 1].a) throw new Error('overlapping removal ranges');

  let next = code;
  [...ranges].sort((x, y) => y.a - x.a).forEach((r) => { next = next.slice(0, r.a) + next.slice(r.b); });

  // 3) the new app-actions.js must equal the old one minus exactly these tools
  const B = actionsProps(acorn, next);
  const keep = A.props.filter((_, i) => !idxs.includes(i));
  if (B.props.length !== keep.length || B.props.some((p, k) => p.name !== keep[k].name || p.text !== keep[k].text)) throw new Error('remaining APP_ACTIONS properties differ from the original');
  const outside = (ast, c, decl) => JSON.stringify(ast.body.filter((n) => n !== decl).map((n) => c.slice(n.start, n.end)));
  if (outside(A.ast, code, A.decl) !== outside(B.ast, next, B.decl)) throw new Error('code outside the APP_ACTIONS literal changed');

  // 4) one file per tool + execution check (the file runs alone and yields the same definition as the original literal)
  const files = {};
  const urls = {};
  for (const r of ranges) {
    const name = A.props[r.i].name;
    const valueSrc = code.slice(r.p.value.start, r.p.value.end);
    const lead = r.gap ? r.gap + '\n' : '';
    const body = `/* ${DIR}/${name}.js — أداة المدرب «${name}»: نفس الكود بالحرف، اتنقلت من actions/app-actions.js لملف لوحدها */\n${lead}APP_ACTIONS.${name} = ${valueSrc};\n`;
    files[name] = { path: `${DIR}/${name}.js`, body };
    acorn.parse(body, { ecmaVersion: 'latest', sourceType: 'script' });
    const orig = vm.runInContext('(' + valueSrc + ')', vm.createContext({}), { timeout: 5000 });
    const ctx = vm.createContext({});
    vm.runInContext('var APP_ACTIONS = {};', ctx);
    vm.runInContext(body, ctx, { timeout: 5000 });
    const got = vm.runInContext('APP_ACTIONS', ctx)[name];
    if (!got || typeof got.handler !== 'function') throw new Error(name + ': handler missing after load');
    if (JSON.stringify(Object.keys(orig)) !== JSON.stringify(Object.keys(got))) throw new Error(name + ': keys differ');
    if (orig.description !== got.description) throw new Error(name + ': description differs');
    if (JSON.stringify(orig.parameters) !== JSON.stringify(got.parameters)) throw new Error(name + ': parameters differ');
    if (String(orig.handler) !== String(got.handler)) throw new Error(name + ': handler source differs');
    urls[name] = `${files[name].path}?v=${sha8(body)}`;
  }
  const appUrl = `${SRC}?v=${sha8(next)}`;

  // 5) template: new tags right after app-actions.js (before files.js, which builds AI_TOOLS_DECLARATION from Object.keys(APP_ACTIONS))
  let tpl = fs.readFileSync('src/index.template.html', 'utf8');
  if (tpl.includes(DIR + '/')) throw new Error('template already references the tools folder');
  const tagRe = /<script\b[^>]*\bsrc="pages\/more\/ai-coach\/actions\/app-actions\.js(?:\?v=[0-9a-f]+)?"[^>]*><\/script>/g;
  const hits = tpl.match(tagRe) || [];
  if (hits.length !== 1) throw new Error(`expected one app-actions.js script tag in the template, found ${hits.length}`);
  const oldTag = hits[0];
  const withSrc = (u) => oldTag.replace(/\bsrc="[^"]*"/, () => `src="${u}"`);
  tpl = tpl.replace(oldTag, () => [withSrc(appUrl), ...TOOLS.map((t) => withSrc(urls[t]))].join('\n'));

  // 6) service worker precache list
  let sw = fs.readFileSync('sw.js', 'utf8');
  const m = /const APP_CODE = (\[[\s\S]*?\]);/.exec(sw);
  if (!m) throw new Error('APP_CODE not found in sw.js');
  const arr = JSON.parse(m[1]);
  if (arr.some((x) => x.startsWith(DIR + '/'))) throw new Error('sw.js already lists the tools folder');
  const at = arr.map((x, i) => (x.startsWith(SRC) ? i : -1)).filter((i) => i !== -1);
  if (at.length !== 1) throw new Error(`expected one APP_CODE entry for ${SRC}, found ${at.length}`);
  arr[at[0]] = appUrl;
  arr.splice(at[0] + 1, 0, ...TOOLS.map((t) => urls[t]));

  // everything verified: write
  fs.mkdirSync(DIR, { recursive: true });
  for (const t of TOOLS) fs.writeFileSync(files[t].path, files[t].body);
  fs.writeFileSync(SRC, next);
  fs.writeFileSync('src/index.template.html', tpl);
  execSync('node tools/build.mjs', { stdio: 'inherit' });
  const built = fs.readFileSync('index.html', 'utf8');
  for (const u of [appUrl, ...Object.values(urls)]) if (!built.includes(u)) throw new Error('missing from built index.html: ' + u);
  const iDecl = built.indexOf('pages/more/ai-coach/files/files.js');
  if (!(built.indexOf(appUrl) < built.indexOf(urls[TOOLS[0]]) && built.indexOf(urls[TOOLS[TOOLS.length - 1]]) < iDecl)) throw new Error('script tag order is wrong in the built index.html');

  sw = sw.replace(m[0], () => 'const APP_CODE = ' + JSON.stringify(arr, null, 1) + ';');
  const v = /const VERSION = 'v(\d+)';/.exec(sw);
  if (!v) throw new Error('VERSION not found in sw.js');
  sw = sw.replace(v[0], () => `const VERSION = 'v${Number(v[1]) + 1}';`);
  fs.writeFileSync('sw.js', sw);

  const newOrder = [...keep.map((p) => p.name), ...TOOLS];
  const moved = TOOLS.map((t) => `${t}: ${names.indexOf(t) + 1} → ${newOrder.indexOf(t) + 1}`).join(', ');
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/tools-split-alarms-report.md`,
    `tools split (pilot: alarms)\n\n` +
    `Checks that passed before writing:\n` +
    `- each of the ${TOOLS.length} tools found exactly once in ${SRC} as a plain object-literal property\n` +
    `- new ${SRC} parses, and its remaining ${keep.length} properties are identical (source text) to the original ones\n` +
    `- code outside the APP_ACTIONS literal is unchanged\n` +
    `- each new tool file parses, runs alone, and gives the same description, parameters and handler source as the original\n` +
    `- built index.html contains the new tags, in order, before files.js\n\n` +
    `Files:\n${TOOLS.map((t) => `- ${urls[t]} (${files[t].body.length} chars)`).join('\n')}\n- ${appUrl}\n\n` +
    `Position in Object.keys(APP_ACTIONS) (before → after): ${moved}. The ${TOOLS.length} tools now register right after the other app-actions tools instead of in the middle of them.\n` +
    `sw.js VERSION bumped to v${Number(v[1]) + 1}\n`);
  console.log('alarms split applied:', Object.values(urls).join(', '));
}

try {
  main();
} catch (e) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/error-tools-split.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
}
