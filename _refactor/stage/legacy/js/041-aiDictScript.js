
/* ===== نظام التصحيح الصوتي الذكي: 3 مراحل منفصلة =====
   1) التفريغ: محركات aiMic (Gemini/المتصفح/أندرويد) — بيطلّع النص الخام
   2) القواعد: AI_DICT_RULES (قاموس مصطلحات + رموز برمجة + تعبيرات رياضية) — بدون نموذج لغوي
   3) السياق: aiMicFixCompute (نموذج لغوي بيفهم الجملة كاملة)
   كل مرحلة بتتقيّم لوحدها: AI_DICT.last فيه raw / ruled / llm / final، وAI_DICT.test() بيجرّب حالات القواعد في الكونسول */
/* ===== طبقة القواعد (المرحلة 2): قاموس مصطلحات + رموز برمجة + تعبيرات رياضية — من غير أي نموذج لغوي ===== */
(function (root) {
'use strict';
function norm(s) {
    return String(s == null ? '' : s)
        .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
        .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
        .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
}
const NUM_RAW = {
    'صفر':0,'واحد':1,'واحدة':1,'اتنين':2,'اثنين':2,'ثنتين':2,'تلاتة':3,'ثلاثة':3,'تلات':3,'ثلاث':3,
    'اربعة':4,'أربعة':4,'اربع':4,'خمسة':5,'خمس':5,'ستة':6,'ست':6,'سبعة':7,'سبع':7,
    'تمانية':8,'ثمانية':8,'تمنية':8,'ثماني':8,'تسعة':9,'تسع':9,'عشرة':10,
    'حداشر':11,'احداشر':11,'اتناشر':12,'اطناشر':12,'تلتاشر':13,'تلاتاشر':13,'اربعتاشر':14,'خمستاشر':15,
    'ستاشر':16,'سبعتاشر':17,'تمنتاشر':18,'تسعتاشر':19,
    'عشرين':20,'تلاتين':30,'ثلاثين':30,'اربعين':40,'خمسين':50,'ستين':60,'سبعين':70,'تمانين':80,'ثمانين':80,'تسعين':90,
    'مية':100,'مائة':100,'ميتين':200,'مئتين':200,'تلتمية':300,'ثلاثمائة':300,'ربعمية':400,'أربعمائة':400,
    'خمسمية':500,'خمسمائة':500,'ستمية':600,'ستمائة':600,'سبعمية':700,'سبعمائة':700,'تمنمية':800,'ثمانمائة':800,
    'تسعمية':900,'تسعمائة':900,'ألف':1000,'الف':1000,'ألفين':2000
};
const NUMS = {}; Object.keys(NUM_RAW).forEach(k => { NUMS[norm(k)] = NUM_RAW[k]; });
const OPS = { 'زائد':'+','زايد':'+','جمع':'+','ناقص':'−','طرح':'−','ضرب':'×','مضروب':'×','مقسوم':'÷','قسمة':'÷','تقسيم':'÷' };
const OPM = {}; Object.keys(OPS).forEach(k => { OPM[norm(k)] = OPS[k]; });
const EQS = {}; ['يساوي','بيساوي','تساوي','بتساوي'].forEach(k => { EQS[norm(k)] = 1; });
const VARS = {}; [['اكس','x'],['ايكس','x'],['واي','y'],['زد','z']].forEach(p => { VARS[norm(p[0])] = p[1]; });
const SUP = { '2':'²', '3':'³' };
const PUNCT_L = /^[«"'(\[]+/, PUNCT_R = /[.,،؟?!:؛;»"')\]]+$/;

/* ---- قاموس المصطلحات: عبارات منطوقة → الصيغة الرسمية (بس اللي مفيهوش لبس) ---- */
const TERMS_RAW = [
    ['كلود','Claude'],['كلاود','Claude'],['شات جي بي تي','ChatGPT'],['تشات جي بي تي','ChatGPT'],['شات جيبيتي','ChatGPT'],
    ['جيميني','Gemini'],['جيمني','Gemini'],['اوبن اي اي','OpenAI'],['اوبن ايه اي','OpenAI'],['اوبن اي آي','OpenAI'],
    ['انثروبيك','Anthropic'],['انثروبك','Anthropic'],['ديب سيك','DeepSeek'],
    ['جافا سكريبت','JavaScript'],['جافاسكريبت','JavaScript'],['جافا سكربت','JavaScript'],['تايب سكريبت','TypeScript'],
    ['بايثون','Python'],['رياكت','React'],['نود جي اس','Node.js'],['نود جيه اس','Node.js'],
    ['اتش تي ام ال','HTML'],['سي اس اس','CSS'],['جيت هاب','GitHub'],['فايربيز','Firebase'],['فاير بيز','Firebase'],
    ['اوكي','OK'],['اوكيه','OK'],['اوكاي','OK'],['ايه بي اي','API'],['اي بي اي','API'],['اس كيو ال','SQL'],['جي سون','JSON'],['كلاود فلير','Cloudflare'],['كلاودفلير','Cloudflare']
];
const TERMS = TERMS_RAW.map(p => ({ k: norm(p[0]).split(' '), v: p[1] })).sort((a, b) => b.k.length - a.k.length);
/* أسماء ممكن تبقى كلمات/أسماء أشخاص عادية: ماتتحوّلش إلا لو فيه سياق تقني/ذكاء اصطناعي أو اسم تقني تاني معاها */
const AMBIG = { 'Claude': 1, 'Python': 1, 'React': 1 };
const AI_CTX = /(ذكاء|اصطناعي|نموذج|موديل|شات|بوت|مساعد|برومبت|prompt|chatgpt|gemini|claude|openai|anthropic|deepseek|\bai\b|api|كود|برمج|دال[هة]|فانكشن|كلاس|متغير|تطبيق|سكريبت|مكتبه|فريم ?ورك|سيرفر|الذكاء)/i;

/* ---- رموز البرمجة: بتتطبّق بس لو السياق برمجي ---- */
const CODE_RAW = [
    ['يساوي يساوي يساوي','==='],['يساوي يساوي','=='],['لا يساوي','!='],['فاصلة منقوطة',';'],
    ['فتح قوس مجعد','{'],['افتح قوس مجعد','{'],['قفل قوس مجعد','}'],['اقفل قوس مجعد','}'],
    ['فتح قوس','('],['افتح قوس','('],['قفل قوس',')'],['اقفل قوس',')'],['قوس مفتوح','('],['قوس مقفول',')']
];
const CODE = CODE_RAW.map(p => ({ k: norm(p[0]).split(' '), v: p[1] })).sort((a, b) => b.k.length - a.k.length);
const CODE_CTX = /(كود|داله|فانكشن|متغير|سكريبت|برمج|سطر|function|const|let|var|import|npm|javascript|typescript|python|html|css|sql|api|json|react|node)/i;

function splitTok(t) {
    const pre = (t.match(PUNCT_L) || [''])[0];
    const rest = t.slice(pre.length);
    const suf = (rest.match(PUNCT_R) || [''])[0];
    return { pre: pre, core: rest.slice(0, rest.length - suf.length), suf: suf };
}
function replacePhrases(toks, table, kind, changes) {
    const out = [];
    for (let i = 0; i < toks.length;) {
        const n = norm(toks[i].core).toLowerCase();
        let hit = null;
        for (const e of table) {
            if (i + e.k.length > toks.length) continue;
            let ok = true;
            for (let j = 0; j < e.k.length; j++) {
                const tj = toks[i + j];
                if (norm(tj.core).toLowerCase() !== e.k[j] || (j < e.k.length - 1 && tj.suf)) { ok = false; break; }
            }
            if (ok) { hit = e; break; }
        }
        if (hit) {
            const first = toks[i], last = toks[i + hit.k.length - 1];
            changes.push({ kind: kind, from: toks.slice(i, i + hit.k.length).map(x => x.core).join(' '), to: hit.v });
            out.push({ pre: first.pre, core: hit.v, suf: last.suf, done: true });
            i += hit.k.length;
        } else { out.push(toks[i]); i++; }
    }
    return out;
}

/* ---- الرياضيات ---- */
function classify(toks, i) {
    const t = toks[i]; if (t.done) return null;
    const c = norm(t.core);
    if (!c) return null;
    if (/^[0-9]+([.,][0-9]+)?$/.test(c)) return { t:'num', v:c.replace(',', '.'), n:1 };
    if (Object.prototype.hasOwnProperty.call(NUMS, c)) {
        let total = NUMS[c], n = 1;
        while (i + n < toks.length && !toks[i + n - 1].suf) {
            const nx = norm(toks[i + n].core);
            if (nx[0] !== 'و' || Object.prototype.hasOwnProperty.call(NUMS, nx)) break;
            const v = NUMS[nx.slice(1)];
            if (v === undefined) break;
            const okAdd = (total < 10 && v >= 20 && v < 100 && v % 10 === 0) ||
                          (total >= 100 && total % 100 === 0 && v < 100) ||
                          (total >= 1000 && total % 1000 === 0 && v < 1000);
            if (!okAdd) break;
            total += v; n++;
        }
        return { t:'num', v:String(total), n:n };
    }
    if (VARS[c]) return { t:'var', v:VARS[c], n:1 };
    if (Object.prototype.hasOwnProperty.call(OPM, c)) {
        let n = 1;
        if (OPM[c] === '×' && i + 1 < toks.length && norm(toks[i + 1].core) === 'في') n = 2;
        if (OPM[c] === '÷' && i + 1 < toks.length && norm(toks[i + 1].core) === 'علي') n = 2;
        return { t:'op', v:OPM[c], n:n };
    }
    if (EQS[c]) return { t:'eq', v:'=', n:1 };
    if (c === 'تربيع') return { t:'pow', v:'²', n:1 };
    if (c === 'تكعيب') return { t:'pow', v:'³', n:1 };
    if (c === 'اس') return { t:'powup', v:'', n:1 };
    if (c === 'الجذر' || c === 'جذر') {
        let n = 1;
        if (i + n < toks.length && /^(التربيعي|تربيعي)$/.test(norm(toks[i + n].core))) n++;
        if (i + n + 1 < toks.length && norm(toks[i + n].core) === 'ل') n++;
        return { t:'sqrt', v:'√', n:n };
    }
    return null;
}
function lamNum(toks, i) { // «لتسعة» = ل + تسعة
    const c = norm(toks[i].core);
    if (c.length > 2 && c[0] === 'ل' && !Object.prototype.hasOwnProperty.call(NUMS, c)) {
        const r = c.slice(1);
        if (Object.prototype.hasOwnProperty.call(NUMS, r)) return NUMS[r];
        if (/^[0-9]+$/.test(r)) return Number(r);
    }
    return null;
}
function mathPass(toks, changes) {
    const items = [];
    for (let i = 0; i < toks.length;) {
        const it = classify(toks, i);
        if (it) { it.s = i; it.e = i + it.n; items.push(it); i += it.n; }
        else {
            const ln = lamNum(toks, i);
            if (ln !== null && items.length && items[items.length - 1].t === 'sqrt' && items[items.length - 1].e === i) {
                items.push({ t:'num', v:String(ln), n:1, s:i, e:i + 1, lam:true }); i++;
            } else { items.push({ t:'x', s:i, e:i + 1 }); i++; }
        }
    }
    function suffixBreak(it) { return !!toks[it.e - 1].suf; }
    function parseOperand(p) {
        let s = '', q = p, hadSqrt = false, hadPow = false;
        if (items[q] && items[q].t === 'sqrt') { s += '√'; q++; hadSqrt = true; if (items[q] && items[q].t === 'x') return null; }
        const a = items[q]; if (!a) return null;
        if (a.t === 'num') {
            s += a.v; q++;
            if (items[q] && items[q].t === 'var' && !suffixBreak(a)) { s += items[q].v; q++; }
        } else if (a.t === 'var') { s += a.v; q++; }
        else return null;
        while (items[q] && !suffixBreak(items[q - 1])) {
            if (items[q].t === 'pow') { s += items[q].v; q++; hadPow = true; }
            else if (items[q].t === 'powup' && items[q + 1] && items[q + 1].t === 'num') {
                const d = items[q + 1].v; s += SUP[d] || ('^' + d); q += 2; hadPow = true;
            } else break;
        }
        return { s: s, q: q, meaningful: hadSqrt || hadPow };
    }
    function parseExpr(p) {
        let o = parseOperand(p); if (!o) return null;
        let parts = [o.s], q = o.q, meaningful = o.meaningful;
        while (items[q] && (items[q].t === 'op' || items[q].t === 'eq') && !suffixBreak(items[q - 1])) {
            const o2 = parseOperand(q + 1); if (!o2) break;
            parts.push(items[q].v, o2.s); q = o2.q; meaningful = true;
        }
        return { s: parts.join(' '), q: q, meaningful: meaningful };
    }
    const out = [];
    for (let p = 0; p < items.length;) {
        const r = items[p].t === 'x' ? null : parseExpr(p);
        if (r && r.meaningful) {
            const first = toks[items[p].s], last = toks[items[r.q - 1].e - 1];
            const from = toks.slice(items[p].s, items[r.q - 1].e).map(x => x.core).join(' ');
            changes.push({ kind: 'math', from: from, to: r.s });
            out.push({ pre: first.pre, core: r.s, suf: last.suf, done: true });
            p = r.q;
        } else {
            for (let k = items[p].s; k < items[p].e; k++) out.push(toks[k]);
            p++;
        }
    }
    return out;
}

function applyRules(text) {
    const raw = String(text == null ? '' : text);
    const changes = [];
    let toks = raw.trim().split(/\s+/).filter(Boolean).map(splitTok);
    if (!toks.length) return { text: raw, changes: changes };
    toks = replacePhrases(toks, TERMS, 'term', changes);
    (function () { // رجّع الأسماء الملتبسة لو مفيش سياق يدعمها
        const solid = changes.filter(c => c.kind === 'term' && !AMBIG[c.to]).length;
        const amb = changes.filter(c => c.kind === 'term' && AMBIG[c.to]);
        if (!amb.length) return;
        const ctx = solid > 0 || amb.length > 1 || AI_CTX.test(norm(raw) + ' ' + raw);
        if (ctx) return;
        toks.forEach(tk => { if (tk.done && AMBIG[tk.core]) { const c = changes.find(x => x.to === tk.core && x.kind === 'term'); tk.core = c.from; tk.done = false; } });
        for (let i = changes.length - 1; i >= 0; i--) if (changes[i].kind === 'term' && AMBIG[changes[i].to]) changes.splice(i, 1);
    })();
    const joined = toks.map(t => t.core).join(' ');
    if (CODE_CTX.test(norm(joined))) toks = replacePhrases(toks, CODE, 'code', changes);
    toks = mathPass(toks, changes);
    if (!changes.length) return { text: raw, changes: changes };
    return { text: toks.map(t => t.pre + t.core + t.suf).join(' '), changes: changes };
}
root.AI_DICT_RULES = { apply: applyRules, norm: norm };
if (typeof module !== 'undefined') module.exports = root.AI_DICT_RULES;
})(typeof window !== 'undefined' ? window : globalThis);

window.AI_DICT = {
    last: null,
    rules: function (text) { return AI_DICT_RULES.apply(text); },
    llm: function (ruled, raw) { return aiMicFixCompute(ruled, raw); },
    run: async function (raw) {
        const r = this.rules(raw);
        let llm = '';
        try { llm = await this.llm(r.text, raw); } catch (e) { llm = ''; }
        const ok = !!(llm && llm.trim());
        const res = { raw: raw, ruled: r.text, changes: r.changes, llm: ok ? llm.trim() : '', final: ok ? llm.trim() : r.text, llmOk: ok };
        this.last = res;
        return res;
    },
    test: function () {
        const cases = [['واحد زائد واحد', '1 + 1'], ['خمسة ناقص اثنين', '5 − 2'], ['إكس أس اتنين', 'x²'], ['الجذر التربيعي لتسعة', '√9'],
            ['عندي تلاتة أصحاب', 'عندي تلاتة أصحاب'], ['كلود أحسن من شات جي بي تي', 'Claude أحسن من ChatGPT']];
        return cases.map(function (c) { const o = AI_DICT_RULES.apply(c[0]).text; return { in: c[0], out: o, pass: o === c[1] }; });
    }
};
