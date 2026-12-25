{
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const main = $('#main'), KEY = 'aws-clf-v1', L = 'ABCDE';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 一覧に出す短い文。60文字を超えるときは「…」を付ける
const brief = t => { const s = t.split('\n')[0]; return s.length > 60 ? s.slice(0, 59) + '…' : s; };
// ほかの学習アプリ。Javaは、できたらここに足す
const APPS = [['テスト仕様書ドリル', 'JSTQB Foundation Level', 'https://mizbas.github.io/jstqb-app/'], ['簿記の伝票ドリル', '日商簿記3級', 'https://mizbas.github.io/boki-app/']];

// 問題のファイルが1つでも欠けたまま動くと、その章の記録を消して保存してしまう。始めずに止める
if (T.chapters.length < 4) { main.innerHTML = '<p class="wrap err">問題を読み込めませんでした。通信できる場所で、もう一度開いてください。記録は残っています。</p>'; throw new Error('問題のファイルが足りない'); }
let st = T.blank(), canSave = true;
try { st = T.clean(JSON.parse(localStorage.getItem(KEY))); } catch { }
const save = () => { for (const k of ['run', 'mock', 'last']) if (st[k]) st[k].sig ??= T.sig(st[k].ids); try { localStorage.setItem(KEY, JSON.stringify(st)); canSave = true; } catch { canSave = false; } };
save();
const today = () => T.day(), seed = () => Math.floor(Math.random() * 2 ** 31);
const learned = (id, good, d = today()) => { const k = T.byId[id].lo; st.t[k] = [...(st.t[k] || []), good ? 1 : 0].slice(-10); st.q[id] = T.learn(st.q[id], good, d); st.days[d] = (st.days[d] || 0) + 1; };
const ask = (msg, yes) => new Promise(done => { const d = $('#ask'); let r = false; $('#askText').textContent = msg; $('#askYes').textContent = yes; $('#askYes').onclick = () => { r = true; d.close(); }; $('#askNo').onclick = () => d.close(); d.onclose = () => done(r); d.showModal(); });
const put = (html, keep) => { main.innerHTML = (canSave ? '' : '<p class="wrap err">このブラウザでは記録を保存できません。プライベートモードなら解除してください。</p>') + html; if (!keep) { scrollTo(0, 0); const h = $('h1', main); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } };
// rep：履歴を増やさずに移る。「戻る」で前の画面へ抜けられるようにする
const go = (h, rep) => { if (location.hash === '#' + h) route(); else if (rep) location.replace('#' + h); else location.hash = h; };
let screen = '', drawn = '';

// 表の1列目にある短い言葉は、途中で改行しない
const tidy = h => h.replace(/<tr><(td|th)>([^<]{2,7})<\//g, '<tr><$1 class="nw">$2</');
// ---- 問題の用紙。分野の名前は答えのヒントになるので、採点してから出す
const sheet = (q, sel, sd0, { no, done, res = '', acts = '' }) => {
  const multi = q.ans.length > 1;
  return `<form class="sheet ${done ? 'done' : ''}" data-q="${q.id}"><div class="meta"><div><b>${no}</b></div><div>${done ? T.los[q.lo] : `分野${q.ch}`}</div><div>${multi ? `${q.ans.length}つ選ぶ` : '1つ選ぶ'}</div></div>
  <div class="body"><p class="q">${esc(q.text)}</p></div>
  <fieldset class="opts"><legend class="vh">選択肢</legend><div class="hd" aria-hidden="true"><span>選択</span><span>内容</span><span>判定</span></div>
  ${T.order(q, sd0).map((i, k) => { const on = sel.includes(i), a = q.ans.includes(i);
    const j = !done ? '' : on ? `<span class="st ${a ? 'ok' : 'ng'}">${a ? '合' : '否'}</span>` : a ? '<span class="ans">正解</span>' : '';
    return `<label class="opt"><span class="no"><input type="${multi ? 'checkbox' : 'radio'}" name="o" value="${i}" ${on ? 'checked' : ''} ${done ? 'disabled' : ''}>${L[k]}</span><span>${esc(q.opts[i])}${done ? `<span class="why">${esc(q.why[i])}</span>` : ''}</span><span class="j">${j}</span></label>`; }).join('')}</fieldset>${res}
  <div class="foot"><p class="err" role="alert"></p>${acts}</div></form>`;
};
const readSel = f => $$('input[name=o]:checked', f).map(x => +x.value);
const link = lo => `<a href="${T.src[lo][1]}" rel="noopener" target="_blank">${T.src[lo][0]}</a>`;
const ref = q => `<p class="small">根拠：${link(q.lo)}（AWSの公式文書）</p>`;

// ---- 練習
const start = async (ids, title, back, lesson = '') => {
  if (!ids.length) return;
  if (st.run && (st.run.i || st.run.sel.length || st.run.done) && !await ask(`「${st.run.title}」が途中です。やめて、新しく始めますか？ ここまでの成績は残ります。`, '新しく始める')) return;
  st.run = { ids, i: 0, seed: seed(), sel: [], done: '', title, back, lesson, ok: [], miss: [] }; save(); go('play');
};
const play = keep => {
  const r = st.run; if (!r) return go('home', true);
  const q = T.byId[r.ids[r.i]], n = r.ids.length, end = r.i + 1 >= n;
  const res = !r.done ? '' : r.done === 'peek' ? `<div class="res" role="status"><h2>答えと解説</h2><p>成績には数えていません。明日の復習に入れました。</p>${ref(q)}</div>`
    : `<div class="res ${r.done === 'ok' ? 'yes' : 'no'}" role="status"><h2>${r.done === 'ok' ? '正解' : '不正解'}</h2>${r.done === 'ok' ? '' : `<p>${T.hint(q, r.sel)}明日の復習に入れました。</p>`}${ref(q)}</div>`;
  put(`<div class="wrap"><h1>${esc(r.title)}</h1>${sheet(q, r.sel, r.seed, { no: `${r.i + 1}/${n}`, done: !!r.done, res, acts: r.done ? `<div class="acts"><button class="btn main" type="button" data-do="next">${end ? '結果を見る' : '次の問題'}</button></div>` : '<div class="acts"><button class="btn main" type="submit">採点する</button><button class="quiet" type="button" data-do="peek">分からないので答えを見る</button></div>' })}</div>`, keep);
  if (r.done && keep) { $('.res').scrollIntoView({ block: 'nearest' }); $('[data-do=next]').focus({ preventScroll: true }); }
};
const check = f => {
  const r = st.run, q = T.byId[r.ids[r.i]]; if (r.done) return; r.sel = readSel(f);
  const w = T.warn(q, r.sel); if (w) { $('.err', f).textContent = w; return; }
  const good = T.good(q, r.sel); r.done = good ? 'ok' : 'ng'; (good ? r.ok : r.miss).push(q.id); learned(q.id, good); save(); play(true);
};
const finish = () => {
  const r = st.run; if (r.lesson) st.les[r.lesson] = 1; st.run = null; save();
  const n = r.ids.length, seen = n - r.ok.length - r.miss.length, li = T.lessons.findIndex(l => l.id === r.lesson), nx = li >= 0 && T.lessons[li + 1];
  history.replaceState(null, '', '#' + r.back); again = r.miss; nav(); screen = 'done';
  put(`<div class="wrap"><h1>${n}問中${r.ok.length}問正解</h1><p>${r.miss.length ? `${r.miss.length}問を間違えました。明日の復習に入れてあります。` : ''}${seen ? `答えを見た問題は${seen}問です。` : ''}${!r.miss.length && !seen ? '全問正解です。' : ''}</p>
  ${r.miss.length ? `<ul class="rows">${r.miss.map(id => `<li><div class="r"><span class="t"><span class="n">${T.los[T.byId[id].lo]}</span><small>${esc(brief(T.byId[id].text))}</small></span><span class="v w">否</span></div></li>`).join('')}</ul>` : ''}
  <div class="acts">${r.miss.length ? '<button class="btn main" data-do="again">間違えた問題をもう一度</button>' : ''}${nx ? `<a class="btn ${r.miss.length ? '' : 'main'}" href="#lesson-${nx.id}">次のレッスンへ</a>` : ''}<button class="btn" data-do="back">戻る</button></div></div>`);
};
let again = [];

// ---- 模試
const left = () => Math.max(0, Math.ceil((st.mock.end - Date.now()) / 1000));
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const mockIds = () => T.mock(1).length;
const mockHome = () => {
  const n = mockIds(), m = Math.floor(T.mockSec(n) / 60), s = T.mockSec(n) % 60;
  put(`<div class="wrap"><h1>模擬試験</h1>${n < T.FULL ? `<p>今は分野${T.chapters.map(c => c.no).join('、')}だけの${n}問です。全部の分野がそろうと、本番と同じ65問、90分になります。</p>` : ''}
  <table><tbody><tr><td>問題数</td><td>${n}問</td></tr><tr><td>時間</td><td>${m}分${s ? s + '秒' : ''}</td></tr><tr><td>配点</td><td>1問1点</td></tr><tr><td>合格の目安</td><td>${T.passMark(n)}点以上（7割）</td></tr></tbody></table>
  <p class="small">本番は100〜1,000点の換算点で、700点以上が合格です。何問正解で700点になるかは公開されていないため、7割はこのアプリの仮の目安です。</p>
  <p class="small">2つ選ぶ問題は、両方合ったときだけ1点にします。これもこのアプリの決まりです。</p>
  <div class="acts">${st.mock ? '<a class="btn main" href="#exam">続きから解く</a>' : '<button class="btn main" data-do="mock">始める</button>'}${st.last ? '<a class="btn" href="#result">前回の答えと解説</a>' : ''}</div>
  ${st.mocks.length ? `<h2>これまでの点数</h2><table><thead><tr><th>日付</th><th>点数</th><th>判定</th></tr></thead><tbody>${st.mocks.slice().reverse().map(x => `<tr><td>${x.d}</td><td>${x.s} / ${x.n}</td><td>${x.s >= T.passMark(x.n) ? '合' : '否'}</td></tr>`).join('')}</tbody></table>` : ''}</div>`);
};
const exam = keep => {
  const m = st.mock; if (!m) return go('mock', true); if (!left()) return submit();
  const q = T.byId[m.ids[m.i]], sel = m.sel[q.id] || [];
  put(`<div class="wrap"><h1 class="vh">模擬試験</h1><div class="bar2"><span>残り <span class="time">${clock(left())}</span></span><button class="btn" data-do="submit">採点に進む</button></div>
  <div class="nums">${m.ids.map((id, i) => { const s = T.state(T.byId[id], m.sel[id]); return `<button data-do="jump" data-i="${i}" class="${s === 'full' ? 'has' : ''}" ${i === m.i ? 'aria-current="true"' : ''} aria-label="${i + 1}問目 ${s === 'full' ? '回答済み' : '未回答'}${m.flag[id] ? ' 見直す' : ''}">${i + 1}${m.flag[id] ? '<small>見直</small>' : ''}</button>`; }).join('')}</div>
  ${sheet(q, sel, m.seed, { no: `${m.i + 1}/${m.ids.length}`, acts: `<div class="acts"><button class="btn" type="button" data-do="jump" data-i="${m.i - 1}" ${m.i ? '' : 'disabled'}>前へ</button><button class="btn main" type="button" data-do="jump" data-i="${m.i + 1}" ${m.i + 1 < m.ids.length ? '' : 'disabled'}>次へ</button><button class="quiet" type="button" data-do="flag" aria-pressed="${!!m.flag[q.id]}">${m.flag[q.id] ? '見直しの印を外す' : 'あとで見直す'}</button></div>` })}</div>`, keep);
};
const submit = () => {
  const m = st.mock, s = T.mockScore(m.ids, m.sel), d = T.day(new Date(Math.min(Date.now(), m.end))); // 時間切れのあとで開いたときは、終わった日の記録にする
  s.ok.forEach(id => learned(id, true, d)); s.ng.forEach(id => learned(id, false, d));
  st.last = { ids: m.ids, seed: m.seed, sel: Object.fromEntries(Object.entries(m.sel).filter(x => x[1].length)), d };
  st.mocks = [...st.mocks, { d, s: s.score, n: m.ids.length }].slice(-30); st.mock = null; save(); if ($('#ask').open) $('#ask').close(); go('result', true);
};
const result = () => {
  const m = st.last; if (!m) return go('mock', true); const s = T.mockScore(m.ids, m.sel), n = m.ids.length;
  put(`<div class="wrap"><h1>模擬試験の結果</h1><p class="big">${s.score}<small> / ${n}点</small></p><p>${s.pass ? '合格の目安に届きました。' : `合格の目安は${T.passMark(n)}点です。あと${T.passMark(n) - s.score}点でした。`}${s.none.length ? `未回答は${s.none.length}問で、間違えた問題には入れていません。` : ''}</p>
  ${m.ids.map((id, i) => { const q = T.byId[id], sel = m.sel[id] || [], r = s.ok.includes(id) ? '正解' : s.ng.includes(id) ? '不正解' : '未回答'; return `<h2>${i + 1}問目　${r}</h2>${sheet(q, sel, m.seed, { no: i + 1, done: true, res: `<div class="res">${T.hint(q, sel) ? `<p>${T.hint(q, sel)}</p>` : ''}${ref(q)}</div>` })}`; }).join('')}
  <div class="acts"><a class="btn main" href="#mock">模擬試験に戻る</a></div></div>`);
};
setInterval(() => { if (!st.mock || location.hash !== '#exam') return; if (!left()) return submit(); const t = $('.time'); if (t) t.textContent = clock(left()); }, 500);

// ---- ほかの画面
const row = (href, n, small, v, cls = '') => `<li><a href="${href}"><span class="t"><span class="n">${n}</span>${small ? `<small>${small}</small>` : ''}</span><span class="v ${cls}">${v}</span></a></li>`;
const brow = (d, n, small, v, off, cls = '') => `<li><button data-do="${d}" ${off ? 'disabled' : ''}><span class="t"><span class="n">${n}</span>${small ? `<small>${small}</small>` : ''}</span><span class="v ${cls}">${v}</span></button></li>`;
const appList = () => `<ul class="rows">${APPS.map(([n, s, u]) => row(u, n, s, '開く')).join('')}<li><div class="r"><span class="t">Java<small>これから作ります</small></span><span class="v">準備中</span></div></li></ul>`;
const apps = () => put(`<div class="wrap"><h1>ほかの勉強アプリ</h1>${appList()}</div>`);
const home = () => {
  const due = T.due(st.q, today()), wk = T.weak(st.t), wr = T.wrongs(st.q), nx = T.lessons.find(l => !st.les[l.id]), dn = T.lessons.filter(l => st.les[l.id]).length;
  const d = st.date ? T.daysTo(today(), st.date) : null, r = st.run, first = !Object.keys(st.q).length && !dn;
  put(`<div class="wrap"><h1>${first ? 'AWSの資格の勉強' : '今日やること'}</h1>
  ${first ? '<p>いちばん基礎の資格、クラウドプラクティショナー（CLF-C02）の範囲を学びます。クラウドが初めてでも大丈夫です。レッスンを読んでから問題を解きます。登録はいりません。記録はこの端末に残ります。</p>' : ''}
  ${d == null ? '' : `<p>${d > 0 ? `試験まであと${d}日` : d === 0 ? '試験は今日です' : '試験日を過ぎています。設定で変えられます。'}</p>`}
  <ul class="rows">
  ${st.mock ? row('#exam', '模擬試験の続き', '時間は進んでいます', `残り${clock(left())}`, 'w') : ''}
  ${r ? row('#play', '途中の練習', esc(r.title), `${r.i + 1}/${r.ids.length}問目`, 'k') : ''}
  ${nx ? row('#lesson-' + nx.id, `レッスン：${nx.title}`, `分野${nx.ch}　${dn}/${T.lessons.length}本が終わり`, '読む', 'k') : row('#lessons', 'レッスン', `${T.lessons.length}本すべて終わり`, '読み返す')}
  ${brow('due', '今日の復習', '日をあけて、もう一度解く', due.length ? due.length + '問' : 'なし', !due.length, 'k')}
  ${brow('wrong', '間違えたままの問題', '正解すると、ここから外れる', wr.length ? wr.length + '問' : 'なし', !wr.length, 'w')}
  ${brow('weak', '苦手な分野', wk.length ? wk.map(x => T.los[x.k]).join('、') : '同じ分野を3問以上解くと判定します', wk.length ? '10問まで' : 'なし', !wk.length, 'w')}
  ${row('#services', 'サービス早見表', 'サービスの名前と役割を、ひとことで', '見る')}
  </ul>
  <h2>ほかの勉強アプリ</h2>${appList()}
  <p class="small">AWSの公認ではない、個人が作ったアプリです。専門家の監修は受けていません。</p></div>`);
};
const lessons = () => put(`<div class="wrap"><h1>レッスン</h1>${T.chapters.map(c => `<h2>分野${c.no} ${c.name}</h2><ul class="rows">${T.lessons.filter(l => l.ch === c.no).map(l => row('#lesson-' + l.id, l.title, T.los[l.lo] === l.title ? '' : T.los[l.lo], st.les[l.id] ? '済' : '', 'k')).join('')}</ul>`).join('')}<ul class="rows">${row('#services', 'サービス早見表', '', '見る')}</ul>${T.chapters.length < 4 ? `<p class="small">分野${[1, 2, 3, 4].filter(n => !T.chapters.some(c => c.no === n)).join('、')}は準備中です。</p>` : ''}</div>`);
const services = () => put(`<div class="wrap"><h1>サービス早見表</h1><p>レッスンと問題に出てくるサービスです。</p>${T.services.map(([g, a]) => `<h2>${g}</h2><table class="svc"><tbody>${a.map(([n, d]) => `<tr><td><b>${n}</b></td><td>${d}</td></tr>`).join('')}</tbody></table>`).join('')}</div>`);
const lesson = id => {
  const l = T.lessons.find(x => x.id === id); if (!l) return go('lessons', true);
  put(`<div class="wrap"><p class="small">試験ガイドのタスク${l.lo.slice(0, 3)}${T.los[l.lo] === l.title ? '' : '　' + T.los[l.lo]}</p><h1>${l.title}</h1>${tidy(l.body)}<p class="small">参考：${link(l.lo)}（AWSの公式文書）</p><div class="acts"><button class="btn main" data-do="lq" data-id="${id}">確認問題を${T.lessonQs(l).length}問解く</button><a class="btn" href="#lessons">一覧へ</a></div></div>`);
};
const practice = () => put(`<div class="wrap"><h1>分野別の練習</h1><p>右の数字は、解いたことのある問題の数です。</p>${T.chapters.map(c => `<h2>分野${c.no} ${c.name}</h2><ul class="rows"><li><button data-do="ch" data-id="${c.no}"><span class="t"><span class="n">分野全体から10問</span><small>まだ解いていない問題を先に出します</small></span><span class="v k">始める</span></button></li>${Object.keys(c.los).map(k => { const a = c.questions.filter(q => q.lo === k), h = st.t[k] || []; return `<li><button data-do="lo" data-id="${k}"><span class="t"><span class="n">${T.los[k]}</span>${h.length ? `<small>直近${h.length}回の正解率 ${Math.round(h.filter(Boolean).length / h.length * 100)}%</small>` : ''}</span><span class="v">${a.filter(q => st.q[q.id]?.n).length}/${a.length}</span></button></li>`; }).join('')}</ul>`).join('')}</div>`);
const record = () => {
  const n = Object.values(st.q).reduce((a, r) => a + r.n, 0), ok = Object.values(st.q).reduce((a, r) => a + r.ok, 0), days = Object.keys(st.days).length;
  put(`<div class="wrap"><h1>記録</h1><table><tbody><tr><td>解いた回数</td><td>${n}回</td></tr><tr><td>正解率</td><td>${n ? Math.round(ok / n * 100) + '%' : 'まだありません'}</td></tr><tr><td>勉強した日</td><td>${days}日</td></tr><tr><td>一度は解いた問題</td><td>${T.questions.filter(q => st.q[q.id]?.n).length} / ${T.questions.length}問</td></tr></tbody></table>
  <h2>別の端末へ移す</h2><p>この端末の記録をコピーし、移したい端末のこの画面に貼り付けてください。</p><div class="acts"><button class="btn main" data-do="copy">記録をコピー</button><button class="btn" data-do="file">ファイルに保存</button></div><p id="copied" role="status"></p><textarea id="out" readonly aria-label="コピーする記録" hidden></textarea>
  <h3>移してきた記録を入れる</h3><div class="acts"><input type="file" id="up" class="vh" accept=".json,application/json"><label class="btn" for="up">保存したファイルを選ぶ</label></div><label for="in">または、コピーした記録を貼り付ける</label><textarea id="in" placeholder="ここに貼り付ける" autocomplete="off"></textarea><p class="err" id="inErr" role="alert"></p><div class="acts"><button class="btn" data-do="load">この記録に入れ替える</button></div>
  <h2>記録を消す</h2><div class="acts"><button class="btn" data-do="wipe">すべて消す</button></div></div>`);
};
const prefs = () => put(`<div class="wrap"><h1>設定</h1><label for="date">試験を受ける日</label><p><input type="date" id="date" value="${st.date}"></p><p class="small">出題範囲は、CLF-C02の試験ガイド 1.3版（2026年10月29日）に合わせています。範囲は変わることがあります。申し込む前に<a href="https://aws.amazon.com/jp/certification/certified-cloud-practitioner/" rel="noopener" target="_blank">AWSの試験のページ</a>で確かめてください。</p>
  <h2>このアプリについて</h2><p>AWSの公認ではない、個人が作ったアプリです。専門家の監修は受けていません。問題はすべて自作です。解説は、AWSの公式文書をもとに自分の言葉で書いています。</p>
  <ul><li><a href="https://docs.aws.amazon.com/ja_jp/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02.html" rel="noopener" target="_blank">CLF-C02 試験ガイド</a>（出題範囲、分野の割合、合格点）</li><li><a href="https://aws.amazon.com/jp/certification/certified-cloud-practitioner/" rel="noopener" target="_blank">試験のページ</a>（65問、90分）</li></ul>
  <p class="small">答えの根拠にした文書は、問題とレッスンごとに載せています。おもに英語版で確かめました（2026年12月）。Amazon Web Services、AWSと、そのサービス名は、Amazon.com, Inc. またはその関連会社の商標です。</p></div>`);

const NAV = [['home', 'ホーム'], ['lessons', 'レッスン'], ['practice', '練習'], ['mock', '模試'], ['record', '記録']];
const nav = () => { const h = location.hash.slice(1) || 'home', cur = h.startsWith('lesson') || h === 'services' ? 'lessons' : ['exam', 'result'].includes(h) ? 'mock' : h === 'play' ? (st.run?.back || 'home').replace(/^lesson-.*/, 'lessons') : h; $('#nav').innerHTML = NAV.map(([k, n]) => `<a href="#${k}" ${k === cur ? 'aria-current="page"' : ''}>${n}</a>`).join(''); };
const route = () => {
  const h = location.hash.slice(1) || 'home'; screen = h; drawn = today(); nav();
  h.startsWith('lesson-') ? lesson(h.slice(7)) : ({ home, lessons, services, practice, play: () => play(), mock: mockHome, exam: () => exam(), result, record, prefs, apps }[h] || home)();
};

// ---- 操作
const unseen = a => T.shuffle(a, T.rand(seed())).sort((x, y) => (st.q[x.id]?.n || 0) - (st.q[y.id]?.n || 0)).map(q => q.id);
const DO = {
  peek: () => { const r = st.run, id = r.ids[r.i]; r.sel = []; r.done = 'peek'; st.q[id] = T.peek(st.q[id], today()); save(); play(true); },
  next: () => { const r = st.run; if (r.i + 1 >= r.ids.length) return finish(); r.i++; r.sel = []; r.done = ''; save(); play(); },
  again: () => start(again, '間違えた問題', 'home'), back: () => route(),
  due: () => start(T.due(st.q, today()).slice(0, 20), '今日の復習', 'home'), wrong: () => start(T.wrongs(st.q).slice(0, 20), '間違えたままの問題', 'home'), weak: () => start(T.weakSet(st.q, st.t, T.rand(seed())), '苦手な分野', 'home'),
  lo: b => start(unseen(T.questions.filter(q => q.lo === b.dataset.id)), T.los[b.dataset.id], 'practice'),
  ch: b => start(unseen(T.questions.filter(q => q.ch === +b.dataset.id)).slice(0, 10), `分野${b.dataset.id}から10問`, 'practice'),
  lq: b => { const l = T.lessons.find(x => x.id === b.dataset.id); start(T.lessonQs(l), `確認問題：${l.title}`, 'lesson-' + l.id, l.id); },
  mock: () => { const s = seed(), ids = T.mock(s); st.mock = { ids, seed: s, sel: {}, end: Date.now() + T.mockSec(ids.length) * 1000, i: 0, flag: {} }; save(); go('exam'); },
  jump: b => { st.mock.i = +b.dataset.i; save(); exam(); }, flag: () => { const m = st.mock, id = m.ids[m.i]; if (m.flag[id]) delete m.flag[id]; else m.flag[id] = 1; save(); exam(true); },
  submit: async () => { const m = st.mock, no = m.ids.map((id, i) => T.state(T.byId[id], m.sel[id]) === 'full' ? 0 : i + 1).filter(Boolean); if (await ask(no.length ? `${no.join('、')}問目の選択が終わっていません。このまま採点すると、その問題は0点です。` : '全部の問題を選びました。採点しますか？', '採点する') && st.mock) submit(); },
  copy: async () => { const t = JSON.stringify(st), o = $('#out'); o.value = t; try { await navigator.clipboard.writeText(t); $('#copied').textContent = 'コピーしました。'; } catch { o.hidden = false; o.select(); $('#copied').textContent = '自動でコピーできませんでした。下の文字をすべて選んでコピーしてください。'; } },
  file: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(st)], { type: 'application/json' })); a.download = `aws-clf-kiroku-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e3); },
  load: async () => { let o; try { o = JSON.parse($('#in').value); } catch { } if (!o || o.v !== 1 || typeof o.q !== 'object' || !o.les || T.foreign(o)) { $('#inErr').textContent = $('#in').value.trim() ? 'このアプリの記録として読めませんでした。全部コピーできているか確かめてください。' : '記録を貼り付けてください。'; return; } if (await ask('この端末の今の記録は消え、貼り付けた記録に入れ替わります。', '入れ替える')) { st = T.clean(o); save(); go('home'); } },
  wipe: async () => { if (await ask('この端末の記録をすべて消します。元に戻せません。', '消す')) { st = T.blank(); save(); go('home'); } }
};
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); return route(); } const b = e.target.closest('[data-do]'); if (b && !b.disabled) DO[b.dataset.do](b); });
document.addEventListener('submit', e => { e.preventDefault(); if (location.hash === '#play' && e.target.matches('.sheet')) check(e.target); });
document.addEventListener('change', e => {
  if (e.target.id === 'date') { st.date = e.target.value; save(); return; }
  if (e.target.id === 'up') { const f = e.target.files[0]; e.target.value = ''; if (f) f.text().then(t => { $('#in').value = t; $('#inErr').textContent = ''; $('#in').focus(); }); return; }
  if (e.target.name !== 'o') return;
  const f = e.target.closest('form'), q = T.byId[f.dataset.q], ex = location.hash === '#exam'; let sel = readSel(f), msg = '';
  if (T.state(q, sel) === 'over') { e.target.checked = false; msg = T.warn(q, sel) + '変えるときは、先にどれかを外してください。'; sel = readSel(f); }
  $('.err', f).textContent = msg;
  if (ex) { st.mock.sel[q.id] = sel; const b = $(`.nums [data-i="${st.mock.i}"]`), full = T.state(q, sel) === 'full'; b.classList.toggle('has', full); b.setAttribute('aria-label', `${st.mock.i + 1}問目 ${full ? '回答済み' : '未回答'}`); } else st.run.sel = sel;
  save();
});
// 別のタブで解いた記録を、古い内容で上書きしない
const reload = () => { try { st = T.clean(JSON.parse(localStorage.getItem(KEY))); } catch { st = T.blank(); } };
const LIST = ['home', 'lessons', 'practice', 'mock'];
// 読んでいる途中の画面や、貼り付け中の文字は消さない
addEventListener('storage', e => { if (e.key !== KEY && e.key !== null) return; reload(); if (screen === 'play') play(true); else if (screen === 'exam') exam(true); else if (LIST.includes(screen)) { const y = scrollY; route(); scrollTo(0, y); } });
// 「戻る」で前の画面がそのまま戻ったときは、記録を読み直す
addEventListener('pageshow', e => { if (e.persisted) { reload(); route(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && drawn !== today() && LIST.includes(screen)) route(); });
addEventListener('hashchange', route); route();
// 結果の画面は1つ前と同じ番地なので、「戻る」で hashchange が起きない
addEventListener('popstate', () => { if (screen === 'done') route(); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
}
