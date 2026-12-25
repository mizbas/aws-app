// 画面に依存しない処理。出題、採点、復習日、苦手、模試
var T = T || {};
(() => {
T.questions = T.chapters.flatMap(c => c.questions.map(q => ({ ...q, ch: c.no })));
T.lessons = T.chapters.flatMap(c => c.lessons.map(l => ({ ...l, id: l.id || l.lo, ch: c.no })));
T.los = Object.assign({}, ...T.chapters.map(c => c.los));
T.src = Object.assign({}, ...T.chapters.map(c => c.src));
T.byId = Object.fromEntries(T.questions.map(q => [q.id, q]));
T.lessonQs = l => l.qs || T.questions.filter(q => q.lo === l.lo).slice(0, 2).map(q => q.id);
T.fig = q => typeof q.fig === 'string' ? T.chapters.find(c => c.no === q.ch).figs[q.fig] : q.fig;
T.rand = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
T.shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// 選択肢の並び。同じ種なら同じ並びになるので、開き直しても変わらない
T.order = (q, seed) => { const o = q.opts.map((_, i) => i); let h = seed; for (const c of q.id) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return q.keep ? o : T.shuffle(o, T.rand(h)); };

// 採点。選んだ数が足りない、または多いときは採点しない
T.state = (q, sel) => { const n = new Set(sel || []).size; return n === 0 ? 'blank' : n < q.ans.length ? 'short' : n > q.ans.length ? 'over' : 'full'; };
T.good = (q, sel) => T.state(q, sel) === 'full' && q.ans.every(a => sel.includes(a));
T.warn = (q, sel) => ({ blank: q.ans.length > 1 ? `まだ選んでいません。${q.ans.length}つ選んでください。` : 'まだ選んでいません。1つ選んでください。', short: `あと${q.ans.length - new Set(sel || []).size}つ選んでください。`, over: `選べるのは${q.ans.length}つまでです。`, full: '' })[T.state(q, sel)];
// 不正解のときの一言
T.hint = (q, sel) => {
  if (T.state(q, sel) !== 'full' || T.good(q, sel)) return '';
  const hit = q.ans.filter(a => sel.includes(a)).length;
  return q.ans.length === 1 ? '選んだ答えが違う理由は、上の表にあります。' : hit ? `選んだ${q.ans.length}つのうち、${hit}つは合っています。両方合うと正解です。` : `選んだ${q.ans.length}つは、どちらも違います。`;
};

// 復習。間違えた問題は翌日、正解のたびに間隔をのばす
const gaps = T.gaps = [1, 3, 7, 14, 30];
T.day = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
T.addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return T.day(new Date(y, m - 1, d + n)); };
T.daysTo = (from, to) => { const p = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((p(to) - p(from)) / 864e5); };
const fresh = () => ({ n: 0, ok: 0, last: null, box: null, due: null });
T.learn = (rec, good, today) => {
  const r = { ...fresh(), ...rec };
  r.n++; if (good) r.ok++; r.last = good ? 1 : 0;
  if (!good) { r.box = 0; r.due = T.addDays(today, 1); }
  else if (r.box != null && r.due <= today) { r.box++; if (r.box >= gaps.length) r.box = r.due = null; else r.due = T.addDays(today, gaps[r.box]); }
  return r;
};
// 答えを見たとき。回数と正解率は変えず、明日の復習に入れる
T.peek = (rec, today) => ({ ...fresh(), ...rec, box: 0, due: T.addDays(today, 1) });
T.due = (q, today) => T.questions.filter(x => q[x.id]?.due && q[x.id].due <= today).sort((a, b) => q[a.id].due < q[b.id].due ? -1 : 1).map(x => x.id);
T.wrongs = q => T.questions.filter(x => q[x.id]?.last === 0).map(x => x.id);

// 苦手。目的ごとの直近10回で、3回以上解いて正解が7割未満のもの
T.weak = t => Object.keys(T.los).map(k => ({ k, n: (t[k] || []).length, ok: (t[k] || []).filter(Boolean).length })).filter(x => x.n >= 3 && x.ok / x.n < .7).sort((a, b) => a.ok / a.n - b.ok / b.n || b.n - a.n).slice(0, 3);
T.weakSet = (q, t, r, size = 10) => {
  const rank = x => { const s = q[x.id]; return !s?.n ? 1 : !s.last ? 0 : 2 + s.ok / s.n; };
  const ls = T.weak(t).map(w => T.shuffle(T.questions.filter(x => x.lo === w.k), r).sort((a, b) => rank(a) - rank(b))), out = [];
  while (out.length < size && ls.some(l => l.length)) for (const l of ls) if (l.length && out.length < size) out.push(l.shift().id);
  return T.shuffle(out, r);
};

// 模試。1問1点。時間は65問90分と同じ割合、合格の目安は7割（65問なら46問）
T.FULL = 65;
T.mock = seed => { const r = T.rand(seed); return T.chapters.flatMap(c => c.plan.flatMap(([los, n]) => T.shuffle(c.questions.filter(q => los.includes(q.lo)), r).slice(0, n).map(q => q.id))); };
T.mockSec = n => Math.round(n * 5400 / T.FULL);
T.passMark = n => Math.ceil(n * 70 / 100);
T.mockScore = (ids, sel) => {
  const s = { ok: [], ng: [], none: [] };
  for (const id of ids) s[T.state(T.byId[id], sel[id]) !== 'full' ? 'none' : T.good(T.byId[id], sel[id]) ? 'ok' : 'ng'].push(id);
  return { ...s, score: s.ok.length, pass: s.ok.length >= T.passMark(ids.length) };
};

// 記録。知っている項目だけを、型を確かめて取り込む
// ほかの学習アプリの記録も同じ形なので、名札で見分ける。名札のない古い記録は、知らない番号があれば別のアプリのものとみなす
T.app = 'aws-clf';
T.foreign = o => o.app ? o.app !== T.app : [...Object.keys(o.q || {}).map(k => T.byId[k]), ...Object.keys(o.les || {}).map(k => T.lessons.find(l => l.id === k))].some(x => !x);
// 選択肢の並びと正解の控え。回答は選択肢の番号で残すので、変わった問題を含む途中の記録は使わない
T.sig = ids => { let h = 0; for (const c of JSON.stringify(ids.map(i => [T.byId[i].opts, T.byId[i].ans]))) h = (Math.imul(h, 31) + c.codePointAt(0)) | 0; return h; };
T.blank = () => ({ v: 1, app: T.app, date: '', les: {}, q: {}, t: {}, days: {}, mocks: [], run: null, mock: null, last: null });
T.clean = o => {
  const s = T.blank(); if (!o || typeof o !== 'object' || Array.isArray(o)) return s;
  const int = (v, lo = 0, hi = 1e9) => Number.isInteger(v) && v >= lo && v <= hi, dt = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && T.addDays(v, 0) === v ? v : null;
  const ids = a => Array.isArray(a) ? a.filter(i => typeof i === 'string' && Object.hasOwn(T.byId, i)) : [];
  const pick = (id, a) => Array.isArray(a) ? [...new Set(a)].filter(i => int(i, 0, T.byId[id].opts.length - 1)).slice(0, T.byId[id].ans.length) : [];
  const picks = (list, m) => Object.fromEntries(list.map(id => [id, pick(id, m?.[id])]).filter(x => x[1].length));
  s.date = dt(o.date) || '';
  for (const l of T.lessons) if (o.les?.[l.id]) s.les[l.id] = 1;
  for (const { id } of T.questions) { const r = o.q?.[id]; if (r && int(r.n) && int(r.ok, 0, r.n)) { const d = dt(r.due), b = d && int(r.box, 0, 4) ? r.box : null; s.q[id] = { n: r.n, ok: r.ok, last: r.n && (r.last === 0 || r.last === 1) ? r.last : null, box: b, due: b == null ? null : d }; } }
  for (const k of Object.keys(T.los)) if (Array.isArray(o.t?.[k]) && o.t[k].length) s.t[k] = o.t[k].slice(-10).map(x => x ? 1 : 0);
  for (const [d, n] of Object.entries(o.days || {})) if (dt(d) && int(n)) s.days[d] = n;
  if (Array.isArray(o.mocks)) s.mocks = o.mocks.filter(m => m && dt(m.d) && int(m.n, 1, 99) && int(m.s, 0, m.n)).map(m => ({ d: m.d, s: m.s, n: m.n })).slice(-30);
  const r = o.run, rl = ids(r?.ids);
  if (rl.length && rl.length === r.ids.length && int(r.i, 0, rl.length - 1) && Number.isInteger(r.seed)) s.run = { ids: rl, i: r.i, seed: r.seed, sel: pick(rl[r.i], r.sel), done: ['ok', 'ng', 'peek'].includes(r.done) ? r.done : '', title: (typeof r.title === 'string' && r.title || '練習').slice(0, 40), back: typeof r.back === 'string' && /^[a-z]+(-[\d.]+)?$/.test(r.back) ? r.back : 'home', lesson: T.lessons.some(l => l.id === r.lesson) ? r.lesson : '', ok: ids(r.ok), miss: ids(r.miss) };
  if (s.run?.done && s.run.done !== 'peek') { const g = T.good(T.byId[rl[s.run.i]], s.run.sel); if (g !== (s.run.done === 'ok')) { const id = rl[s.run.i]; s.run.done = ''; s.run.ok = s.run.ok.filter(x => x !== id); s.run.miss = s.run.miss.filter(x => x !== id); } }
  const mk = m => { const l = ids(m?.ids); return l.length && l.length === m.ids.length && Number.isInteger(m.seed) ? { ids: l, seed: m.seed, sel: picks(l, m.sel) } : null; };
  const m = mk(o.mock); if (m && Number.isFinite(o.mock.end)) s.mock = { ...m, end: o.mock.end, i: int(o.mock.i, 0, m.ids.length - 1) ? o.mock.i : 0, flag: Object.fromEntries(m.ids.filter(i => o.mock.flag?.[i]).map(i => [i, 1])) };
  const la = mk(o.last); if (la && dt(o.last.d)) s.last = { ...la, d: o.last.d };
  for (const k of ['run', 'mock', 'last']) if (s[k]) { const g = T.sig(s[k].ids); if (o[k].sig !== undefined && o[k].sig !== g) s[k] = null; else s[k].sig = g; }
  return s;
};

})();
