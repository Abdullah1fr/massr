// Builds index.html from src/index.template.html by replacing each <!--@include path--> marker with that file.
// Run: node tools/build.mjs   (index.html is a GENERATED file: edit the files under pages/ and core/ instead)
import fs from 'node:fs';
const tpl = fs.readFileSync('src/index.template.html', 'utf8');
const out = tpl.replace(/<!--@include (.+?)-->/g, (m, p) => fs.readFileSync(p.trim(), 'utf8'));
fs.writeFileSync('index.html', out);
console.log('index.html built:', out.length, 'bytes');
