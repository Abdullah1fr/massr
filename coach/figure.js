/* coach/figure.js — رسم دقيق لأسئلة الاختبار.
   المدرب بيوصف الشكل بس (نقط وعناصر)، والتطبيق هو اللي بيحسب الأماكن ويرسم:
   هندسة مستوية وفراغية (الخطوط المخفية متقطعة لوحدها)، استاتيكا وميكانيكا، دواير كهربا، محاور ودوال، بصريات. */
(function () {
'use strict';
if (window.CoachFigure) return;

const W = 400, PAD = 36, MAXH = 340, MINH = 160, FS = 15;
const INK = '#172033', PAPER = '#f8fafc', GRID = '#dbe3ee', SOFT = '#64748b';
const COLORS = { black: INK, ink: INK, blue: '#1d4ed8', red: '#dc2626', green: '#15803d', orange: '#c2410c', purple: '#7c3aed', gray: '#64748b', grey: '#64748b', teal: '#0f766e', yellow: '#b45309' };
const FONT = "system-ui,-apple-system,'Segoe UI',Tahoma,'Noto Sans Arabic',Arial,sans-serif";
const K3 = 0.55, A3 = 38 * Math.PI / 180, C3 = K3 * Math.cos(A3), S3 = K3 * Math.sin(A3);

const isNum = v => typeof v === 'number' && isFinite(v);
const num = (v, d) => { const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v; return isNum(n) && Math.abs(n) < 1e6 ? n : d; };
const arr = v => (Array.isArray(v) ? v : v == null ? [] : [v]);
// حرف تحكم أو نص إيموجي مقصوص بيبوّظ الـSVG كله: بيتشالوا قبل الكتابة
const xmlSafe = s => Array.from(String(s)).filter(c => { const n = c.codePointAt(0); return (n >= 32 || n === 9 || n === 10 || n === 13) && !(n >= 0xD800 && n <= 0xDFFF) && n !== 0xFFFE && n !== 0xFFFF; }).join('');
const esc = s => xmlSafe(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r1 = v => Math.round(v * 10) / 10;
const color = (v, d) => (typeof v === 'string' && (COLORS[v.toLowerCase()] || (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v) && v))) || d || INK;
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const TEX = { theta: 'θ', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', lambda: 'λ', mu: 'μ', pi: 'π', phi: 'φ', omega: 'ω', Omega: 'Ω', rho: 'ρ', sigma: 'σ', circ: '°', times: '×', cdot: '·', perp: '⊥', parallel: '∥', angle: '∠', triangle: '△', infty: '∞', pm: '±', le: '≤', ge: '≥', neq: '≠', approx: '≈', degree: '°' };
// الكتابة جوه الرسمة نص عادي: بنحوّل رموز LaTeX البسيطة لحروف
function label(v) {
    if (v == null || v === false) return '';
    const t = String(v)
        .replace(/\f(?=rac)/g, '\\f').replace(/\x08(?=eta|ar|ig)/g, '\\b').replace(/\t(?=heta|imes|au|riangle|ext)/g, '\\t')
        .replace(/\r(?=ho|ightarrow)/g, '\\r').replace(/\n(?=u\b|eq\b|abla)/g, '\\n')
        .replace(/\$/g, '')
        .replace(/\\(?:vec|overrightarrow|overline|bar|text|mathrm|mathbf)\s*\{([^{}]*)\}/g, '$1')
        .replace(/\\sqrt\s*\{([^{}]*)\}/g, '√$1').replace(/\\sqrt\s*/g, '√')
        .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '$1/$2')
        .replace(/\^\s*\{?\s*\\circ\s*\}?/g, '°')
        .replace(/\\([A-Za-z]+)/g, (m, c) => (TEX[c] != null ? TEX[c] : c))
        .replace(/_\{?(\d)\}?/g, (m, d) => SUB[d]).replace(/\^\{?(\d)\}?/g, (m, d) => SUP[d])
        .replace(/[{}\\]/g, '').replace(/'/g, '′');
    return Array.from(xmlSafe(t).trim()).slice(0, 60).join('');
}

/* ---------- متجهات ---------- */
const add = (a, b) => [a[0] + b[0], a[1] + b[1], (a[2] || 0) + (b[2] || 0)];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], (a[2] || 0) - (b[2] || 0)];
const mul = (a, k) => [a[0] * k, a[1] * k, (a[2] || 0) * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + (a[2] || 0) * (b[2] || 0);
const len = a => Math.hypot(a[0], a[1], a[2] || 0);
const unit = a => { const l = len(a); return l > 1e-9 ? mul(a, 1 / l) : [0, 0, 0]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mean = l => mul(l.reduce(add, [0, 0, 0]), 1 / (l.length || 1));
const polar = (c, r, deg) => { const t = deg * Math.PI / 180; return [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t), c[2] || 0]; };
function lineHit(a, b, c, d) { // تقاطع المستقيمين AB و CD (في المستوى أو في الفراغ)
    const u = sub(b, a), v = sub(d, c), w = sub(a, c), A = dot(u, u), M = dot(u, v), C = dot(v, v), den = A * C - M * M;
    if (!(den > 1e-9 * A * C)) return null;
    const D = dot(u, w), E = dot(v, w), p = add(a, mul(u, (M * E - C * D) / den)), q = add(c, mul(v, (A * E - M * D) / den));
    if (len(sub(p, q)) > 0.02 * Math.sqrt(Math.max(A, C))) return null; // متخالفين: مابيتقاطعوش
    return mean([p, q]);
}

/* ---------- النقط (ثابتة أو محسوبة من نقط تانية) ---------- */
function coords(v) {
    if (Array.isArray(v) && v.length >= 2 && v.length <= 3 && v.every(n => isNum(num(n)))) return v.map(n => num(n)).concat(v.length === 2 ? [0] : []);
    return null;
}
function derive(def, P) {
    const get = n => (typeof n === 'string' ? (P[n] ? P[n].p : undefined) : coords(n));
    const list = (v, n) => { if (!Array.isArray(v) || v.length < n) return null; const l = v.slice(0, n).map(get); return l.every(Boolean) ? l : null; };
    if (def.at != null) return get(def.at);
    if (def.x != null && def.y != null) return coords([def.x, def.y, def.z || 0]);
    if (def.on != null) { const c = get(def.on), r = num(def.r); return c && isNum(r) ? polar(c, r, num(def.deg != null ? def.deg : def.angle, 0)) : undefined; }
    if (def.from != null) { const c = get(def.from), d = num(def.dist != null ? def.dist : def.length); return c && isNum(d) ? polar(c, d, num(def.deg != null ? def.deg : def.angle, 0)) : undefined; }
    if (def.mid) { const l = list(def.mid, 2); return l ? mean(l) : undefined; }
    if (def.along) { const l = list(def.along, 2), t = num(def.along[2], 0.5); return l ? add(l[0], mul(sub(l[1], l[0]), t)) : undefined; }
    if (def.foot) { const l = list(def.foot, 3); if (!l) return; const d = sub(l[2], l[1]), q = dot(d, d); return q > 1e-12 ? add(l[1], mul(d, dot(sub(l[0], l[1]), d) / q)) : undefined; }
    if (def.reflect) { const l = list(def.reflect, 3); if (!l) return; const d = sub(l[2], l[1]), q = dot(d, d); if (q < 1e-12) return; const f = add(l[1], mul(d, dot(sub(l[0], l[1]), d) / q)); return sub(mul(f, 2), l[0]); }
    if (def.intersect) { const l = list(def.intersect, 4); return l ? lineHit(l[0], l[1], l[2], l[3]) || undefined : undefined; }
    if (def.centroid) { const l = list(def.centroid, 3); return l ? mean(l) : undefined; }
    if (def.incenter) { const l = list(def.incenter, 3); if (!l) return; const a = len(sub(l[1], l[2])), b = len(sub(l[0], l[2])), c = len(sub(l[0], l[1])); return mul(add(add(mul(l[0], a), mul(l[1], b)), mul(l[2], c)), 1 / (a + b + c || 1)); }
    if (def.circumcenter) {
        const l = list(def.circumcenter, 3); if (!l) return;
        const ab = sub(l[1], l[0]), ac = sub(l[2], l[0]), n = cross(ab, ac), q = dot(n, n);
        if (!(q > 1e-9 * dot(ab, ab) * dot(ac, ac))) return;
        return add(l[0], mul(add(mul(cross(n, ab), dot(ac, ac)), mul(cross(ac, n), dot(ab, ab))), 1 / (2 * q)));
    }
    if (def.tangent) { // نقطة التماس من نقطة خارجية على دايرة: [النقطة، المركز، نصف القطر، 1 أو -1]
        const l = list(def.tangent, 2), r = num(def.tangent[2]); if (!l || !isNum(r)) return;
        const v = sub(l[0], l[1]), d = len(v); if (d <= r) return;
        const base = Math.atan2(v[1], v[0]), off = Math.acos(r / d) * (num(def.tangent[3], 1) < 0 ? -1 : 1);
        return [l[1][0] + r * Math.cos(base + off), l[1][1] + r * Math.sin(base + off), 0];
    }
}
function resolvePoints(src, errors) {
    const P = {}, todo = [];
    Object.keys(src || {}).slice(0, 140).forEach(name => todo.push([name, src[name]]));
    let is3d = false;
    for (let pass = 0; pass < 8 && todo.length; pass++) {
        for (let i = 0; i < todo.length; i++) {
            const [name, def] = todo[i];
            let p = null, meta = {};
            if (Array.isArray(def)) p = coords(def);
            else if (def && typeof def === 'object') { p = derive(def, P); meta = def; }
            // [x,y,0] في رسمة مستوية ماتقلبهاش فراغية
            if (p && p.every(isNum)) { P[name] = { name, p, meta }; if (p[2]) is3d = true; todo.splice(i--, 1); }
        }
    }
    todo.forEach(t => errors.push('النقطة ' + t[0] + ' مش متعرّفة صح'));
    return { P, is3d };
}

/* ---------- أنواع العناصر ---------- */
const COMPONENTS = ['resistor', 'rheostat', 'battery', 'cell', 'switch', 'lamp', 'ammeter', 'voltmeter', 'galvanometer', 'ohmmeter', 'capacitor', 'inductor', 'coil', 'ac', 'diode', 'fuse'];
const TYPES = ['polygon', 'segment', 'segments', 'line', 'ray', 'vector', 'force', 'circle', 'arc', 'sector', 'ellipse', 'angle', 'right', 'dim', 'point', 'text', 'axes', 'plot', 'path', 'curve', 'axes3d', 'solid', 'box', 'cuboid', 'cube', 'pyramid', 'prism', 'tetrahedron', 'cylinder', 'cone', 'sphere', 'plane', 'hinge', 'roller', 'wall', 'ground', 'block', 'pulley', 'spring', 'rope', 'wire', 'lens', 'mirror'].concat(COMPONENTS);
const ALIAS = { seg: 'segment', rightangle: 'right', right_angle: 'right', dimension: 'dim', polyline: 'path', triangle: 'polygon', rectangle: 'polygon', arrow: 'vector', support: 'hinge', bulb: 'lamp', source: 'battery', semicircle: 'arc' };
function typeOf(it) {
    if (!it || typeof it !== 'object') return null;
    if (typeof it.type === 'string') { const t = it.type.toLowerCase(), n = ALIAS[t] || t; if (TYPES.indexOf(n) >= 0) return { t: n, v: it.points != null ? it.points : it.of != null ? it.of : it.at != null ? it.at : it.center }; }
    for (const key of Object.keys(it)) {
        const t = key.toLowerCase(), n = ALIAS[t] || (t === 'axes3d' ? 'axes3d' : t);
        if (TYPES.indexOf(n) >= 0 && !(n === 'text' && ('segment' in it || 'angle' in it))) return { t: n, v: it[key] };
    }
    return null;
}

/* ---------- متوازي مستطيلات متحدد بمقاساته ---------- */
const BOXES = ['box', 'cuboid', 'cube'];
const given8 = v => Array.isArray(v) && v.length === 8 && v.every(z => typeof z === 'string');
function boxCorners(e, origin) {
    const { it, v } = e, n0 = num(v, num(it.size, 3));
    const size = Array.isArray(v) ? v : Array.isArray(it.size) ? it.size : [n0, n0, n0];
    const dx = num(size[0], 3), dy = num(size[1], dx), dz = num(size[2], dx);
    let nm = it.names; if (typeof nm === 'string') nm = nm.split(/[\s,،]+/).filter(Boolean);
    const named = Array.isArray(nm) && nm.length === 8;
    return {
        names: named ? nm.map(String) : Array.from({ length: 8 }, (z, i) => '_b' + e.i + '_' + i),
        corners: [[dx, 0, 0], [dx, dy, 0], [0, dy, 0], [0, 0, 0], [dx, 0, dz], [dx, dy, dz], [0, dy, dz], [0, 0, dz]].map(c => add(origin || [0, 0, 0], c)),
        named
    };
}

/* ---------- لوحة الرسم ---------- */
let meter = null;
function textWidth(s, size) {
    try {
        if (meter === null) meter = document.createElement('canvas').getContext('2d') || false;
        if (meter) { meter.font = '600 ' + size + 'px ' + FONT; return meter.measureText(s).width; }
    } catch (e) { meter = false; }
    return s.length * size * 0.6;
}

function render(spec) {
    try { return draw(spec); } catch (e) { try { console.warn('figure', e); } catch (z) {} return null; }
}
function draw(spec) {
    if (typeof spec === 'string') spec = JSON.parse(spec);
    if (!spec || typeof spec !== 'object') return null;
    const errors = [];
    const items = arr(spec.items || spec.elements || spec.shapes).slice(0, 160);
    const parsed = [];
    items.forEach((it, i) => {
        const k = typeOf(it); if (!k) { errors.push('العنصر ' + (i + 1) + ' نوعه مش معروف'); return; }
        let item = it, v = k.v;
        // {"circle":{"center":"A","r":3}} زي {"circle":"A","r":3}
        if (v && typeof v === 'object' && !Array.isArray(v) && ['axes', 'plot', 'axes3d', 'text'].indexOf(k.t) < 0) {
            item = Object.assign({}, it, v);
            const first = [v.points, v.of, v.center, v.at].find(z => z != null);
            v = first != null ? first : typeof v.from === 'string' && typeof v.to === 'string' ? [v.from, v.to] : undefined;
        }
        parsed.push({ it: item, t: k.t, v, i });
    });
    const source = Object.assign({}, spec.points || {}), has = n => Object.prototype.hasOwnProperty.call(source, n);
    parsed.forEach(e => {
        if (BOXES.indexOf(e.t) < 0 || given8(e.v)) return;
        const o = e.it.origin || e.it.o, b = boxCorners(e, coords(o) || (typeof o === 'string' && has(o) ? coords(source[o]) : null));
        if (b.named) b.names.forEach((n, i) => { if (!has(n)) source[n] = b.corners[i]; });
    });
    const resolved = resolvePoints(source, errors), P = resolved.P;
    let is3d = resolved.is3d || parsed.some(e => ['axes3d', 'box', 'cylinder', 'cone', 'sphere'].indexOf(e.t) >= 0 && (e.t === 'axes3d' || e.t === 'box' || spec.space === '3d'));
    if (spec.space === '3d' || spec.dim === '3d') is3d = true;
    const proj = p => (is3d ? [p[1] - C3 * p[0], (p[2] || 0) - S3 * p[0]] : [p[0], p[1]]);

    // عنصر بيشاور على نقطة: اسم أو إحداثيات
    const pt = v => (typeof v === 'string' ? (P[v] ? P[v].p : null) : coords(v));
    const used = new Set(), centers = new Set(), solidEdges = new Map();
    const names = v => arr(v).forEach(n => { if (typeof n === 'string') used.add(n); });
    const pts = (v, min) => {
        let l = v;
        if (typeof l === 'string') l = P[l] ? [l] : Array.from(l); // "ABC" بدل ["A","B","C"]
        if (!Array.isArray(l)) return null;
        const out = l.map(pt);
        return out.length >= min && out.every(Boolean) ? out : null;
    };
    const keys = v => (typeof v === 'string' ? (P[v] ? [v] : Array.from(v)) : arr(v));

    /* المجسمات: بنجمع أحرفها الأول عشان نعرف المخفي منها */
    const solids = [];
    parsed.forEach(e => {
        const { it, t, v } = e;
        let faces = null;
        const ring = l => l.map((n, i) => [n, l[(i + 1) % l.length]]);
        if (t === 'solid') faces = arr(v).filter(f => Array.isArray(f) && f.length >= 3);
        else if (BOXES.indexOf(t) >= 0) {
            let n = given8(v) ? v : null;
            if (!n) {
                const c = boxCorners(e, pt(it.origin || it.o));
                n = c.names.map((name, i) => { if (!P[name]) P[name] = { name, p: c.corners[i], meta: {} }; return name; });
                is3d = true;
            }
            const b = n.slice(0, 4), tp = n.slice(4);
            faces = [b, tp].concat(ring(b).map((ed, i) => [ed[0], ed[1], tp[(i + 1) % 4], tp[i]]));
        } else if (t === 'pyramid') {
            const o = v && !Array.isArray(v) && typeof v === 'object' ? v : it;
            const base = keys(o.base || v), apex = o.apex || it.apex;
            if (base.length >= 3 && apex) faces = [base].concat(ring(base).map(ed => [ed[0], ed[1], apex]));
        } else if (t === 'tetrahedron') {
            const n = keys(v); if (n.length === 4) faces = [[n[0], n[1], n[2]], [n[0], n[1], n[3]], [n[1], n[2], n[3]], [n[0], n[2], n[3]]];
        } else if (t === 'prism') {
            const o = v && !Array.isArray(v) && typeof v === 'object' ? v : it;
            const base = keys(o.base), top = keys(o.top);
            if (base.length >= 3 && top.length === base.length) faces = [base, top].concat(ring(base).map((ed, i) => [ed[0], ed[1], top[(i + 1) % base.length], top[i]]));
        } else return;
        const fp = faces && faces.map(f => keys(f).map(pt));
        if (!fp || !fp.length || !fp.every(f => f.length >= 3 && f.every(Boolean))) { errors.push('المجسم (عنصر ' + (e.i + 1) + ') ناقص نقط'); return; }
        const verts = []; faces.forEach(f => keys(f).forEach(n => { if (verts.indexOf(n) < 0) verts.push(n); }));
        solids.push({ e, faces: faces.map(keys), verts });
        verts.forEach(n => { if (typeof n === 'string') used.add(n); });
    });
    const proj2 = p => (is3d ? [p[1] - C3 * p[0], (p[2] || 0) - S3 * p[0]] : proj(p));
    const edgeKey = (a, b) => [String(a), String(b)].sort().join('|');
    solids.forEach(s => {
        const center = mean(s.verts.map(pt));
        s.edges = new Map();
        s.faces.forEach(f => {
            const v = f.map(pt); let n = [0, 0, 0];
            for (let i = 0; i < v.length; i++) n = add(n, cross(v[i], v[(i + 1) % v.length]));
            if (dot(n, sub(mean(v), center)) < 0) n = mul(n, -1);
            const front = dot(n, [1, C3, S3]) > 1e-7 * (len(n) || 1);
            f.forEach((a, i) => { const b = f[(i + 1) % f.length], k = edgeKey(a, b), old = s.edges.get(k); s.edges.set(k, { a, b, front: front || !!(old && old.front) }); });
        });
        s.edges.forEach((v, k) => solidEdges.set(k, v));
    });

    /* ---------- مقاسات ---------- */
    let B = null; // حدود الشكل بإحداثيات المستوى
    const grow = q => { if (!q.every(isNum)) return; if (!B) B = [q[0], q[1], q[0], q[1]]; else { B[0] = Math.min(B[0], q[0]); B[1] = Math.min(B[1], q[1]); B[2] = Math.max(B[2], q[0]); B[3] = Math.max(B[3], q[1]); } };
    const see = p => grow(proj2(p));
    const axesItem = parsed.find(e => e.t === 'axes');
    const axisRange = (e, k, d) => { const o = e && e.v && typeof e.v === 'object' && !Array.isArray(e.v) ? e.v : e ? e.it : {}; const r = o && Array.isArray(o[k]) ? o[k] : null; const a = r ? num(r[0]) : NaN, b = r ? num(r[1]) : NaN; return isNum(a) && isNum(b) && b > a ? [a, b] : d; };
    const XR = axesItem ? axisRange(axesItem, 'x', [-5, 5]) : null;
    const compile = f => { if (typeof window.aixCompile !== 'function') return null; try { return window.aixCompile(String(f)); } catch (e) { return null; } };
    const plots = new Map();
    let YR = axesItem ? axisRange(axesItem, 'y', null) : null;
    parsed.forEach(e => {
        if (e.t !== 'plot') return;
        const o = e.v && typeof e.v === 'object' && !Array.isArray(e.v) ? e.v : e.it, f = compile(typeof e.v === 'string' ? e.v : o.f || o.expr);
        if (!f) { errors.push('الدالة في العنصر ' + (e.i + 1) + ' مش مفهومة'); return; }
        const a = num(o.from != null ? o.from : e.it.from, XR ? XR[0] : -5), b = num(o.to != null ? o.to : e.it.to, XR ? XR[1] : 5);
        if (!(b > a)) return;
        const s = []; for (let i = 0; i <= 240; i++) { const x = a + (b - a) * i / 240; let y; try { y = f(x); } catch (x2) { y = NaN; } s.push([x, y]); }
        plots.set(e, s);
    });
    if (axesItem && !YR) {
        const ys = []; plots.forEach(s => s.forEach(p => { if (isNum(p[1])) ys.push(p[1]); }));
        ys.sort((a, b) => a - b);
        let lo = ys.length ? ys[Math.floor(ys.length * 0.03)] : -5, hi = ys.length ? ys[Math.ceil(ys.length * 0.97) - 1] : 5;
        const m = (hi - lo || 2) * 0.12; YR = [Math.min(lo - m, 0), Math.max(hi + m, 0)];
    }

    /* مرحلة 1: الهيكل الأساسي (عشان نعرف حجم الشكل) */
    Object.keys(P).forEach(n => { if (!(P[n].meta && P[n].meta.hide) && !(axesItem && n.charAt(0) === '_')) see(P[n].p); });
    const radius = (e, c) => { let r = num(e.it.r != null ? e.it.r : e.it.radius); if (!isNum(r) && e.it.through) { const q = pt(e.it.through); if (q) r = len(sub(q, c)); } return r > 0 ? r : null; };
    const round = e => { // أنصاف أقطار الدوائر والمجسمات الدائرية
        const c = pt(e.v) || pt(e.it.center); if (!c) return null;
        return c;
    };
    parsed.forEach(e => {
        const { it, t } = e;
        if (t === 'circle' || t === 'arc' || t === 'sector') { const c = round(e), r = c && radius(e, c); if (r) for (let a = 0; a < 360; a += 15) { const from = num(it.from, 0), to = num(it.to, t === 'circle' ? 360 : 180); if (t === 'circle' || ((a - from) % 360 + 360) % 360 <= ((to - from) % 360 + 360) % 360 || to - from >= 360) see(polar(c, r, a)); } if (c && r && t !== 'circle') { see(polar(c, r, num(it.from, 0))); see(polar(c, r, num(it.to, 180))); } }
        else if (t === 'ellipse') { const c = round(e), rx = num(it.rx, num(it.a)), ry = num(it.ry, num(it.b)); if (c && rx > 0 && ry > 0) { see(add(c, [rx, ry, 0])); see(sub(c, [rx, ry, 0])); } }
        else if (t === 'cylinder' || t === 'cone' || t === 'sphere') { const c = round(e) || [0, 0, 0], r = num(it.r != null ? it.r : it.radius, 2), h = t === 'sphere' ? r : num(it.h != null ? it.h : it.height, r * 2), q = proj2(c); grow([q[0] - r, q[1] - (t === 'sphere' ? r : r * 0.34)]); grow([q[0] + r, q[1] + h + (t === 'cylinder' ? r * 0.34 : 0)]); }
        else if (t === 'axes') { see([XR[0], YR[0], 0]); see([XR[1], YR[1], 0]); }
        else if (t === 'plot') { (plots.get(e) || []).forEach(p => { if (isNum(p[1]) && (!axesItem || (p[1] >= YR[0] && p[1] <= YR[1]))) see([p[0], p[1], 0]); }); }
        else if (t === 'axes3d') { const L = axes3(e); see([0, 0, 0]); see([L[0], 0, 0]); see([0, L[1], 0]); see([0, 0, L[2]]); }
        else {
            const v = e.v;
            if (Array.isArray(v)) v.forEach(z => { const p = Array.isArray(z) && z.length && !isNum(num(z[0])) ? null : pt(z); if (p) see(p); });
            const p = pt(v); if (p) see(p);
            const q = pt(it.at); if (q) see(q);
        }
    });
    function axes3(e) { const o = e.v; const d = num(typeof o === 'number' ? o : null, 5); return Array.isArray(o) ? [num(o[0], d), num(o[1], d), num(o[2], d)] : o && typeof o === 'object' ? [num(o.x, 5), num(o.y, 5), num(o.z, 5)] : [d, d, d]; }
    if (!B) return null;
    const D = Math.max(B[2] - B[0], B[3] - B[1]) || 4; // حجم الشكل بوحداته

    /* القوى والأطوال الافتراضية بتتحسب من حجم الشكل */
    const forceOf = e => {
        const two = Array.isArray(e.v) && e.v.length === 2 && !coords(e.v) ? pts(e.v, 2) : null;
        if (two) return two;
        const a = pt(e.v) || pt(e.it.at); if (!a) return null;
        const to = pt(e.it.to); if (to) return [a, to];
        const deg = num(e.it.deg != null ? e.it.deg : e.it.angle != null ? e.it.angle : e.it.dir, -90), L = num(e.it.length, D * 0.28);
        const dir = coords(e.it.dir);
        if (dir && len(dir) > 0) { const step = mul(unit(dir), L); return e.it.into ? [sub(a, step), a] : [a, add(a, step)]; }
        // في الفراغية الزاوية محسوبة في مستوى الورقة (ص يمين، ع فوق)
        const at = g => (is3d ? add(a, [0, L * Math.cos(g * Math.PI / 180), L * Math.sin(g * Math.PI / 180)]) : polar(a, L, g));
        return e.it.into ? [at(deg + 180), a] : [a, at(deg)];
    };
    const blockOf = e => {
        const a = pt(e.v) || pt(e.it.at); if (!a) return null;
        const w = num(e.it.w, D * 0.2), h = num(e.it.h, D * 0.13), t = num(e.it.deg != null ? e.it.deg : e.it.angle, 0) * Math.PI / 180;
        const ex = [Math.cos(t), Math.sin(t), 0], ey = [-Math.sin(t), Math.cos(t), 0], at = (x, y) => add(add(a, mul(ex, x)), mul(ey, y));
        return { c: at(0, h / 2), q: [at(-w / 2, 0), at(w / 2, 0), at(w / 2, h), at(-w / 2, h)] };
    };
    parsed.forEach(e => {
        if (e.t === 'force') { const f = forceOf(e); if (f) f.forEach(see); }
        else if (e.t === 'block') { const b = blockOf(e); if (b) b.q.forEach(see); }
        else if (e.t === 'pulley') { const c = pt(e.v), r = num(e.it.r, D * 0.08); if (c) { see(add(c, [r, r, 0])); see(sub(c, [r, r, 0])); } }
        else if (e.t === 'line' || e.t === 'ray') { const l = pts(e.v, 2); if (l) { const d = unit(sub(l[1], l[0])); see(add(l[1], mul(d, D * 0.16))); if (e.t === 'line') see(sub(l[0], mul(d, D * 0.16))); } }
    });

    /* ---------- التحويل لإحداثيات الشاشة ---------- */
    let bw = B[2] - B[0], bh = B[3] - B[1];
    const free = !!axesItem && bw > 0 && bh > 0 && !parsed.some(e => ['circle', 'arc', 'sector', 'ellipse', 'angle', 'right', 'block', 'pulley'].indexOf(e.t) >= 0) && !(spec.equal || (axesItem.it.equal)) && (bw / bh > 1.7 || bw / bh < 0.75);
    // التوسيع للأشكال الرفيعة بس؛ في رسم الدالة بيخلي المنحنى مضغوط
    if (!free && bw < D * 0.15) { B[0] -= D * 0.08; B[2] += D * 0.08; bw = B[2] - B[0]; }
    if (!free && bh < D * 0.06) { B[1] -= D * 0.03; B[3] += D * 0.03; bh = B[3] - B[1]; }
    let kx = (W - 2 * PAD) / bw, ky = (MAXH - 2 * PAD) / bh;
    if (free) ky = (280 - 2 * PAD) / bh; else kx = ky = Math.min(kx, ky);
    const H = Math.max(MINH, bh * ky + 2 * PAD);
    const ox = (W - bw * kx) / 2, oy = (H - bh * ky) / 2;
    const S2 = q => [ox + (q[0] - B[0]) * kx, oy + (B[3] - q[1]) * ky];
    const S = p => S2(proj2(p));
    const center = S2([(B[0] + B[2]) / 2, (B[1] + B[3]) / 2]);
    const named = Object.keys(P).filter(n => n.charAt(0) !== '_' && !(P[n].meta && P[n].meta.hide));
    const mid = named.length >= 3 ? (() => { const l = named.map(n => S(P[n].p)); return [l.reduce((a, q) => a + q[0], 0) / l.length, l.reduce((a, q) => a + q[1], 0) / l.length]; })() : center;

    const back = [], front = [], top = [], obstacles = [], dots = [], labels = [], fixed = [], dims = [];
    let drawn = 0;
    const d = (l, closed) => l.map((q, i) => (i ? 'L' : 'M') + r1(q[0]) + ' ' + r1(q[1])).join('') + (closed ? 'Z' : '');
    // خط بإحداثيات الشاشة
    function stroke(l, o) {
        o = o || {};
        if (l.length < 2 || !l.every(q => q.every(isNum))) return;
        (o.layer || front).push('<path d="' + d(l, o.closed) + '" fill="' + (o.fill || 'none') + '"' + (o.fillOpacity != null ? ' fill-opacity="' + o.fillOpacity + '"' : '') +
            (o.noStroke ? ' stroke="none"' : ' stroke="' + (o.color || INK) + '" stroke-width="' + (o.width || 1.8) + '"') + (o.dash ? ' stroke-dasharray="6 5"' : '') + '/>');
        if (!o.noStroke && !o.ghost) for (let i = 1; i < l.length + (o.closed ? 1 : 0); i++) obstacles.push([l[i - 1][0], l[i - 1][1], l[i % l.length][0], l[i % l.length][1]]);
        drawn++;
    }
    const circlePts = (c, r, a0, a1) => { const out = [], from = a0 == null ? 0 : a0, to = a1 == null ? 360 : a1, n = Math.max(6, Math.ceil(Math.abs(to - from) / 4)); for (let i = 0; i <= n; i++) { const t = (from + (to - from) * i / n) * Math.PI / 180; out.push([c[0] + r * Math.cos(t), c[1] - r * Math.sin(t)]); } return out; };
    function head(tip, from, col, size) {
        const a = Math.atan2(tip[1] - from[1], tip[0] - from[0]), s = size || 10;
        const p1 = [tip[0] - s * Math.cos(a - 0.42), tip[1] - s * Math.sin(a - 0.42)], p2 = [tip[0] - s * Math.cos(a + 0.42), tip[1] - s * Math.sin(a + 0.42)];
        front.push('<path d="' + d([tip, p1, p2], true) + '" fill="' + (col || INK) + '"/>');
    }
    const sv = (a, b) => [b[0] - a[0], b[1] - a[1]];
    const sl = v => Math.hypot(v[0], v[1]);
    const su = v => { const l = sl(v) || 1; return [v[0] / l, v[1] / l]; };
    const go = (q, u, k) => [q[0] + u[0] * k, q[1] + u[1] * k];
    const mid2 = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    // العمودي على AB ناحية بعيدة عن مركز الشكل
    const outward = (a, b, from) => { const u = su(sv(a, b)), n = [-u[1], u[0]], m = mid2(a, b), c = from || mid; return (m[0] - c[0]) * n[0] + (m[1] - c[1]) * n[1] >= -0.01 ? n : [u[1], -u[0]]; };

    /* الكتابة: بتتجمع وتتوزع في الآخر في أفضل مكان فاضي */
    function put(text, cands, o) { const t = label(text); if (t) labels.push(Object.assign({ t, cands, prio: 3, size: FS, color: INK }, o)); }
    function along(text, a, b, o, gap) {
        const n = outward(a, b, o && o.from), w = textWidth(label(text), (o && o.size) || FS) / 2 + 2, h = FS * 0.62;
        const ext = Math.abs(n[0]) * w + Math.abs(n[1]) * h + (gap || 4);
        const c = [];
        [[0.5, 0], [0.35, 1.5], [0.65, 1.5], [0.22, 3], [0.78, 3]].forEach(([t, cost]) => {
            const m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
            c.push([go(m, n, ext), cost]); c.push([go(m, n, -ext), cost + 2.5]); c.push([go(m, n, ext + 9), cost + 3]);
        });
        put(text, c, o);
    }

    function solidStyle(it) { return { color: color(it.color), dash: !!it.dashed, width: num(it.width, null) || 1.8 }; }

    /* ---------- رسم كل عنصر ---------- */
    const handlers = {
        polygon(e) {
            const l = pts(e.v, 3); if (!l) return false;
            const q = l.map(S), o = solidStyle(e.it);
            names(keys(e.v));
            if (e.it.fill) stroke(q, { closed: true, noStroke: true, layer: back, fill: e.it.fill === true ? COLORS.blue : color(e.it.fill, COLORS.blue), fillOpacity: 0.1 });
            stroke(q, Object.assign({ closed: true }, o));
            if (e.it.label) put(e.it.label, [[[q.reduce((a, p) => a + p[0], 0) / q.length, q.reduce((a, p) => a + p[1], 0) / q.length], 0]], { prio: 1 });
        },
        segment(e) {
            const k = keys(e.v), l = pts(e.v, 2); if (!l) return false;
            names(k);
            const a = S(l[0]), b = S(l[1]), o = solidStyle(e.it), edge = k.length === 2 && solidEdges.get(edgeKey(k[0], k[1]));
            if (edge) { if (e.it.color) stroke([a, b], { color: o.color, width: 2.6, dash: !edge.front }); else drawn++; }
            else stroke([a, b], o);
            const u = su(sv(a, b)), n = [-u[1], u[0]], m = mid2(a, b);
            const ticks = Math.min(3, num(e.it.ticks, 0));
            for (let i = 0; i < ticks; i++) { const c = go(m, u, (i - (ticks - 1) / 2) * 4.5); stroke([go(c, n, 5.5), go(c, n, -5.5)], { color: o.color, ghost: true }); }
            const par = Math.min(3, num(e.it.parallel, 0));
            for (let i = 0; i < par; i++) { const c = go(m, u, (i - (par - 1) / 2) * 7 + 4); stroke([go(go(c, u, -7), n, 5), c, go(go(c, u, -7), n, -5)], { color: o.color, ghost: true }); }
            const ar = e.it.arrows;
            if (ar === 'end' || ar === 'both' || ar === true) head(b, a, o.color);
            if (ar === 'start' || ar === 'both') head(a, b, o.color);
            if (e.it.label) along(e.it.label, a, b, { color: o.color }, ticks || par ? 9 : 5);
        },
        segments(e) { let ok = false; arr(e.v).forEach(pair => { if (handlers.segment({ it: Object.assign({}, e.it, { label: '' }), v: pair }) !== false) ok = true; }); return ok; },
        rope(e) { return handlers.segment(e); },
        line(e) {
            const l = pts(e.v, 2); if (!l) return false;
            names(keys(e.v));
            const u = unit(sub(l[1], l[0])), a = S(sub(l[0], mul(u, D * 0.16))), b = S(add(l[1], mul(u, D * 0.16)));
            stroke([a, b], solidStyle(e.it));
            if (e.it.label) put(e.it.label, [[go(b, su(sv(a, b)), 12), 0], [go(a, su(sv(b, a)), 12), 1]], { color: color(e.it.color) });
        },
        ray(e) {
            const l = pts(e.v, 2); if (!l) return false;
            names(keys(e.v));
            const a = S(l[0]), b = S(add(l[1], mul(unit(sub(l[1], l[0])), D * 0.16))), col = color(e.it.color);
            stroke([a, b], solidStyle(e.it)); head(b, a, col);
            if (e.it.label) along(e.it.label, a, b, { color: col });
        },
        vector(e) {
            const l = pts(e.v, 2); if (!l) return false;
            const a = S(l[0]), b = S(l[1]), col = color(e.it.color, COLORS.blue);
            stroke([a, b], { color: col, width: 2.4, dash: !!e.it.dashed }); head(b, a, col, 11);
            if (e.it.label) along(e.it.label, a, b, { color: col, prio: 2 });
        },
        force(e) {
            const f = forceOf(e); if (!f) return false;
            const a = S(f[0]), b = S(f[1]), col = color(e.it.color, COLORS.red);
            stroke([a, b], { color: col, width: 2.4, dash: !!e.it.dashed }); head(b, a, col, 11);
            const tip = e.it.into ? a : b, u = su(e.it.into ? sv(b, a) : sv(a, b));
            if (e.it.label) {
                const w = textWidth(label(e.it.label), FS) / 2 + 3, ext = Math.abs(u[0]) * w + Math.abs(u[1]) * FS * 0.62 + 3, n = [-u[1], u[0]], m = go(tip, u, -14);
                put(e.it.label, [[go(tip, u, ext), 0], [go(m, n, w + 5), 1], [go(m, n, -w - 5), 1.2], [go(go(tip, u, ext), n, w), 3], [go(go(tip, u, ext), n, -w), 3]], { color: col, prio: 2 });
            }
        },
        circle(e) {
            const c = pt(e.v) || pt(e.it.center), r = c && radius(e, c); if (!r) return false;
            const q = []; for (let a = 0; a <= 360; a += 4) q.push(S(polar(c, r, a)));
            if (e.it.fill) stroke(q, { noStroke: true, layer: back, fill: color(e.it.fill, COLORS.blue), fillOpacity: 0.1, closed: true });
            stroke(q, solidStyle(e.it));
            if (typeof e.v === 'string' && e.it.center !== false) centers.add(e.v);
            if (e.it.label) put(e.it.label, [45, 135, -45, -135, 90].map((a, i) => [S(polar(c, r * 1.16, a)), i]), { color: color(e.it.color) });
        },
        arc(e) {
            const c = pt(e.v) || pt(e.it.center), r = c && radius(e, c); if (!r) return false;
            const from = num(e.it.from, 0); let to = num(e.it.to, 180); while (to <= from) to += 360;
            const q = []; for (let i = 0; i <= 80; i++) q.push(S(polar(c, r, from + (to - from) * i / 80)));
            stroke(q, solidStyle(e.it));
            if (e.it.arrow) head(q[80], q[76], color(e.it.color));
            if (e.it.label) put(e.it.label, [[S(polar(c, r * 1.15, (from + to) / 2)), 0], [S(polar(c, r * 0.82, (from + to) / 2)), 2]], { color: color(e.it.color) });
        },
        sector(e) {
            const c = pt(e.v) || pt(e.it.center), r = c && radius(e, c); if (!r) return false;
            const from = num(e.it.from, 0); let to = num(e.it.to, 90); while (to <= from) to += 360;
            const q = [S(c)]; for (let i = 0; i <= 60; i++) q.push(S(polar(c, r, from + (to - from) * i / 60)));
            stroke(q, { closed: true, noStroke: true, layer: back, fill: color(e.it.fill, COLORS.blue), fillOpacity: 0.14 });
            stroke(q, Object.assign({ closed: true }, solidStyle(e.it)));
            if (e.it.label) put(e.it.label, [[S(polar(c, r * 0.6, (from + to) / 2)), 0]], { prio: 1 });
        },
        ellipse(e) {
            const c = pt(e.v) || pt(e.it.center), rx = num(e.it.rx, num(e.it.a)), ry = num(e.it.ry, num(e.it.b)); if (!c || !(rx > 0 && ry > 0)) return false;
            const q = []; for (let a = 0; a <= 360; a += 4) { const t = a * Math.PI / 180; q.push(S(add(c, [rx * Math.cos(t), ry * Math.sin(t), 0]))); }
            stroke(q, solidStyle(e.it));
        },
        angle(e) {
            const l = pts(e.v, 3); if (!l) return false;
            const [a, v, b] = l, e1 = unit(sub(a, v)), e2 = unit(sub(b, v));
            const theta = Math.acos(Math.max(-1, Math.min(1, dot(e1, e2))));
            let w = sub(e2, mul(e1, dot(e1, e2)));
            if (len(w) < 1e-6) w = [-e1[1], e1[0], 0];
            w = unit(w);
            const sweep = e.it.reflex ? theta - 2 * Math.PI : theta;
            const vs = S(v), room = Math.min(sl(sv(vs, S(a))), sl(sv(vs, S(b))));
            const rp = num(e.it.radius, Math.max(13, Math.min(Math.abs(sweep) < 0.6 ? 36 : 24, room * 0.42)));
            const k = Math.sqrt(kx * ky), col = color(e.it.color, COLORS.teal);
            const arcs = Math.max(1, Math.min(3, num(e.it.arcs, 1)));
            const at = (t, r) => S(add(v, mul(add(mul(e1, Math.cos(t)), mul(w, Math.sin(t))), r / k)));
            for (let j = 0; j < arcs; j++) {
                const q = []; for (let i = 0; i <= 28; i++) q.push(at(sweep * i / 28, rp + j * 4));
                if (j === 0) stroke([vs].concat(q), { closed: true, noStroke: true, layer: back, fill: col, fillOpacity: 0.13 });
                stroke(q, { color: col, width: 1.5 });
            }
            if (e.it.label) {
                const half = textWidth(label(e.it.label), FS - 1) / 2, r0 = rp + arcs * 4 + Math.max(8, half * 0.75);
                put(e.it.label, [[at(sweep / 2, r0), 0], [at(sweep / 2, r0 + 10), 1], [at(sweep * 0.3, r0 + 4), 2], [at(sweep * 0.7, r0 + 4), 2], [at(sweep / 2, r0 + 22), 3], [at(sweep / 2, rp * 0.55), 6]], { color: col, size: FS - 1, prio: 1 });
            }
        },
        right(e) {
            const l = pts(e.v, 3); if (!l) return false;
            const [a, v, b] = l, e1 = unit(sub(a, v)), e2 = unit(sub(b, v)), vs = S(v);
            const k = Math.sqrt(kx * ky), size = Math.max(7, Math.min(12, Math.min(sl(sv(vs, S(a))), sl(sv(vs, S(b)))) * 0.3)) / k * (is3d ? 1.35 : 1);
            stroke([S(add(v, mul(e1, size))), S(add(v, mul(add(e1, e2), size))), S(add(v, mul(e2, size)))], { color: color(e.it.color), width: 1.4 });
        },
        dim(e) {
            const l = pts(e.v, 2); if (!l) return false;
            const a = S(l[0]), b = S(l[1]), n = outward(a, b);
            const given = num(e.it.offset);
            let off = 24, dirn = n;
            if (isNum(given) && given !== 0) { const u = su(sv(a, b)); const left = [u[1], -u[0]]; dirn = given > 0 ? left : [-left[0], -left[1]]; off = Math.abs(given) * Math.sqrt(kx * ky); }
            let p = go(a, dirn, off), q = go(b, dirn, off);
            const busy = () => dims.some(([m, n]) => {
                const u = su(sv(p, q)), L = sl(sv(p, q)), away = z => Math.abs((z[1] - p[1]) * u[0] - (z[0] - p[0]) * u[1]), on = z => (z[0] - p[0]) * u[0] + (z[1] - p[1]) * u[1];
                return away(m) < 14 && away(n) < 14 && Math.min(L, Math.max(on(m), on(n))) - Math.max(0, Math.min(on(m), on(n))) > 6;
            });
            for (let i = 0; i < 4 && busy(); i++) { off += 26; p = go(a, dirn, off); q = go(b, dirn, off); }
            dims.push([p, q]);
            stroke([go(a, dirn, 4), go(p, dirn, 5)], { color: SOFT, width: 1, ghost: true });
            stroke([go(b, dirn, 4), go(q, dirn, 5)], { color: SOFT, width: 1, ghost: true });
            stroke([p, q], { color: SOFT, width: 1.2 }); head(p, q, SOFT, 8); head(q, p, SOFT, 8);
            if (e.it.label) along(e.it.label, p, q, { color: INK, from: go(mid2(p, q), dirn, -30), prio: 2 }, 3);
        },
        point(e) {
            const p = pt(e.v); if (!p) return false;
            if (e.it.dot !== false) dots.push([S(p), color(e.it.color)]);
            if (e.it.label && !(typeof e.v === 'string' && label(e.it.label) === label(e.v))) {
                const q = S(p);
                put(e.it.label, around(q, textWidth(label(e.it.label), FS) / 2, e.it.pos), { color: color(e.it.color) });
            }
            drawn++;
        },
        text(e) {
            const p = pt(e.it.at) || pt([num(e.it.x), num(e.it.y)]); if (!p || !e.v) return false;
            const q = S(p), size = Math.max(10, Math.min(22, num(e.it.size, FS)));
            put(e.v, [[q, 0], [[q[0], q[1] - 14], 4], [[q[0], q[1] + 14], 4]], { size, color: color(e.it.color), prio: 0 });
            drawn++;
        },
        path(e) {
            let l = pts(e.v, 2); if (!l) return false;
            let q = l.map(S);
            const o = solidStyle(e.it);
            if (e.it.smooth && q.length > 2) {
                const s = [];
                for (let i = 0; i < q.length - 1; i++) {
                    const p0 = q[i - 1] || q[i], p1 = q[i], p2 = q[i + 1], p3 = q[i + 2] || q[i + 1];
                    for (let j = 0; j < 14; j++) { const t = j / 14, t2 = t * t, t3 = t2 * t; s.push([0, 1].map(c => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3))); }
                }
                s.push(q[q.length - 1]); stroke(s, o);
                if (e.it.arrows === 'end') head(s[s.length - 1], s[s.length - 4], o.color);
            } else {
                stroke(q, Object.assign({ closed: !!e.it.closed }, o));
                if (e.it.arrows === 'mid') for (let i = 1; i < q.length; i++) { const m = [q[i - 1][0] + (q[i][0] - q[i - 1][0]) * 0.56, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * 0.56]; head(m, q[i - 1], o.color); }
                else if (e.it.arrows === 'end') head(q[q.length - 1], q[q.length - 2], o.color);
            }
            if (e.it.label) put(e.it.label, [[[q[q.length - 1][0] + 14, q[q.length - 1][1] - 8], 0], [[q[q.length - 1][0] - 14, q[q.length - 1][1] - 10], 1]], { color: o.color });
        },
        curve(e) { return handlers.path({ it: Object.assign({ smooth: true }, e.it), v: e.v }); },
        wire(e) { const l = pts(e.v, 2); if (!l) return false; names(keys(e.v)); stroke(l.map(S), Object.assign(solidStyle(e.it), { closed: !!e.it.closed })); },
        axes(e) {
            const o = e.v && typeof e.v === 'object' && !Array.isArray(e.v) ? e.v : e.it;
            const lb = arr(o.labels || e.it.labels), grid = (o.grid != null ? o.grid : e.it.grid) !== false, numbers = (o.numbers != null ? o.numbers : e.it.numbers) !== false;
            const step = (r, px, given) => { if (num(given) > 0) return num(given); const raw = (r[1] - r[0]) / Math.max(2, Math.min(10, px / 34)), m = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / m; return (f > 5 ? 10 : f > 2 ? 5 : f > 1 ? 2 : 1) * m; };
            const sx = step(XR, (XR[1] - XR[0]) * kx, o.xstep), sy = step(YR, (YR[1] - YR[0]) * ky, o.ystep);
            const y0 = Math.max(YR[0], Math.min(0, YR[1])), x0 = Math.max(XR[0], Math.min(0, XR[1]));
            const fmt = v => String(Math.round(v * 1000) / 1000).replace('-', '−');
            const tick = (s, x, y) => { const w = textWidth(s, 12) / 2; fixed.push([x - w, y - 7, x + w, y + 7]); top.push(txt(s, x, y, 12, SOFT)); };
            for (let x = Math.ceil(XR[0] / sx) * sx, n = 0; x <= XR[1] + 1e-9 && n < 60; x += sx, n++) {
                if (grid) stroke([S([x, YR[0], 0]), S([x, YR[1], 0])], { color: GRID, width: 1, layer: back, ghost: true });
                if (numbers && Math.abs(x - x0) > sx / 3) { const q = S([x, y0, 0]); stroke([[q[0], q[1] - 3], [q[0], q[1] + 3]], { width: 1.2, ghost: true }); tick(fmt(x), q[0], q[1] + 12); }
            }
            for (let y = Math.ceil(YR[0] / sy) * sy, n = 0; y <= YR[1] + 1e-9 && n < 60; y += sy, n++) {
                if (grid) stroke([S([XR[0], y, 0]), S([XR[1], y, 0])], { color: GRID, width: 1, layer: back, ghost: true });
                if (numbers && Math.abs(y - y0) > sy / 3) { const q = S([x0, y, 0]); stroke([[q[0] - 3, q[1]], [q[0] + 3, q[1]]], { width: 1.2, ghost: true }); tick(fmt(y), q[0] - 7 - textWidth(fmt(y), 12) / 2, q[1]); }
            }
            const xa = S([XR[0], y0, 0]), xb = go(S([XR[1], y0, 0]), [1, 0], 10), ya = S([x0, YR[0], 0]), yb = go(S([x0, YR[1], 0]), [0, -1], 10);
            stroke([xa, xb], { width: 1.6 }); head(xb, xa, INK, 9); stroke([ya, yb], { width: 1.6 }); head(yb, ya, INK, 9);
            const nx = textWidth(label(lb[0] != null ? lb[0] : 'س'), FS) / 2, ny = textWidth(label(lb[1] != null ? lb[1] : 'ص'), FS) / 2;
            put(lb[0] != null ? lb[0] : 'س', [[[xb[0] + 2, xb[1] - 13], 0], [[xb[0] + nx + 6, xb[1]], 1], [[xb[0] + nx, xb[1] - 17], 2]], { prio: 0 });
            put(lb[1] != null ? lb[1] : 'ص', [[[yb[0] + ny + 8, yb[1] + 2], 0], [[yb[0], yb[1] - 11], 0.5], [[yb[0] + ny + 8, yb[1] - 9], 1], [[yb[0] - ny - 8, yb[1] - 4], 2]], { prio: 0 });
            if (numbers && XR[0] <= 0 && XR[1] >= 0 && YR[0] <= 0 && YR[1] >= 0) { const q = S([0, 0, 0]); put(o.origin != null ? o.origin : 'و', [[[q[0] - 11, q[1] + 12], 0], [[q[0] + 11, q[1] + 12], 1]], { size: 12, color: SOFT, prio: 4 }); }
        },
        plot(e) {
            const s = plots.get(e); if (!s) return false;
            const o = e.v && typeof e.v === 'object' && !Array.isArray(e.v) ? e.v : e.it, col = color(o.color || e.it.color, COLORS.blue);
            const lo = axesItem ? YR[0] : B[1], hi = axesItem ? YR[1] : B[3], m = (hi - lo) * 0.02;
            let run = [], best = null;
            const flush = () => { if (run.length > 1) { stroke(run, { color: col, width: 2.3, dash: !!(o.dashed || e.it.dashed) }); if (!best || run.length > best.length) best = run; } run = []; };
            let prev = null;
            s.forEach(([x, y]) => {
                const inside = isNum(y) && y >= lo - m && y <= hi + m;
                if (!inside || (prev != null && Math.abs(y - prev) > (hi - lo) * 0.7)) flush();
                if (inside) run.push(S([x, y, 0]));
                prev = isNum(y) ? y : null;
            });
            flush();
            const tag = o.label || e.it.label;
            if (tag && best) put(tag, [0.82, 0.68, 0.24, 0.95].map((t, i) => { const q = best[Math.floor((best.length - 1) * t)]; return [[q[0] + (i === 2 ? -18 : 18), q[1] - 12], i]; }), { color: col, prio: 2 });
        },
        axes3d(e) {
            const L = axes3(e), lb = arr(e.it.labels), o = S([0, 0, 0]);
            [[L[0], 0, 0], [0, L[1], 0], [0, 0, L[2]]].forEach((p, i) => {
                if (!(len(p) > 0)) return;
                const q = S(p), u = su(sv(o, q));
                stroke([o, q], { width: 1.4, color: SOFT }); head(q, o, SOFT, 9);
                put(lb[i] != null ? lb[i] : ['س', 'ص', 'ع'][i], [[go(q, u, 13), 0], [[q[0] + 13, q[1]], 1], [[q[0] - 13, q[1]], 1.5]], { color: SOFT, prio: 0 });
            });
        },
        plane(e) {
            const l = pts(e.v, 3); if (!l) return false;
            const q = l.map(S), col = color(e.it.color, COLORS.blue);
            stroke(q, { closed: true, noStroke: true, layer: back, fill: col, fillOpacity: 0.13 });
            stroke(q, { closed: true, color: col, width: 1.4, dash: !!e.it.dashed });
            names(keys(e.v));
            if (e.it.label) { const c = [q.reduce((a, p) => a + p[0], 0) / q.length, q.reduce((a, p) => a + p[1], 0) / q.length]; put(e.it.label, q.map((p, i) => [mid2(mid2(p, c), p), i]).concat([[c, 5]]), { color: col, prio: 1 }); }
        },
        cylinder(e) { return roundSolid(e, 'cylinder'); },
        cone(e) { return roundSolid(e, 'cone'); },
        sphere(e) { return roundSolid(e, 'sphere'); },
        hinge(e) { return support(e, false); },
        roller(e) { return support(e, true); },
        wall(e) { return hatched(e, false); },
        ground(e) { return hatched(e, true); },
        mirror(e) { return hatched(e, false); },
        block(e) {
            const b = blockOf(e); if (!b) return false;
            stroke(b.q.map(S), { closed: true, fill: '#dbeafe', color: color(e.it.color), width: 1.8 });
            if (e.it.label) put(e.it.label, [[S(b.c), 0]], { prio: 1 });
        },
        pulley(e) {
            const c = pt(e.v); if (!c) return false;
            const r = num(e.it.r, D * 0.08) * Math.sqrt(kx * ky), q = S(c);
            stroke(circlePts(q, r), { fill: '#e2e8f0' }); stroke(circlePts(q, Math.max(2, r * 0.68)), { color: SOFT, width: 1, ghost: true });
            dots.push([q, INK]); centers.add(typeof e.v === 'string' ? e.v : '');
            if (e.it.label) put(e.it.label, around(q, textWidth(label(e.it.label), FS) / 2, null, r + 4), {});
        },
        spring(e) {
            const l = pts(e.v, 2); if (!l) return false;
            const a = S(l[0]), b = S(l[1]), L = sl(sv(a, b)), u = su(sv(a, b)), n = [-u[1], u[0]], lead = Math.min(14, L * 0.14), q = [a, go(a, u, lead)], coils = 14, run = L - 2 * lead;
            for (let i = 0; i < coils; i++) q.push(go(go(a, u, lead + run * (i + 0.5) / coils), n, i % 2 ? -7 : 7));
            q.push(go(b, u, -lead), b); stroke(q, { color: color(e.it.color), width: 1.6 });
            if (e.it.label) along(e.it.label, a, b, {}, 10);
        },
        lens(e) {
            const l = pts(e.v, 2); if (!l) return false;
            const a = S(l[0]), b = S(l[1]), col = color(e.it.color, COLORS.blue), u = su(sv(a, b)), concave = /concave|مقعر|مفرق/i.test(String(e.it.kind || ''));
            stroke([a, b], { color: col, width: 2.6 });
            if (concave) { head(go(a, u, 10), go(a, u, 0), col, 12); head(go(b, u, -10), b, col, 12); } else { head(a, go(a, u, 12), col, 12); head(b, go(b, u, -12), col, 12); }
            if (e.it.label) put(e.it.label, [[go(a, u, -14), 0], [go(b, u, 14), 1]], { color: col });
        }
    };
    COMPONENTS.forEach(kind => { handlers[kind] = e => component(e, kind); });

    function around(q, halfW, pos, r) {
        const P2 = { right: 0, 'above-right': -45, above: -90, top: -90, 'above-left': -135, left: 180, 'below-left': 135, below: 90, bottom: 90, 'below-right': 45 };
        const away = Math.atan2(q[1] - mid[1], q[0] - mid[0]), want = P2[String(pos || '').toLowerCase()];
        const out = [];
        for (let i = 0; i < 16; i++) {
            const t = i * Math.PI / 8, u = [Math.cos(t), Math.sin(t)];
            const ext = Math.abs(u[0]) * halfW + Math.abs(u[1]) * FS * 0.55 + (r || 5);
            const diff = Math.abs(Math.atan2(Math.sin(t - (want != null ? want * Math.PI / 180 : away)), Math.cos(t - (want != null ? want * Math.PI / 180 : away))));
            const base = diff * (want != null ? 9 : Math.hypot(q[0] - mid[0], q[1] - mid[1]) < 6 ? 0.3 : 2);
            out.push([go(q, u, ext), base]); out.push([go(q, u, ext + 8), base + 3]);
        }
        return out;
    }
    function roundSolid(e, kind) {
        const c = pt(e.v) || pt(e.it.center) || [0, 0, 0], r0 = num(e.it.r != null ? e.it.r : e.it.radius, 2), h0 = num(e.it.h != null ? e.it.h : e.it.height, r0 * 2);
        if (!(r0 > 0)) return false;
        const k = Math.sqrt(kx * ky), r = r0 * k, h = h0 * k, o = S(c), ry = r * 0.32, col = color(e.it.color);
        const half = (cx, cy, a0, a1, dash) => { const q = []; for (let i = 0; i <= 44; i++) { const t = (a0 + (a1 - a0) * i / 44) * Math.PI / 180; q.push([cx + r * Math.cos(t), cy + ry * Math.sin(t)]); } stroke(q, { color: col, dash }); };
        if (kind === 'sphere') {
            const q = circlePts(o, r); stroke(q, { noStroke: true, layer: back, fill: COLORS.blue, fillOpacity: 0.07, closed: true }); stroke(q, { color: col });
            half(o[0], o[1], 0, 180, false); half(o[0], o[1], 180, 360, true);
        } else {
            const apexY = o[1] - h;
            half(o[0], o[1], 0, 180, false); half(o[0], o[1], 180, 360, true);
            if (kind === 'cylinder') { half(o[0], apexY, 0, 360, false); stroke([[o[0] - r, o[1]], [o[0] - r, apexY]], { color: col }); stroke([[o[0] + r, o[1]], [o[0] + r, apexY]], { color: col }); }
            else {
                stroke([[o[0] - r, o[1]], [o[0], apexY], [o[0] + r, o[1]]], { color: col });
                const apex = e.it.apex; if (typeof apex === 'string' && !P[apex]) { put(apex, [[[o[0], apexY - 12], 0]], { prio: 0 }); }
            }
        }
        if (e.it.center !== false) { dots.push([o, col]); if (typeof e.v === 'string') centers.add(e.v); }
        if (e.it.label) put(e.it.label, [[[o[0] + r + 14, o[1] - (kind === 'sphere' ? r * 0.6 : h / 2)], 0], [[o[0] - r - 14, o[1] - h / 2], 1]], {});
    }
    function hatch(a, b, n, col) {
        const u = su(sv(a, b)), L = sl(sv(a, b));
        for (let x = 4; x <= L; x += 8) { const p = go(a, u, x); stroke([p, go(go(p, n, 8), u, -6)], { color: col || SOFT, width: 1.1, ghost: true }); }
    }
    function hatched(e, isGround) {
        const l = pts(e.v, 2); if (!l) return false;
        const a = S(l[0]), b = S(l[1]), u = su(sv(a, b));
        let n = [-u[1], u[0]];
        const side = String(e.it.side || '').toLowerCase();
        const want = { left: [-1, 0], right: [1, 0], above: [0, -1], up: [0, -1], top: [0, -1], below: [0, 1], down: [0, 1], bottom: [0, 1] }[side] || (isGround ? [0.001, 1] : outward(a, b));
        if (n[0] * want[0] + n[1] * want[1] < 0) n = [-n[0], -n[1]];
        stroke([a, b], { color: color(e.it.color), width: 2.2 }); hatch(a, b, n);
        if (e.it.label) along(e.it.label, a, b, { from: go(mid2(a, b), n, 30) }, 6);
    }
    function support(e, roller) {
        const p = pt(e.v); if (!p) return false;
        const q = S(p), deg = num(e.it.deg != null ? e.it.deg : e.it.angle, -90) * Math.PI / 180, u = [Math.cos(deg), -Math.sin(deg)], n = [-u[1], u[0]], h = roller ? 12 : 16;
        const base = go(q, u, h);
        stroke([q, go(base, n, 10), go(base, n, -10)], { closed: true, fill: '#e2e8f0', width: 1.5 });
        let floor = base;
        if (roller) { [-5, 5].forEach(s => stroke(circlePts(go(go(base, u, 3.5), n, s), 3.2), { width: 1.3 })); floor = go(base, u, 7.2); }
        stroke([go(floor, n, 15), go(floor, n, -15)], { width: 1.8 }); hatch(go(floor, n, -15), go(floor, n, 15), u);
        stroke(circlePts(q, 2.8), { fill: PAPER, width: 1.4, ghost: true });
    }
    function component(e, kind) {
        const l = pts(e.v, 2); if (!l) return false;
        names(keys(e.v));
        const a = S(l[0]), b = S(l[1]), total = sl(sv(a, b)), u = su(sv(a, b)), n = [-u[1], u[0]], col = color(e.it.color), m = mid2(a, b);
        const want = { resistor: 46, rheostat: 46, battery: 28, cell: 9, switch: 34, lamp: 26, ammeter: 28, voltmeter: 28, galvanometer: 28, ohmmeter: 28, capacitor: 9, inductor: 46, coil: 46, ac: 28, diode: 18, fuse: 30 }[kind];
        const L = Math.min(want, total * 0.86), s = go(m, u, -L / 2), t = go(m, u, L / 2);
        const at = (x, y) => go(go(s, u, x), n, y);
        const line = (q, o) => stroke(q, Object.assign({ color: col, width: 1.8 }, o));
        line([a, s]); line([t, b]);
        let half = 9;
        if (kind === 'resistor' || kind === 'rheostat') {
            const q = [s]; for (let i = 0; i < 6; i++) q.push(at(L * (i + 0.5) / 6, i % 2 ? -7 : 7)); q.push(t); line(q);
            if (kind === 'rheostat') { const p1 = at(L * 0.12, 15), p2 = at(L * 0.9, -15); line([p1, p2], { width: 1.5 }); head(p2, p1, col, 8); half = 16; }
        } else if (kind === 'cell' || kind === 'battery') {
            const pair = x => { line([at(x, 6.5), at(x, -6.5)], { width: 3.6 }); line([at(x + Math.min(9, L), 13), at(x + Math.min(9, L), -13)], { width: 1.6 }); };
            pair(0); if (kind === 'battery') { line([at(10, 0), at(L - 10, 0)], { dash: true, width: 1.2 }); pair(L - Math.min(9, L)); }
            half = 14;
        } else if (kind === 'switch') {
            const open = e.it.open !== false && !e.it.closed;
            line([s, open ? at(L * 0.9, (n[1] < 0 || (n[1] === 0 && n[0] < 0) ? 1 : -1) * L * 0.46) : t], { width: 2 });
            [s, t].forEach(p => stroke(circlePts(p, 2.8), { fill: PAPER, color: col, width: 1.5, ghost: true }));
            half = open ? 17 : 6;
        } else if (kind === 'capacitor') { [0, L].forEach(x => line([at(x, 13), at(x, -13)], { width: 2.4 })); half = 14; }
        else if (kind === 'inductor' || kind === 'coil') {
            const q = []; for (let i = 0; i < 4; i++) for (let j = 0; j <= 10; j++) { const th = Math.PI * (1 - j / 10); q.push(at(L / 8 * (2 * i + 1) + L / 8 * Math.cos(th), L / 7.2 * Math.sin(th))); }
            line(q);
        } else if (kind === 'diode') { line([at(0, 9), at(L, 0), at(0, -9)], { closed: true, fill: col }); line([at(L, 9), at(L, -9)], { width: 2.4 }); }
        else if (kind === 'fuse') { line([at(0, 6), at(L, 6), at(L, -6), at(0, -6)], { closed: true }); line([s, t], { width: 1.2 }); }
        else {
            const r = L / 2; stroke(circlePts(m, r), { color: col, fill: PAPER });
            half = r;
            if (kind === 'lamp') [45, 135].forEach(g => { const c = Math.cos(g * Math.PI / 180) * r, sn = Math.sin(g * Math.PI / 180) * r; line([[m[0] - c, m[1] - sn], [m[0] + c, m[1] + sn]], { width: 1.5 }); });
            else if (kind === 'ac') { const q = []; for (let i = 0; i <= 24; i++) q.push([m[0] - r * 0.6 + r * 1.2 * i / 24, m[1] - Math.sin(i / 24 * 2 * Math.PI) * r * 0.36]); stroke(q, { color: col, width: 1.5, ghost: true }); }
            else top.push(txt({ ammeter: 'A', voltmeter: 'V', galvanometer: 'G', ohmmeter: 'Ω' }[kind], m[0], m[1], 14, col));
        }
        if (e.it.label) along(e.it.label, a, b, { color: col, prio: 2 }, half + 2);
    }

    /* المجسمات متعددة الأوجه */
    solids.forEach(s => {
        const it = s.e.it, col = color(it.color);
        if (it.fill) s.faces.forEach(f => stroke(f.map(n => S(pt(n))), { closed: true, noStroke: true, layer: back, fill: color(it.fill, COLORS.blue), fillOpacity: 0.05 }));
        // المخفي الأول عشان الظاهر يبقى فوقه
        Array.from(s.edges.values()).sort((a, b) => a.front - b.front).forEach(ed => stroke([S(pt(ed.a)), S(pt(ed.b))], { color: ed.front ? col : SOFT, dash: !ed.front, width: ed.front ? 1.9 : 1.4 }));
    });

    // خطوط الأبعاد في الآخر ومن الأقصر للأطول
    const span = e => { const l = pts(e.v, 2); return l ? len(sub(l[1], l[0])) : 0; };
    parsed.filter(e => e.t !== 'dim').concat(parsed.filter(e => e.t === 'dim').sort((a, b) => span(a) - span(b))).forEach(e => {
        if (!handlers[e.t]) return;
        let ok;
        try { ok = handlers[e.t](e); } catch (x) { ok = false; }
        if (ok === false) errors.push('العنصر ' + (e.i + 1) + ' (' + e.t + ') ناقص بيانات أو بيشاور على نقطة مش موجودة');
    });

    /* أسماء النقط */
    if (spec.labels !== false) named.forEach(n => {
        const o = P[n], meta = o.meta || {};
        const q = S(o.p);
        const lonely = !used.has(n);
        if (meta.dot === true || (meta.dot !== false && (centers.has(n) || lonely))) dots.push([q, color(meta.color)]);
        const text = meta.label != null ? meta.label : meta.name != null ? meta.name : n;
        if (!label(text)) return;
        put(text, around(q, textWidth(label(text), FS) / 2, meta.pos), { prio: 2.5, color: color(meta.color), bold: true });
    });
    else named.forEach(n => { const m = P[n].meta || {}; if (m.dot === true) dots.push([S(P[n].p), color(m.color)]); });
    if (!drawn) return null;

    function txt(s, x, y, size, col, bold) {
        const rtl = /[ؠ-يٮ-ۓא-ת]/.test(s); // علامة زي «،» لوحدها ماتقلبش اتجاه الأرقام
        return '<text x="' + r1(x) + '" y="' + r1(y + size * 0.35) + '" text-anchor="middle" font-size="' + size + '" font-weight="' + (bold ? 700 : 600) + '" fill="' + col + '"' + (rtl ? ' direction="rtl"' : ' direction="ltr"') +
            ' paint-order="stroke" stroke="' + PAPER + '" stroke-width="3.6" stroke-linejoin="round">' + esc(s) + '</text>';
    }

    /* ---------- توزيع الكتابة ---------- */
    const boxes = [];
    dots.forEach(([q]) => boxes.push([q[0] - 3.5, q[1] - 3.5, q[0] + 3.5, q[1] + 3.5, 1]));
    const hits = (s, b) => { // الخط بيعدي من الصندوق؟
        let t0 = 0, t1 = 1; const dx = s[2] - s[0], dy = s[3] - s[1];
        const p = [-dx, dx, -dy, dy], q = [s[0] - b[0], b[2] - s[0], s[1] - b[1], b[3] - s[1]];
        for (let i = 0; i < 4; i++) {
            if (Math.abs(p[i]) < 1e-9) { if (q[i] < 0) return false; continue; }
            const r = q[i] / p[i];
            if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
        }
        return true;
    };
    let ext = [0, 0, W, H];
    fixed.forEach(b => { boxes.push(b); ext = [Math.min(ext[0], b[0] - 5), Math.min(ext[1], b[1] - 5), Math.max(ext[2], b[2] + 5), Math.max(ext[3], b[3] + 5)]; });
    labels.sort((a, b) => a.prio - b.prio).forEach(l => {
        const hw = textWidth(l.t, l.size) / 2 + 1.5, hh = l.size * 0.56;
        let best = null, bestCost = Infinity;
        for (const [c, base] of l.cands) {
            if (!c.every(isNum)) continue;
            const b = [c[0] - hw, c[1] - hh, c[0] + hw, c[1] + hh];
            let cost = base;
            for (const s of obstacles) if (hits(s, b)) { cost += 4; if (cost > bestCost) break; }
            for (const o of boxes) { const ow = Math.min(b[2], o[2]) - Math.max(b[0], o[0]), oh = Math.min(b[3], o[3]) - Math.max(b[1], o[1]); if (ow > 0 && oh > 0) cost += (o[4] ? 8 : 30) + ow * oh / 6; }
            cost += (Math.max(0, -b[0]) + Math.max(0, b[2] - W) + Math.max(0, -b[1]) + Math.max(0, b[3] - H)) * 0.25;
            if (cost < bestCost) { bestCost = cost; best = { c, b }; }
        }
        if (!best) return;
        boxes.push(best.b);
        ext = [Math.min(ext[0], best.b[0] - 5), Math.min(ext[1], best.b[1] - 5), Math.max(ext[2], best.b[2] + 5), Math.max(ext[3], best.b[3] + 5)];
        top.push(txt(l.t, best.c[0], best.c[1], l.size, l.color, l.bold));
    });
    const dotSvg = dots.map(([q, c]) => '<circle cx="' + r1(q[0]) + '" cy="' + r1(q[1]) + '" r="3" fill="' + c + '"/>').join('');
    const vw = r1(ext[2] - ext[0]), vh = r1(ext[3] - ext[1]);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + r1(ext[0]) + ' ' + r1(ext[1]) + ' ' + vw + ' ' + vh + '" width="' + Math.round(vw * 2) + '" height="' + Math.round(vh * 2) + '" font-family="' + FONT + '">' +
        '<rect x="' + r1(ext[0]) + '" y="' + r1(ext[1]) + '" width="' + vw + '" height="' + vh + '" fill="' + PAPER + '"/>' +
        '<g stroke-linecap="round" stroke-linejoin="round">' + back.join('') + front.join('') + '</g>' + dotSvg + top.join('') + '</svg>';
    return { svg, url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), w: vw, h: vh, errors };
}

window.CoachFigure = { render };
})();
