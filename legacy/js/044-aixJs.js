
/* AIX-RICH-BEGIN: عارض الشات الغني. Markdown + جداول + معادلات (KaTeX) + رسوم بيانية + رسم دوال + mermaid + SVG + كود. الرسوم مكتوبة من غير مكتبات. KaTeX وmermaid بيتحمّلوا من cdnjs أول مرة بس عند الحاجة، ولو الشبكة وقعت بيتعرض النص الخام. */
var AIX = { cache: {}, libs: {}, pend: {}, bad: {}, n: 0 };
var AIX_COL = ['#4fa3ff', '#ff7a59', '#3ecf8e', '#f5c542', '#b07cff', '#ff5d8f', '#2ec4d6', '#9aa5b1'];
function aixEsc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function aixLoadScript(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.async = true; s.onload = res; s.onerror = function () { rej(new Error('load')); }; document.head.appendChild(s); }); }
function aixLib(name) {
  if (AIX.libs[name]) return AIX.libs[name];
  var p;
  if (name === 'katex') {
    if (!document.getElementById('aixKatexCss')) { var l = document.createElement('link'); l.id = 'aixKatexCss'; l.rel = 'stylesheet'; l.href = 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css'; document.head.appendChild(l); }
    p = window.katex ? Promise.resolve() : aixLoadScript('https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js');
  } else {
    p = window.mermaid ? Promise.resolve() : aixLoadScript('https://cdnjs.cloudflare.com/ajax/libs/mermaid/10.9.1/mermaid.min.js');
  }
  AIX.libs[name] = p.catch(function (e) { delete AIX.libs[name]; throw e; });
  return AIX.libs[name];
}
function aixDark() { try { var c = (getComputedStyle(document.body).backgroundColor.match(/\d+/g) || [255, 255, 255]).map(Number); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) < 128; } catch (e) { return false; } }

