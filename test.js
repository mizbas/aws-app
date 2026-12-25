// 実行: /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc test.js
load('data/d1.js'); load('data/d2.js'); load('data/d3.js'); load('data/d4.js'); load('data/services.js'); load('engine.js');
let bad = 0, cnt = 0; const ok = (c, m) => { cnt++; if (!c) { bad++; print('NG ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} / 期待 ${JSON.stringify(b)}`);
const Q = T.byId, ansText = id => Q[id].ans.map(i => Q[id].opts[i]).join();

// ---- データの形
eq(T.chapters.map(c => c.questions.length), [48, 60, 68, 24], '問題数'); eq(new Set(T.questions.map(q => q.id)).size, 200, 'idの重複');
{ const P = [...new Set(Object.keys(T.los).map(k => k.slice(0, 3)))]; eq(P.map(p => p + ':' + T.questions.filter(q => q.lo.startsWith(p)).length), ['1.1:12', '1.2:12', '1.3:12', '1.4:12', '2.1:11', '2.2:15', '2.3:19', '2.4:15', '3.1:7', '3.2:5', '3.3:13', '3.4:8', '3.5:9', '3.6:9', '3.7:9', '3.8:8', '4.1:8', '4.2:8', '4.3:8'], 'タスクごとの数'); }
for (const c of T.chapters) eq(c.plan.flatMap(p => p[0]).sort(), Object.keys(c.los).sort(), '模試の範囲 ' + c.no);
eq(Object.keys(T.los).sort(), Object.keys(T.src).sort(), '根拠'); for (const [n, u] of Object.values(T.src)) ok(n && /^https:\/\/docs\.aws\.amazon\.com\/.+\.html$/.test(u), '根拠のURL ' + u);
eq([...new Set(T.lessons.map(l => l.lo))].sort(), Object.keys(T.los).sort(), 'レッスンと分野'); eq(new Set(T.lessons.map(l => l.id)).size, T.lessons.length, 'レッスンのid');
for (const l of T.lessons) { eq(new Set(T.lessonQs(l)).size, 2, '確認問題の数 ' + l.id); ok(T.lessonQs(l).every(i => Q[i]?.lo === l.lo), '確認問題の分野 ' + l.id); }
eq(new Set(T.questions.map(q => q.text)).size, 200, '問題文の重複');
for (const q of T.questions) {
  ok(T.los[q.lo], '分野 ' + q.id); ok(q.id.startsWith(q.lo.replace(/\./g, '')), 'id ' + q.id);
  eq(q.opts.length, q.ans.length === 2 ? 5 : 4, '選択肢の数 ' + q.id); eq(q.why.length, q.opts.length, '説明の数 ' + q.id);
  eq(new Set(q.opts).size, q.opts.length, '選択肢の重複 ' + q.id); ok(q.why.every(w => w && /。$/.test(w)), '説明 ' + q.id);
  ok(/2つ選べ/.test(q.text) === (q.ans.length === 2), '2つ選べの表記 ' + q.id);
  let hits = 0; // 全部の選び方を試し、正解は1通りだけ
  for (let m = 0; m < 1 << q.opts.length; m++) {
    const sel = q.opts.map((_, i) => i).filter(i => m >> i & 1), g = T.good(q, sel); if (g) hits++;
    eq(T.state(q, sel), sel.length === 0 ? 'blank' : sel.length < q.ans.length ? 'short' : sel.length > q.ans.length ? 'over' : 'full', '入力の状態 ' + q.id);
    ok((T.warn(q, sel) === '') === (sel.length === q.ans.length), '入力漏れの知らせ ' + q.id); ok(!!T.hint(q, sel) === (sel.length === q.ans.length && !g), '一言 ' + q.id);
  }
  eq(hits, 1, '正解の数 ' + q.id); ok(T.good(q, q.ans.slice().reverse()), '順番 ' + q.id);
  for (let s = 0; s < 20; s++) { const o = T.order(q, s); eq(o.slice().sort(), q.opts.map((_, i) => i), '並び ' + q.id); eq(o, T.order(q, s), '同じ並び ' + q.id); }
}
{ const c = [0, 0, 0, 0]; for (const q of T.questions) if (!q.keep && q.opts.length === 4) for (let s = 0; s < 500; s++) c[T.order(q, s * 7919).indexOf(q.ans[0])]++; const n = c.reduce((a, b) => a + b); ok(c.every(x => Math.abs(x / n - .25) < .02), '正解の位置 ' + c); }

// ---- 計算の答えを、別に求めて照合する
{ const A = 60, B = 8 * 250 * 100 / 1e4; eq(ansText('141c'), `案Bが、${A - B}万円安い`, '141c'); }
eq(ansText('142c'), (10 - 2) / 10 * 100 + '%', '142c');
{ const od = 20 * 4000, ri = 12 * 365 * 24; eq([365 * 24, ansText('411f')], [8760, `オンデマンドが、${(ri - od).toLocaleString('en-US')}円安い`], '411f'); }

// ---- 早見表
{ const names = T.services.flatMap(g => g[1].map(s => s[0])); eq(new Set(names).size, names.length, '早見表の重複');
  const all = JSON.stringify([T.questions, T.lessons]); for (const n of names) ok(all.includes(n.replace(/（.*/, '')), '早見表にだけある ' + n);
  for (const m of new Set(all.match(/(?:AWS|Amazon) [A-Z][A-Za-z0-9]+(?: [A-Z][A-Za-z]+)*/g))) ok(names.some(n => n.startsWith(m) || m.startsWith(n.replace(/（.*/, ''))) || /^AWS (CAF|Regions|Well|DMS|SCT|KMS|Quick|Builder ID|Support API|Prescriptive|Transform|Cloud)|^AWS License|^Amazon Web/.test(m), '早見表にない ' + m); }

// ---- 復習、苦手
let r = T.learn(null, false, '2027-01-31'); eq([r.n, r.ok, r.due], [1, 0, '2027-02-01'], '間違いは翌日');
eq(T.learn(r, true, '2027-01-31').due, '2027-02-01', '当日に解き直しても復習日は残る');
let d = r.due; for (const g of [3, 7, 14, 30]) { r = T.learn(r, true, d); eq(r.due, T.addDays(d, g), '間隔 ' + g); d = r.due; } r = T.learn(r, true, d); eq([r.box, r.due], [null, null], '復習の終わり');
r = T.peek({ n: 2, ok: 2, last: 1 }, '2027-01-01'); eq([r.n, r.ok, r.last, r.due], [2, 2, 1, '2027-01-02'], '答えを見ても成績は変わらない');
eq(T.wrongs({ '111a': T.peek(null, '2027-01-01') }), [], '答えを見た問題は間違いに数えない'); eq(T.due({ '111a': T.peek(null, '2027-01-01') }, '2027-01-02'), ['111a'], '翌日の復習に出る');
eq(T.weak({ '1.1.1': [0, 0], '1.1.2': [1, 0, 0], '1.2.1': [1, 1, 0, 1], '1.2.2': [1, 1, 0] }).map(x => x.k), ['1.1.2', '1.2.2'], '苦手');
{ const s = T.weakSet({}, { '1.2.2': [0, 0, 0] }, T.rand(1)); eq(s.length, 7, '苦手の出題数'); ok(s.every(i => Q[i].lo === '1.2.2'), '苦手の出題'); }

// ---- 模試
eq([T.passMark(65), T.mockSec(65)], [46, 5400], '65問の目安と時間'); 
const seen = new Set();
for (let s = 0; s < 500; s++) {
  const ids = T.mock(s); ids.forEach(i => seen.add(i)); eq(new Set(ids).size, 65, '模試の数'); eq([1, 2, 3, 4].map(n => ids.filter(i => Q[i].ch === n).length), [16, 19, 22, 8], '模試の配分'); eq(ids, T.mock(s), '同じ種なら同じ模試');
  const all = Object.fromEntries(ids.map(i => [i, Q[i].ans])), x = T.mockScore(ids, all); eq([x.score, x.pass, x.none.length], [65, true, 0], '全問正解で満点');
  for (const k of [45, 46]) eq(T.mockScore(ids, Object.fromEntries(ids.slice(0, k).map(i => [i, Q[i].ans]))).pass, k === 46, '合格の境目 ' + k);
  const z = T.mockScore(ids, {}); eq([z.score, z.none.length, z.ng.length], [0, 65, 0], '空欄');
  const w = T.mockScore(ids, Object.fromEntries(ids.map(i => [i, Q[i].opts.map((_, k) => k).filter(k => !Q[i].ans.includes(k)).slice(0, Q[i].ans.length)]))); eq([w.score, w.ng.length], [0, 65], '全問不正解');
}
eq(seen.size, 200, 'どの問題も模試に出る');
eq(T.mockScore(['111d'], { '111d': [0] }), { ok: [], ng: [], none: ['111d'], score: 0, pass: false }, '2つのうち1つだけは未回答');

// ---- 記録
for (const x of [null, 1, 'a', [], {}, { q: 1, t: 1, mocks: {}, run: 1, mock: 'x', days: 3 }, { run: { ids: ['x'], i: 0, seed: 1 } }, { q: { '111a': { n: -1, ok: 5 } } }]) eq(T.clean(x), T.blank(), 'こわれた記録 ' + JSON.stringify(x));
{ const s = T.blank(); s.date = '2027-06-20'; s.les['1.1.1'] = 1; s.q['111a'] = T.learn(null, false, '2027-01-01'); s.t['1.1.1'] = [0]; s.days['2027-01-01'] = 1; s.mocks = [{ d: '2027-01-02', s: 8, n: 16 }];
  s.run = { ids: ['111d', '112a'], i: 0, seed: 5, sel: [1], done: '', title: '練習', back: 'practice', lesson: '', ok: [], miss: [] }; const ids = T.mock(3); s.mock = { ids, seed: 3, sel: { [ids[0]]: [1] }, end: 123, i: 2, flag: { [ids[1]]: 1 } }; s.last = { ids, seed: 3, sel: {}, d: '2027-01-02' };
  for (const k of ['run', 'mock', 'last']) s[k].sig = T.sig(s[k].ids);
  eq(T.clean(JSON.parse(JSON.stringify(s))), s, '記録の往復');
  const x = JSON.parse(JSON.stringify(s)); x.mock.sig++; x.run.sig++; eq([T.clean(x).mock, T.clean(x).run, T.clean(x).last?.sig], [null, null, s.last.sig], '問題が変わった途中の記録は使わない');
  ok(!T.foreign(s) && !T.foreign({ ...s, app: undefined }) && T.foreign({ ...s, app: 'x' }) && T.foreign({ les: {}, q: { zzz: {} } }), '別のアプリの記録'); }
eq(T.clean({ run: { ids: ['111a'], i: 0, seed: 1, sel: [1], done: 'ok' } }).run.done, '', '不正解を正解として読み込まない'); { const r = T.clean({ run: { ids: ['111a'], i: 0, seed: 1, sel: [1], done: 'ok', ok: ['111a'], miss: [] } }).run; eq([r.ok, r.miss], [[], []], '判定し直す問題を二重に数えない'); }
eq(T.clean({ date: '2027-02-30' }).date, '', 'ない日付');

// ---- 文章の決まり
for (const s of [...T.questions.flatMap(q => [q.text, ...q.opts, ...q.why]), ...T.lessons.map(l => l.body)]) ok(!/[—→]|重要です|さまざまな|様々な|といえるでしょう/.test(s), '文章 ' + s.slice(0, 30));
// 答えの控え。うっかり変えたり消したりしたら失敗にする。答えを意図して変えたときは、確かめてから HASH を書き換える
{ const HASH = -1244060956; let h = 0; for (const c of JSON.stringify(T.questions.map(q => [q.id, q.ans.map(i => q.opts[i])]))) h = (Math.imul(h, 31) + c.codePointAt(0)) | 0; ok(h === HASH, '答えが変わった（今の値 ' + h + '）'); }
print(bad ? `${bad}件の誤り（全${cnt}件）` : `すべて合格（${cnt}件）`); 
if (bad) throw 'test NG'; // この jsc は quit(1) でも 0 で終わるので、例外で失敗にする