/* ---------- inline ---------- */
function aixInline(t, keep) {
  var s = aixEsc(t);
  s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, function (m, a, u) { return keep('<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + a + '</a>'); });
  s = s.replace(/(https?:\/\/[^\s<>"'\u0000]+)/g, function (url) { var c = url.replace(/(?:[.,;:!?)\]]|&quot;|&gt;|&lt;)+$/, ''), tr = url.slice(c.length); return keep('<a href="' + c + '" target="_blank" rel="noopener noreferrer">' + c + '</a>') + tr; });
  s = s.replace(/\*\*(?=\S)([^\n]*?\S)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^\w])__(?=\S)([^\n]*?\S)__(?!\w)/g, '$1<strong>$2</strong>');
  s = s.replace(/(^|[^*\w])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?!\*)/g, '$1<em>$2</em>');
  s = s.replace(/(^|[^\w_])_(?=[^\s_])([^_\n]*?[^\s_])_(?![\w_])/g, '$1<em>$2</em>');
  s = s.replace(/~~(?=\S)([^\n]*?\S)~~/g, '<del>$1</del>');
  return s;
}

/* ---------- blocks ---------- */
var AIX_SEP = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
var AIX_LI = /^\s*([-*+]|\d+[.)])\s+/;
function aixSplitRow(line) {
  var t = line.trim(); if (t.charAt(0) === '|') t = t.slice(1);
  if (t.length && t.charAt(t.length - 1) === '|' && t.charAt(t.length - 2) !== '\\') t = t.slice(0, -1);
  return t.split(/(?<!\\)\|/).map(function (c) { return c.trim().replace(/\\\|/g, '|'); });
}
function aixTable(head, al, rows, keep) {
  var n = head.length, h = '<div class="aix-table aix-nobar' + (rows.length > 14 ? ' aix-tall' : '') + '"><div class="aix-tools"><span class="aix-cnt">' + rows.length + ' صف</span><button type="button" data-aix="copytable">نسخ الجدول</button><button type="button" data-aix="csv">CSV</button></div><div class="aix-scroll"><table><thead><tr>';
  head.forEach(function (c, k) { h += '<th' + (al[k] ? ' style="text-align:' + al[k] + '"' : '') + '>' + aixInline(c, keep) + '</th>'; });
  h += '</tr></thead><tbody>';
  rows.forEach(function (r) { h += '<tr>'; for (var k = 0; k < n; k++) h += '<td' + (al[k] ? ' style="text-align:' + al[k] + '"' : '') + '>' + aixInline(r[k] == null ? '' : r[k], keep) + '</td>'; h += '</tr>'; });
  return h + '</tbody></table></div></div>';
}
function aixList(items, keep) {
  var html = '', stack = [];
  items.forEach(function (it) {
    while (stack.length && it.ind < stack[stack.length - 1].ind) html += '</li></' + stack.pop().tag + '>';
    var top = stack[stack.length - 1];
    if (!top || it.ind > top.ind) { var tag = it.ord ? 'ol' : 'ul'; html += '<' + tag + (it.ord && it.start > 1 ? ' start="' + it.start + '"' : '') + '>'; stack.push({ ind: it.ind, tag: tag }); }
    else html += '</li>';
    html += '<li>' + aixInline(it.txt.replace(/^\[( |x|X)\]\s+/, function (m, c) { return c === ' ' ? '☐ ' : '☑ '; }), keep);
  });
  while (stack.length) html += '</li></' + stack.pop().tag + '>';
  return html;
}
function aixBlocks(s, keep) {
  var lines = s.split('\n'), out = [], i = 0, L = lines.length;
  var isBlk = function (x) { return /^\u0000\d+\u0000$/.test(x.trim()); };
  var special = function (x, nx) { return isBlk(x) || /^#{1,6}\s/.test(x) || /^\s*>/.test(x) || AIX_LI.test(x) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(x) || (x.indexOf('|') >= 0 && nx != null && AIX_SEP.test(nx) && nx.indexOf('-') >= 0); };
  while (i < L) {
    var ln = lines[i];
    if (!ln.trim()) { i++; continue; }
    if (isBlk(ln)) { out.push(ln.trim()); i++; continue; }
    var m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(ln);
    if (m) { out.push('<div class="aix-h aix-h' + m[1].length + '" role="heading">' + aixInline(m[2], keep) + '</div>'); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(ln)) { out.push('<hr class="aix-hr">'); i++; continue; }
    if (ln.indexOf('|') >= 0 && i + 1 < L && AIX_SEP.test(lines[i + 1]) && lines[i + 1].indexOf('-') >= 0) {
      var head = aixSplitRow(ln), al = aixSplitRow(lines[i + 1]).map(function (c) { return /^:-*:$/.test(c) ? 'center' : /-:$/.test(c) ? 'right' : /^:-/.test(c) ? 'left' : ''; }), rows = [];
      i += 2;
      while (i < L && lines[i].trim() && lines[i].indexOf('|') >= 0) { rows.push(aixSplitRow(lines[i])); i++; }
      out.push(keep(aixTable(head, al, rows, keep))); continue;
    }
    if (/^\s*>/.test(ln)) {
      var q = []; while (i < L && /^\s*>/.test(lines[i])) { q.push(lines[i].replace(/^\s*>\s?/, '')); i++; }
      out.push('<blockquote>' + aixBlocks(q.join('\n'), keep) + '</blockquote>'); continue;
    }
    if (AIX_LI.test(ln)) {
      var items = [];
      while (i < L && AIX_LI.test(lines[i])) {
        var mm = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(lines[i]);
        items.push({ ind: mm[1].replace(/\t/g, '    ').length, ord: /\d/.test(mm[2]), start: parseInt(mm[2], 10), txt: mm[3] }); i++;
        while (i < L && lines[i].trim() && /^\s{2,}\S/.test(lines[i]) && !AIX_LI.test(lines[i]) && !isBlk(lines[i])) { items[items.length - 1].txt += ' ' + lines[i].trim(); i++; }
      }
      out.push(aixList(items, keep)); continue;
    }
    var para = [ln]; i++;
    while (i < L && lines[i].trim() && !special(lines[i], lines[i + 1])) { para.push(lines[i]); i++; }
    out.push('<p>' + para.map(function (x) { return aixInline(x, keep); }).join('<br>') + '</p>');
  }
  return out.join('');
}

/* ---------- code / math / svg / mermaid ---------- */
function aixCode(lang, code) { return '<div class="aix-code aix-nobar"><div class="aix-code-head"><span>' + aixEsc(lang || 'code') + '</span><button type="button" data-aix="copy">نسخ</button></div><pre><code>' + aixEsc(code) + '</code></pre></div>'; }
function aixMath(tex, disp) { tex = String(tex).trim(); return '<span class="aix-math' + (disp ? ' aix-disp' : '') + '" dir="ltr" data-tex="' + aixEsc(tex) + '">' + aixEsc(tex) + '</span>'; }
function aixSvg(code) {
  var doc = new DOMParser().parseFromString(code, 'image/svg+xml'), root = doc.documentElement;
  if (!root || String(root.nodeName).toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) throw new Error('svg');
  Array.prototype.slice.call(root.querySelectorAll('script,foreignObject,iframe,object,embed,link,image,use,animate,set')).forEach(function (n) { n.parentNode.removeChild(n); });
  Array.prototype.slice.call(root.querySelectorAll('style')).forEach(function (n) { if (/@import|url\s*\(/i.test(n.textContent)) n.parentNode.removeChild(n); });
  [root].concat(Array.prototype.slice.call(root.querySelectorAll('*'))).forEach(function (el) {
    Array.prototype.slice.call(el.attributes).forEach(function (a) { if (/^on/i.test(a.name) || (/href/i.test(a.name) && !/^#/.test(a.value)) || /javascript:/i.test(a.value) || (a.name === 'style' && /url\s*\(|@import/i.test(a.value))) el.removeAttribute(a.name); });
  });
  if (!root.getAttribute('viewBox')) { var w = parseFloat(root.getAttribute('width')), h = parseFloat(root.getAttribute('height')); if (w > 0 && h > 0) root.setAttribute('viewBox', '0 0 ' + w + ' ' + h); }
  root.removeAttribute('width'); root.removeAttribute('height'); root.setAttribute('style', 'max-width:100%;height:auto');
  return '<figure class="aix-svg aix-nobar">' + new XMLSerializer().serializeToString(root) + '</figure>';
}
function aixBlock(lang, code) {
  try {
    if (lang === 'chart' || lang === 'plot' || lang === 'graph') return aixChart(JSON.parse(code));
    if (lang === 'json') { var j = JSON.parse(code); if (j && typeof j === 'object' && /^(bar|line|area|pie|donut|scatter|function)$/i.test(String(j.type || '')) && (j.series || j.data || j.exprs)) return aixChart(j); }
    if (lang === 'products' || lang === 'cards' || lang === 'product') return aixProducts(JSON.parse(code));
    if (lang === 'mermaid') return '<figure class="aix-mermaid aix-nobar" data-src="' + encodeURIComponent(code) + '"><pre class="aix-msrc">' + aixEsc(code) + '</pre></figure>';
    if (lang === 'svg') return aixSvg(code);
    if (window.MASSR_CARDS && window.MASSR_CARDS.has(lang)) return window.MASSR_CARDS.fence(lang, code);
    if (lang === 'math' || lang === 'latex' || lang === 'tex') return aixMath(code, true);
  } catch (e) { return aixCode(lang, code) + '<div class="aix-note">⚠️ مقدرتش أرسم الكتلة دي، اتعرضت كنص.</div>'; }
  return aixCode(lang, code);
}

/* ---------- product cards ---------- */
function aixUrl(u) { u = String(u == null ? '' : u).trim(); return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : ''; }
function aixProducts(spec) {
  var items = Array.isArray(spec) ? spec : (spec && (spec.items || spec.products)) || [];
  if (!items.length) throw new Error('no items');
  var title = (!Array.isArray(spec) && spec.title) ? '<div class="aix-h aix-h2" role="heading">' + aixEsc(spec.title) + '</div>' : '';
  var h = '<div class="aix-pcards aix-nobar">' + title, n = 0;
  items.slice(0, 12).forEach(function (it) {
    if (!it || typeof it !== 'object') return;
    var name = String(it.name || it.title || '').trim(); if (!name) return;
    n++;
    var pr = it.price; if (pr != null && pr !== '') { pr = String(pr).trim(); if (/^[\d.,\s]+$/.test(pr)) pr += ' ' + (it.currency || ''); } else pr = '';
    var meta = Array.isArray(it.meta) ? it.meta.join(' · ') : String(it.meta || '');
    var rt = aixNum(it.rating), rc = it.ratingCount || it.reviews;
    var url = aixUrl(it.url || it.link), img = aixUrl(it.image || it.img), src = String(it.source || it.store || '').trim();
    h += '<div class="aix-pcard"><div class="aix-pbody"><div class="aix-pname"><span class="aix-pnum">' + n + '.</span> ' + aixEsc(name) + '</div>' +
      (pr ? '<div class="aix-pprice">' + aixEsc(pr.trim()) + '</div>' : '') +
      (meta ? '<div class="aix-pmeta">' + aixEsc(meta) + '</div>' : '') +
      (rt != null ? '<div class="aix-pmeta">⭐ ' + aixEsc(String(rt)) + (rc ? ' (' + aixEsc(String(rc)) + ')' : '') + '</div>' : '') +
      (it.desc || it.description ? '<div class="aix-pdesc">' + aixEsc(String(it.desc || it.description)) + '</div>' : '') +
      (src ? '<span class="aix-psrc">' + aixEsc(src) + '</span>' : '') +
      (url ? '<a class="aix-plink" href="' + aixEsc(url) + '" target="_blank" rel="noopener noreferrer">' + aixEsc(it.linkText || (src ? 'شوف المنتج على ' + src : 'شوف المنتج')) + ' ↗</a>' : '') +
      '</div>' + (img ? '<img class="aix-pimg" src="' + aixEsc(img) + '" alt="' + aixEsc(name) + '" loading="lazy" referrerpolicy="no-referrer">' : '') + '</div>';
  });
  if (!n) throw new Error('no items');
  return h + '</div>';
}
document.addEventListener('error', function (e) { var x = e.target; if (x && x.classList && x.classList.contains('aix-pimg')) x.style.display = 'none'; }, true);

/* ---------- charts ---------- */
function aixNum(v) { var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g, '').replace(/[^\d.eE+-]/g, '')); return isFinite(n) ? n : null; }
function aixFmt(v) { var a = Math.abs(v); if (a !== 0 && (a >= 1e6 || a < 1e-3)) return v.toExponential(1).replace('e+', 'e'); return String(+v.toPrecision(4)); }
function aixTicks(min, max, n) {
  if (!(max > min)) { max = min + 1; }
  var span = max - min, s0 = span / (n || 5), mag = Math.pow(10, Math.floor(Math.log10(s0))), r = s0 / mag, step = (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag, a = Math.floor(min / step + 1e-9) * step, t = [];
  for (var v = a; v <= max + step * 0.999 && t.length < 40; v += step) { t.push(+v.toPrecision(12)); if (v >= max - 1e-12) break; }
  return t;
}
function aixCompile(src) {
  var s = String(src).toLowerCase().replace(/^\s*(?:y|f\(x\))\s*=\s*/, '').replace(/\*\*/g, '^').replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt');
  var tk = [], re = /\s*(?:(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|([a-z_][a-z0-9_]*)|(\S))/g, m;
  while ((m = re.exec(s)) && m[0].length) { if (m[1] !== undefined) tk.push({ n: parseFloat(m[1]) }); else if (m[2] !== undefined) tk.push({ id: m[2] }); else tk.push({ op: m[3] }); if (tk.length > 300) throw new Error('long'); }
  var F = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp, ln: Math.log, log: Math.log10, log2: Math.log2, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign };
  var p = 0, pk = function () { return tk[p]; };
  var bin = function (a, b, o) { return o === '+' ? function (x) { return a(x) + b(x); } : o === '-' ? function (x) { return a(x) - b(x); } : o === '*' ? function (x) { return a(x) * b(x); } : function (x) { return a(x) / b(x); }; };
  function expr() { var a = term(); while (pk() && (pk().op === '+' || pk().op === '-')) { var o = tk[p++].op; a = bin(a, term(), o); } return a; }
  function term() {
    var a = unary();
    for (;;) { var t = pk(); if (!t) break; var o; if (t.op === '*' || t.op === '/') { o = t.op; p++; } else if (t.id !== undefined || t.op === '(' || t.n !== undefined) o = '*'; else break; a = bin(a, unary(), o); }
    return a;
  }
  function unary() { var t = pk(); if (t && t.op === '-') { p++; var u = unary(); return function (x) { return -u(x); }; } if (t && t.op === '+') { p++; return unary(); } return power(); }
  function power() { var a = atom(); if (pk() && pk().op === '^') { p++; var b = unary(), base = a; return function (x) { return Math.pow(base(x), b(x)); }; } return a; }
  function eat(o) { if (!pk() || pk().op !== o) throw new Error('expected ' + o); p++; }
  function atom() {
    var t = tk[p++]; if (!t) throw new Error('end');
    if (t.n !== undefined) { var n = t.n; return function () { return n; }; }
    if (t.op === '(') { var e = expr(); eat(')'); return e; }
    if (t.op === '|') { var e2 = expr(); eat('|'); return function (x) { return Math.abs(e2(x)); }; }
    if (t.id === 'x') return function (x) { return x; };
    if (t.id === 'pi') return function () { return Math.PI; };
    if (t.id === 'e') return function () { return Math.E; };
    if (t.id && F[t.id]) { var f = F[t.id], arg; if (pk() && pk().op === '(') { p++; arg = expr(); eat(')'); } else arg = power(); return function (x) { return f(arg(x)); }; }
    throw new Error('bad token');
  }
  var fn = expr(); if (p < tk.length) throw new Error('trailing');
  return fn;
}
function aixChart(spec) {
  if (!spec || typeof spec !== 'object') throw new Error('spec');
  var type = String(spec.type || 'bar').toLowerCase(), W = 640, H = 360, ml = 58, mr = 18, mt = 14, mb = 50, labels = (spec.labels || spec.categories || []).map(String);
  var series = Array.isArray(spec.series) ? spec.series.slice(0, 8) : (spec.data ? [{ name: spec.name || '', data: spec.data }] : []), legend = [], svg = '', title = spec.title ? String(spec.title) : '';
  var esc = aixEsc, tx = function (x, y, t, a, extra) { return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" fill="currentColor" text-anchor="' + (a || 'middle') + '" font-size="12" ' + (extra || '') + '>' + esc(t) + '</text>'; };
  if (type === 'pie' || type === 'donut' || type === 'doughnut') {
    var vals = ((series[0] && series[0].data) || []).slice(0, 40).map(aixNum), tot = 0; vals.forEach(function (v) { if (v > 0) tot += v; });
    if (!tot) throw new Error('no data');
    var cx = 200, cy = 180, R = 150, r0 = type === 'pie' ? 0 : 85, a0 = -Math.PI / 2, g = '';
    vals.forEach(function (v, k) {
      if (!(v > 0)) return;
      var a1 = a0 + v / tot * 2 * Math.PI, col = AIX_COL[k % AIX_COL.length], lb = labels[k] != null ? labels[k] : String(k + 1), pct = Math.round(v / tot * 1000) / 10;
      if (v / tot > 0.9999) a1 = a0 + 2 * Math.PI - 0.0001;
      var P = function (r, a) { return (cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a)).toFixed(1); }, big = a1 - a0 > Math.PI ? 1 : 0;
      var d = r0 ? 'M' + P(R, a0) + ' A' + R + ' ' + R + ' 0 ' + big + ' 1 ' + P(R, a1) + ' L' + P(r0, a1) + ' A' + r0 + ' ' + r0 + ' 0 ' + big + ' 0 ' + P(r0, a0) + ' Z' : 'M' + cx + ' ' + cy + ' L' + P(R, a0) + ' A' + R + ' ' + R + ' 0 ' + big + ' 1 ' + P(R, a1) + ' Z';
      g += '<path d="' + d + '" fill="' + col + '" stroke="#fff" stroke-width="1.5"><title>' + esc(lb + ': ' + aixFmt(v) + ' (' + pct + '%)') + '</title></path>';
      legend.push([col, lb + ' — ' + aixFmt(v) + ' (' + pct + '%)']); a0 = a1;
    });
    svg = '<svg viewBox="0 0 400 360" xmlns="http://www.w3.org/2000/svg" role="img" style="direction:ltr">' + g + '</svg>';
    return aixChartWrap(title, svg, legend, 'aix-pie');
  }
  var pts = [], numX = type === 'scatter' || type === 'function', cat = !numX, xmin, xmax, ymin = Infinity, ymax = -Infinity, fixedY = false;
  if (type === 'function') {
    var ex = Array.isArray(spec.exprs) ? spec.exprs : (spec.expr ? [spec.expr] : []);
    xmin = aixNum(spec.xmin); xmax = aixNum(spec.xmax); if (xmin == null) xmin = -10; if (xmax == null || xmax <= xmin) xmax = xmin + 20;
    ex.slice(0, 6).forEach(function (e, k) {
      var src = typeof e === 'string' ? e : e.expr, fn = aixCompile(src), P = [];
      for (var q = 0; q <= 400; q++) { var x = xmin + (xmax - xmin) * q / 400, y = fn(x); P.push([x, isFinite(y) ? y : null]); }
      pts.push({ name: (e && e.name) || ('y = ' + src), P: P });
    });
    if (!pts.length) throw new Error('no expr');
    var ys = []; pts.forEach(function (s) { s.P.forEach(function (p) { if (p[1] != null) ys.push(p[1]); }); });
    if (!ys.length) throw new Error('no values');
    ys.sort(function (a, b) { return a - b; });
    var lo = ys[Math.floor(ys.length * 0.02)], hi = ys[Math.min(ys.length - 1, Math.ceil(ys.length * 0.98))], pad = (hi - lo) * 0.1 || 1;
    ymin = lo - pad; ymax = hi + pad;
    if (aixNum(spec.ymin) != null) { ymin = aixNum(spec.ymin); fixedY = true; } if (aixNum(spec.ymax) != null) { ymax = aixNum(spec.ymax); fixedY = true; }
  } else if (type === 'scatter') {
    series.forEach(function (s, k) { var P = (s.data || s.points || []).slice(0, 2000).map(function (d) { return Array.isArray(d) ? [aixNum(d[0]), aixNum(d[1])] : [aixNum(d.x), aixNum(d.y)]; }).filter(function (p) { return p[0] != null && p[1] != null; }); pts.push({ name: s.name || '', P: P }); });
    xmin = Infinity; xmax = -Infinity;
    pts.forEach(function (s) { s.P.forEach(function (p) { xmin = Math.min(xmin, p[0]); xmax = Math.max(xmax, p[0]); ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); }); });
    if (!isFinite(xmin)) throw new Error('no data'); if (xmax === xmin) { xmax += 1; xmin -= 1; }
    var py0 = (ymax - ymin) * 0.08 || 1; ymin -= py0; ymax += py0;
  } else {
    series.forEach(function (s) { pts.push({ name: s.name || '', P: (s.data || []).slice(0, 500).map(aixNum) }); });
    var n0 = 0; pts.forEach(function (s) { n0 = Math.max(n0, s.P.length); }); if (!n0) throw new Error('no data');
    pts.forEach(function (s) { s.P.forEach(function (v) { if (v != null) { ymin = Math.min(ymin, v); ymax = Math.max(ymax, v); } }); });
    if (type === 'bar' || type === 'area' || spec.zero) { ymin = Math.min(ymin, 0); ymax = Math.max(ymax, 0); } else { var pd = (ymax - ymin) * 0.08 || 1; ymin -= pd; ymax += pd; }
    if (!isFinite(ymin)) throw new Error('no data');
  }
  var yt = aixTicks(ymin, ymax, 5); if (!fixedY && type !== 'function') { ymin = yt[0]; ymax = yt[yt.length - 1]; } else if (type === 'function') { ymin = yt[0]; ymax = yt[yt.length - 1]; }
  var xl = spec.xLabel || spec.xlabel || '', yl = spec.yLabel || spec.ylabel || '';
  if (xl) mb += 16; if (yl) ml += 14;
  var pxx = ml, pyy = mt, pw = W - ml - mr, ph = H - mt - mb;
  var sy = function (v) { return pyy + ph - (v - ymin) / (ymax - ymin) * ph; };
  var nC = cat ? Math.max(labels.length, pts.reduce(function (a, s) { return Math.max(a, s.P.length); }, 0)) : 0, slot = cat ? pw / nC : 0;
  var sx = cat ? function (k) { return pxx + slot * (k + 0.5); } : function (v) { return pxx + (v - xmin) / (xmax - xmin) * pw; };
  var g2 = '';
  yt.forEach(function (v) { var Y = sy(v); if (Y < pyy - 1 || Y > pyy + ph + 1) return; g2 += '<line x1="' + pxx + '" x2="' + (pxx + pw) + '" y1="' + Y.toFixed(1) + '" y2="' + Y.toFixed(1) + '" stroke="currentColor" stroke-opacity="' + (v === 0 ? '.5' : '.12') + '"/>' + tx(pxx - 8, Y + 4, aixFmt(v), 'end', 'fill-opacity=".8"'); });
  if (cat) {
    var stride = Math.ceil(nC / 12), rot = nC > 6 && labels.some(function (l) { return l.length > 7; });
    for (var k = 0; k < nC; k += stride) { var lb = labels[k] != null ? labels[k] : String(k + 1), X = sx(k); g2 += rot ? tx(X, pyy + ph + 14, lb.length > 16 ? lb.slice(0, 15) + '…' : lb, 'end', 'transform="rotate(-35 ' + X.toFixed(1) + ' ' + (pyy + ph + 14) + ')" fill-opacity=".85"') : tx(X, pyy + ph + 16, lb.length > 14 ? lb.slice(0, 13) + '…' : lb, 'middle', 'fill-opacity=".85"'); }
  } else {
    aixTicks(xmin, xmax, 8).forEach(function (v) { if (v < xmin - 1e-9 || v > xmax + 1e-9) return; var X = sx(v); g2 += '<line y1="' + pyy + '" y2="' + (pyy + ph) + '" x1="' + X.toFixed(1) + '" x2="' + X.toFixed(1) + '" stroke="currentColor" stroke-opacity="' + (v === 0 ? '.5' : '.1') + '"/>' + tx(X, pyy + ph + 16, aixFmt(v), 'middle', 'fill-opacity=".85"'); });
  }
  g2 += '<rect x="' + pxx + '" y="' + pyy + '" width="' + pw + '" height="' + ph + '" fill="none" stroke="currentColor" stroke-opacity=".3"/>';
  if (xl) g2 += tx(pxx + pw / 2, H - 8, xl); if (yl) g2 += tx(14, pyy + ph / 2, yl, 'middle', 'transform="rotate(-90 14 ' + (pyy + ph / 2).toFixed(1) + ')"');
  var ns = pts.length;
  pts.forEach(function (s, si) {
    var col = AIX_COL[si % AIX_COL.length], nm = s.name; if (nm || ns > 1) legend.push([col, nm || ('#' + (si + 1))]);
    if (type === 'bar') {
      var bw = slot * 0.72 / ns, y0 = sy(0);
      s.P.forEach(function (v, k) { if (v == null) return; var x0 = pxx + slot * k + slot * 0.14 + si * bw, y1 = sy(v); g2 += '<rect x="' + x0.toFixed(1) + '" y="' + Math.min(y0, y1).toFixed(1) + '" width="' + Math.max(1, bw - 1).toFixed(1) + '" height="' + Math.max(0.5, Math.abs(y1 - y0)).toFixed(1) + '" rx="2" fill="' + col + '"><title>' + esc((labels[k] != null ? labels[k] : k + 1) + (nm ? ' · ' + nm : '') + ': ' + aixFmt(v)) + '</title></rect>'; });
    } else if (type === 'function') {
      var d = '', pen = false, m1 = (ymax - ymin) * 0.05;
      s.P.forEach(function (p) { var y = p[1]; if (y == null || y < ymin - m1 || y > ymax + m1) { pen = false; return; } d += (pen ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + Math.max(pyy, Math.min(pyy + ph, sy(y))).toFixed(1); pen = true; });
      g2 += '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="2.4" stroke-linejoin="round"/>';
    } else if (type === 'scatter') {
      if (spec.line) g2 += '<path d="' + s.P.map(function (p, k) { return (k ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + sy(p[1]).toFixed(1); }).join('') + '" fill="none" stroke="' + col + '" stroke-width="2"/>';
      s.P.forEach(function (p) { g2 += '<circle cx="' + sx(p[0]).toFixed(1) + '" cy="' + sy(p[1]).toFixed(1) + '" r="4" fill="' + col + '" fill-opacity=".8"><title>' + esc((nm ? nm + ': ' : '') + '(' + aixFmt(p[0]) + ', ' + aixFmt(p[1]) + ')') + '</title></circle>'; });
    } else {
      var dd = '', pn = false, first = null, last = null;
      s.P.forEach(function (v, k) { if (v == null) { pn = false; return; } var X = sx(k), Y = sy(v); dd += (pn ? 'L' : 'M') + X.toFixed(1) + ' ' + Y.toFixed(1); if (first == null) first = X; last = X; pn = true; });
      if (type === 'area' && first != null) g2 += '<path d="' + dd + 'L' + last.toFixed(1) + ' ' + sy(0).toFixed(1) + 'L' + first.toFixed(1) + ' ' + sy(0).toFixed(1) + 'Z" fill="' + col + '" fill-opacity=".18"/>';
      g2 += '<path d="' + dd + '" fill="none" stroke="' + col + '" stroke-width="2.4" stroke-linejoin="round"/>';
      if (nC <= 40) s.P.forEach(function (v, k) { if (v != null) g2 += '<circle cx="' + sx(k).toFixed(1) + '" cy="' + sy(v).toFixed(1) + '" r="3.5" fill="' + col + '"><title>' + esc((labels[k] != null ? labels[k] : k + 1) + (nm ? ' · ' + nm : '') + ': ' + aixFmt(v)) + '</title></circle>'; });
    }
  });
  svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" style="direction:ltr" font-family="sans-serif">' + g2 + '</svg>';
  return aixChartWrap(title, svg, legend, '');
}
function aixChartWrap(title, svg, legend, cls) {
  var lg = legend.length ? '<div class="aix-legend">' + legend.map(function (l) { return '<span><i style="background:' + l[0] + '"></i>' + aixEsc(l[1]) + '</span>'; }).join('') + '</div>' : '';
  return '<figure class="aix-chart aix-nobar ' + cls + '">' + (title ? '<figcaption>' + aixEsc(title) + '</figcaption>' : '') + svg + lg + '<div class="aix-tools"><button type="button" data-aix="png">حفظ كصورة</button></div></figure>';
}

/* ---------- main ---------- */
function aixRender(text) {
  var stash = [], keep = function (h) { stash.push(h); return '\u0000' + (stash.length - 1) + '\u0000'; };
  var s = String(text == null ? '' : text).replace(/\r\n?/g, '\n').replace(/\u0000/g, '');
  s = s.replace(/(^|\n)[ \t]*```([\w+#.-]*)[^\n]*\n([\s\S]*?)\n?[ \t]*```[ \t]*(?=\n|$)/g, function (m, pre, lang, code) { return pre + keep(aixBlock(lang.toLowerCase(), code)); });
  s = s.replace(/(^|\n)[ \t]*```([\w+#.-]*)[^\n]*\n([\s\S]*)$/, function (m, pre, lang, code) {
    var l = lang.toLowerCase();
    if (window.__aixStreaming && window.MASSR_CARDS && window.MASSR_CARDS.has(l)) return pre + keep('<p class="aix-note">' + (l === 'quiz' ? 'بجهّز الاختبار…' : 'بجهّز الكارت…') + '</p>');
    return pre + keep(aixCode(l, code));
  });
  s = s.replace(/(`+)([^`\n]+?)\1/g, function (m, b, c) { return keep('<code>' + aixEsc(c.trim()) + '</code>'); });
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, function (m, t) { return keep(aixMath(t, true)); });
  s = s.replace(/\\\[([\s\S]+?)\\\]/g, function (m, t) { return keep(aixMath(t, true)); });
  s = s.replace(/\\\(([\s\S]+?)\\\)/g, function (m, t) { return keep(aixMath(t, false)); });
  s = s.replace(/\\begin\{(align\*?|equation\*?|gather\*?|aligned|cases|[pbvBV]?matrix)\}[\s\S]*?\\end\{\1\}/g, function (m) { return keep(aixMath(m, true)); });
  s = s.replace(/\$(?![\s$])([^$\n]+?)(?<![\s\\])\$(?!\d)/g, function (m, t) { return keep(aixMath(t, false)); });
  var html = aixBlocks(s, keep);
  for (var k = 0; k < 3; k++) html = html.replace(/\u0000(\d+)\u0000/g, function (m, n) { return stash[+n] != null ? stash[+n] : ''; });
  return html;
}
function aixPost(root) {
  if (!root || !root.querySelectorAll) return;
  if (window.CoachQuiz) window.CoachQuiz.hydrate(root);
  var todo = [];
  Array.prototype.forEach.call(root.querySelectorAll('.aix-math:not([data-done])'), function (el) {
    var key = (el.classList.contains('aix-disp') ? 'D' : 'I') + el.getAttribute('data-tex');
    if (AIX.cache[key]) { el.innerHTML = AIX.cache[key]; el.setAttribute('data-done', '1'); } else todo.push([el, key]);
  });
  if (todo.length) aixLib('katex').then(function () {
    todo.forEach(function (t) { var el = t[0]; try { var h = window.katex.renderToString(el.getAttribute('data-tex'), { displayMode: el.classList.contains('aix-disp'), throwOnError: false, output: 'html' }); AIX.cache[t[1]] = h; if (el.isConnected) { el.innerHTML = h; el.setAttribute('data-done', '1'); } } catch (e) { } });
  }).catch(function () { });
  Array.prototype.forEach.call(root.querySelectorAll('.aix-mermaid:not([data-done])'), function (fig) {
    var src = decodeURIComponent(fig.getAttribute('data-src') || ''), key = 'M' + (aixDark() ? 'd' : 'l') + src;
    if (AIX.bad[key]) return;
    if (AIX.cache[key]) { fig.innerHTML = AIX.cache[key]; fig.setAttribute('data-done', '1'); return; }
    if (!AIX.pend[key]) AIX.pend[key] = aixLib('mermaid').then(function () {
      window.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: aixDark() ? 'dark' : 'default' });
      return window.mermaid.render('aixm' + (++AIX.n), src);
    }).then(function (r) { AIX.cache[key] = r.svg; delete AIX.pend[key]; }, function () { AIX.bad[key] = 1; delete AIX.pend[key]; Array.prototype.forEach.call(document.querySelectorAll('[id^="daixm"]'), function (n) { if (n.parentNode) n.parentNode.removeChild(n); }); });
    AIX.pend[key].then(function () { if (AIX.cache[key] && fig.isConnected) { fig.innerHTML = AIX.cache[key]; fig.setAttribute('data-done', '1'); } else if (AIX.bad[key] && fig.isConnected) fig.setAttribute('data-err', '1'); });
  });
}
function aixSet(bubble, text) { bubble.classList.add('aix'); try { bubble.innerHTML = aixRender(text); aixPost(bubble); } catch (e) { bubble.innerHTML = linkifyAI(escapeHtmlAI(String(text))); } }
function aixStream(bubble, text) {
  bubble._aixText = text; if (bubble._aixRaf) return;
  bubble._aixRaf = requestAnimationFrame(function () { bubble._aixRaf = 0; window.__aixStreaming = 1; try { aixSet(bubble, bubble._aixText); } finally { window.__aixStreaming = 0; } var m = document.getElementById('aiChatMessages'); if (m) m.scrollTop = m.scrollHeight; });
}
function aixFinal(bubble, text) { if (bubble._aixRaf) { cancelAnimationFrame(bubble._aixRaf); bubble._aixRaf = 0; } bubble._rawText = text; aixSet(bubble, text); }
function aixCopy(text, btn) {
  var ok = function () { var o = btn.getAttribute('data-o') || btn.textContent; btn.setAttribute('data-o', o); btn.textContent = '✓ اتنسخ'; setTimeout(function () { btn.textContent = o; }, 1200); };
  var fb = function () { var ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { } document.body.removeChild(ta); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fb); else fb();
}
function aixDownload(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); document.body.removeChild(a); }, 500); }
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-aix]'); if (!b) return;
  e.stopPropagation(); e.preventDefault();
  var act = b.getAttribute('data-aix'), box = b.closest('.aix-code,.aix-table,.aix-chart');
  if (!box) return;
  if (act === 'copy') return aixCopy(box.querySelector('pre').textContent, b);
  var rows = function () { return Array.prototype.map.call(box.querySelectorAll('tr'), function (tr) { return Array.prototype.map.call(tr.cells, function (c) { return c.textContent.trim().replace(/\s+/g, ' '); }); }); };
  if (act === 'copytable') return aixCopy(rows().map(function (r) { return r.join('\t'); }).join('\n'), b);
  if (act === 'csv') return aixDownload(new Blob(['﻿' + rows().map(function (r) { return r.map(function (c) { return '"' + c.replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n')], { type: 'text/csv;charset=utf-8' }), 'table.csv');
  if (act === 'png') {
    var svg = box.querySelector('svg'); if (!svg) return;
    var vb = (svg.getAttribute('viewBox') || '0 0 640 360').split(/\s+/).map(Number), cl = svg.cloneNode(true), col = getComputedStyle(box).color, bg = aixDark() ? '#1b1b1f' : '#ffffff';
    cl.setAttribute('width', vb[2]); cl.setAttribute('height', vb[3]);
    var xml = new XMLSerializer().serializeToString(cl).replace(/currentColor/g, col), img = new Image();
    img.onload = function () { var cv = document.createElement('canvas'); cv.width = vb[2] * 2; cv.height = vb[3] * 2; var cx = cv.getContext('2d'); cx.fillStyle = bg; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height); cv.toBlob(function (bl) { if (bl) aixDownload(bl, 'chart.png'); }, 'image/png'); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  }
}, true);
var AIX_RULE = ' الشات بيعرض Markdown كامل، فاستخدمه بدل الكلام الطويل: جداول Markdown (سطر العناوين ثم سطر |---|---| ثم الصفوف) لأي قايمة أو مقارنة أو بيانات. كلمة "جدول" لوحدها معناها اعرضه في الشات نفسه، وماتحطش جدول في تطبيق جدول المهام إلا لو المستخدم قال صراحة "جدول المهام" أو "في التطبيق" أو "احفظه". لو طلب قايمة طويلة (زي أهم 300 كلمة) اكتبها كلها كاملة في جدول (أو أكتر من جدول مرقّم) من غير اختصار ولا "وهكذا". المعادلات بـ LaTeX: $x^2$ جوه السطر و $$...$$ في سطر لوحده، وحل المسائل خطوة بخطوة. الرسوم البيانية: كتلة ```chart فيها JSON بالشكل {"type":"bar|line|area|pie|donut|scatter","title":"..","labels":["..",".."],"series":[{"name":"..","data":[1,2]}]} (scatter بيستخدم data:[[x,y],..])، ولرسم دالة {"type":"function","title":"..","exprs":[{"expr":"x^2-4"}],"xmin":-5,"xmax":5}. المخططات الانسيابية والعلاقات بـ ```mermaid، والكود في ```لغة. كل ده بيتعرض في الشات نفسه من غير أداة، ومتشرحش للمستخدم صيغة الرسم ولا تكتب JSON الرسم خارج الكتلة. المنتجات والأسعار: لما المستخدم يطلب منتجات أو أسعار أو مقارنة (ملابس، موبايلات، أجهزة...) دوّر بأدوات الويب الأول (web_find ثم web_read للصفحات، وweb_images لو محتاج صور)، وبعدين اعرض النتيجة كلها في كارتات منظمة بكتلة ```products فيها JSON بالشكل ده: {"title":"أفضل الاختيارات والأسعار","items":[{"name":"..","price":559,"currency":"جنيه","meta":["خامة","مقاس"],"desc":"جملتين","image":"https://..","source":"اسم المتجر","url":"https://.."}]}. ماتعرضش الصور لوحدها فوق ولا الأسعار في قايمة منفصلة: كل منتج كارت واحد فيه اسمه وسعره وصورته ورابطه. ممنوع تألّف سعر أو صورة أو رابط: كل قيمة لازم تكون جاية من نتيجة أداة فعلًا، وأي حقل ما لقيتوش سيبه من غير ما تكتبه (الكارت من غير صورة أحسن من صورة مش بتاعته). image من روابط الصور في نتايج web_read أو web_images بس. لو السعر من صفحة ممكن تكون قديمة قول كده في جملة بعد الكتلة. حط الكتلة بعد جملة تمهيد قصيرة، ومن غير ما تشرح إنك بتستخدم كتلة.';
AIX_RULE += (window.MASSR_CARD_RULES || '');
/* ===== مشروع شغال + تعديل الرسالة + نشاط الأدوات الحي ===== */
(function () {
  var chip = null;
  function projName() { try { var id = localStorage.getItem('app_ai_proj'); if (!id) return ''; var p = JSON.parse(localStorage.getItem('app_ai_projects') || '[]').find(function (z) { return String(z.id) === String(id); }); return p ? p.name : ''; } catch (e) { return ''; } }
  function paintChip() {
    var n = projName(), m = document.getElementById('aiChatMessages');
    var vis = !!(n && m && m.offsetParent !== null && !document.body.classList.contains('ai-vc-big'));
    if (!chip) {
      chip = document.createElement('div'); chip.id = 'aiProjChip'; document.body.appendChild(chip);
      chip.addEventListener('click', function (e) { if (e.target.closest('.x')) { try { aiShell.pick(0); } catch (x) { localStorage.removeItem('app_ai_proj'); } paintChip(); if (typeof showToast === 'function') showToast('اتوقف المشروع'); } });
    }
    if (vis && chip.getAttribute('data-n') !== n) { chip.innerHTML = '📁 مشروع شغال: <b></b> <span class="x" title="إيقاف المشروع">✕</span>'; chip.querySelector('b').textContent = n; chip.setAttribute('data-n', n); }
    chip.classList.toggle('on', vis);
  }
  setInterval(paintChip, 1500);

  // تعديل الرسالة: شريط ظاهر بحركة + وميض على خانة الكتابة
  var _edit = window.editAIUserMessage;
  if (typeof _edit === 'function') window.editAIUserMessage = function () {
    var r = _edit.apply(this, arguments);
    try {
      var row = document.querySelector('.ai-chat-input-row'), old = document.getElementById('aiEditBar'); if (old) old.remove();
      if (row && row.parentNode && typeof aiRequestInProgress !== 'undefined') {
        var bar = document.createElement('div'); bar.id = 'aiEditBar';
        bar.innerHTML = '<span>✏️</span><span class="t">بتعدّل رسالتك: عدّل واضغط إرسال. الرسايل اللي بعدها هتتبدّل بالرد الجديد.</span><span class="x" title="إخفاء">✕</span>';
        bar.querySelector('.x').addEventListener('click', function () { bar.remove(); });
        row.parentNode.insertBefore(bar, row);
        row.classList.add('ai-edit-flash'); setTimeout(function () { row.classList.remove('ai-edit-flash'); }, 2400);
        var m = document.getElementById('aiChatMessages');
        if (m) { var mo = new MutationObserver(function (ms) { ms.forEach(function (x) { x.addedNodes.forEach(function (n) { if (n.classList && n.classList.contains('ai-msg-user')) { bar.remove(); mo.disconnect(); } }); }); }); mo.observe(m, { childList: true }); }
      }
    } catch (e) { }
    return r;
  };

  // نشاط الأدوات الحي: بيتسجّل اللي بيتنفّذ فعلًا (مش بس طلب المساعد)
  var _ex = window.executeAIFunctionCall;
  function guardShort(name, args, res) {
    try {
      if (!res || typeof res !== 'object' || res.status === 'error') return res;
      args = args || {}; var len = 0, what = '';
      if (name === 'file_write' && /\.(html?|md|txt)$/i.test(String(args.name || ''))) { len = String(args.content || '').length; what = 'الملف'; }
      else if (name === 'html_to_pdf' && typeof args.html === 'string') { len = args.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').length; what = 'الـ PDF'; }
      else if (name === 'build_document') { len = JSON.stringify(args.sections || []).length; what = 'المستند'; }
      if (what && len > 0 && len < 2500) return Object.assign({}, res, { warning_short_document: what + ' قصير جدًا (' + len + ' حرف). لو المستخدم طلب بحث أو تقرير كامل فده مش كفاية: استخدم deep_research لو لسه، واكتب المحتوى كامل ومفصّل (1500 كلمة على الأقل بعناوين وفقرات وجداول وصور ومصادر) وأعد إنشاء الملف، ولا تقول إنه خلص قبل كده.' });
    } catch (e) { }
    return res;
  }
  if (typeof _ex === 'function') window.executeAIFunctionCall = async function (name) {
    var res = await _ex.apply(this, arguments); return guardShort(name, arguments[1], res);
  };
})();
/* AIX-RICH-END */
/* اسكت: بيوقّف صوت الرد الحالي فورًا والميكروفون فاضل شغال (غير الكتم اللي بيمنعه يسمعك) */
function aiLiveHush() {
  if (typeof aiLiveCallActive === 'undefined' || !aiLiveCallActive) return false;
  window.__aiLiveHush = true; window.__aiHushAt = Date.now();
  clearTimeout(window.__aiHushT); window.__aiHushT = setTimeout(function () { window.__aiLiveHush = false; }, 9000);
  try { stopAILivePlayback(); } catch (e) { }
  try { setAIVoiceCallState('listening', 'أنا ساكت وسامعك 🎧', 'اتكلم لما تحب'); } catch (e) { }
  try { navigator.vibrate && navigator.vibrate(15); } catch (e) { }
  return true;
}
(function () {
  var _h = window.handleAILiveServerMessage;
  if (typeof _h === 'function') window.handleAILiveServerMessage = function (msg) {
    var r = _h.apply(this, arguments);
    try { var c = msg && msg.serverContent; if (window.__aiLiveHush && c && (c.interrupted || c.turnComplete) && Date.now() - (window.__aiHushAt || 0) > 300) window.__aiLiveHush = false; } catch (e) { }
    return r;
  };
  // زر النزول لآخر الرسائل
  var jb = null;
  function ensureJump() {
    if (jb) return jb;
    jb = document.createElement('button'); jb.id = 'aiJumpLatest'; jb.type = 'button'; jb.setAttribute('aria-label', 'النزول لآخر الرسائل'); jb.textContent = '↓';
    jb.addEventListener('click', function () { var m = document.getElementById('aiChatMessages'); if (m) m.scrollTo({ top: m.scrollHeight, behavior: 'smooth' }); });
    document.body.appendChild(jb); return jb;
  }
  function checkJump() {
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
  document.addEventListener('scroll', function (e) { if (e.target && e.target.id === 'aiChatMessages') checkJump(); }, true);
  // أول ما المستخدم يغيّر الصفحة السهم يتقفل في نفس اللحظة
  var _swTab = window.switchTab;
  if (typeof _swTab === 'function') window.switchTab = function () { var r = _swTab.apply(this, arguments); setTimeout(checkJump, 0); return r; };
  // اختصارات: Esc يوقّف الكلام أو توليد الرد
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    try {
      if (typeof aiLiveCallActive !== 'undefined' && aiLiveCallActive) return; // coach/call.js
      var sb = document.getElementById('aiStopBtn'); if (sb && sb.offsetParent !== null) stopAIResponse();
    } catch (x) { }
  });
})();
