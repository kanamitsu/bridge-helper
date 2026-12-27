// 画面の表示と操作。記録は端末のブラウザ（localStorage）にだけ保存する。
(function () {
  'use strict';
  const S = window.Scoring, A = window.Advice, C = window.CONTENT;
  const KEY = 'bridge-helper-v1'; // 保存形式を変えるときは番号を上げ、load() で移し替える
  const SEATS = ['北', '東', '南', '西'];
  const SIDES = ['南北', '東西'];
  const SYMBOL = { S: '♠\uFE0E', H: '♥\uFE0E', D: '♦\uFE0E', C: '♣\uFE0E', N: 'NT' };
  const SUIT_NAME = { S: 'スペード', H: 'ハート', D: 'ダイヤ', C: 'クラブ', N: '切り札なし' };
  const DOUBLED = ['', '・ダブル', '・リダブル'];
  const STEPS = [['deal', '配る'], ['auction', '入札'], ['play', 'プレイ'], ['score', '点数']];
  const app = document.getElementById('app');

  const newDraft = () => ({ step: 'deal', calls: [], manual: false, contract: null, winners: [], tricks: null, honors: null });
  const emptyHand = () => ({ S: { honors: '', length: 0 }, H: { honors: '', length: 0 }, D: { honors: '', length: 0 }, C: { honors: '', length: 0 } });

  let game = load();
  // ui は保存しない。手札は、ほかの人に見えないように保存もしない。
  let ui = { screen: 'home', lesson: 0, hand: emptyHand(), situation: null, back: 'home', ask: null, notice: '',
    setup: { names: ['', '', '', ''], mode: 'chicago', firstDealer: 0 } };

  function load() {
    try {
      const g = JSON.parse(localStorage.getItem(KEY));
      return g && Array.isArray(g.deals) && Array.isArray(g.names) && g.draft ? g : null;
    } catch (e) { return null; }
  }
  function save() {
    try { game ? localStorage.setItem(KEY, JSON.stringify(game)) : localStorage.removeItem(KEY); ui.notice = ''; }
    catch (e) { ui.notice = 'この端末では記録を保存できません。ページを閉じると点数が消えるので、紙にも控えてください。'; }
  }

  // ---- 部品 ----
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const suit = (s) => `<span class="suit ${s}">${SYMBOL[s]}</span>`;
  const bidHtml = (b) => b === 'P' ? 'パス' : b === 'X' ? 'ダブル' : b === 'XX' ? 'リダブル' : `${b[0]}${suit(b[1])}`;
  const who = (seat) => game && game.names[seat] ? `${esc(game.names[seat])}さん（${SEATS[seat]}）` : `${SEATS[seat]}の人`;
  const contractHtml = (c) => `${c.level}${suit(c.strain)}${DOUBLED[c.doubled]}`;
  const btn = (act, label, o = {}) => `<button type="button" class="${o.cls || ''}" data-act="${act}"${o.v !== undefined ? ` data-v="${esc(o.v)}"` : ''}${o.off ? ' disabled' : ''}${o.on !== undefined ? ` aria-pressed="${!!o.on}"` : ''}${o.aria ? ` aria-label="${esc(o.aria)}"` : ''}>${label}</button>`;
  const more = (title, body) => `<details><summary>${title}</summary><div>${body}</div></details>`;
  const vulText = (v) => v[0] && v[1] ? '両方のペアがバル' : v[0] ? '南北だけバル' : v[1] ? '東西だけバル' : 'どちらもノンバル';

  // ---- はじめの画面 ----
  function home() {
    return `<header class="hero"><p class="suits" aria-hidden="true">${['S', 'H', 'D', 'C'].map(suit).join('')}</p>
      <h1>はじめてのブリッジ</h1><p>トランプとこの画面があれば、4人で始められます。<br>順番も点数も、1つずつ案内します。</p></header>
      <div class="stack">${game ? btn('go', '続きから', { v: 'deal', cls: 'primary' }) : ''}
      ${btn('go', '新しく始める', { v: 'setup', cls: game ? '' : 'primary' })}
      ${btn('go', 'はじめての方へ（5枚の説明）', { v: 'lesson' })}
      ${btn('openHand', '自分の手札を見てもらう')}
      ${btn('go', '言葉と点数の早見表', { v: 'help' })}</div>`;
  }

  function lesson() {
    const l = C.lessons[ui.lesson], last = ui.lesson === C.lessons.length - 1;
    return `<p class="sub">${ui.lesson + 1} / ${C.lessons.length}</p><h1>${l.title}</h1><section class="card text">${l.body}</section>
      <div class="row">${ui.lesson ? btn('lesson', '戻る', { v: -1 }) : btn('go', 'やめる', { v: 'home' })}
      ${last ? btn('go', game ? '続きから' : '始める', { v: game ? 'deal' : 'setup', cls: 'primary' }) : btn('lesson', '次へ', { v: 1, cls: 'primary' })}</div>`;
  }

  function setup() {
    const s = ui.setup;
    return `<h1>席と点数の付け方</h1>
      <section class="card"><h2>名前（空欄のままでもかまいません）</h2>
      <div class="table">${SEATS.map((n, i) => `<label class="seat s${i}">${n}<input data-name="${i}" maxlength="10" autocomplete="off" value="${esc(s.names[i])}"></label>`).join('')}<span class="mid">向かい合う<br>2人が組</span></div></section>
      <section class="card"><h2>点数の付け方</h2>
      ${btn('mode', '<b>4回で勝負（シカゴ）</b><small>1回ごとに点が決まります。はじめての方におすすめです。</small>', { v: 'chicago', cls: 'choice', on: s.mode === 'chicago' })}
      ${btn('mode', '<b>ラバーブリッジ</b><small>先に2ゲーム取るまで続けます。途中の点を積み上げます。</small>', { v: 'rubber', cls: 'choice', on: s.mode === 'rubber' })}</section>
      <section class="card"><h2>最初に配る人</h2><p class="sub">1人1枚ずつ引いて、いちばん強いカードの人にすると公平です。</p>
      <div class="grid4">${SEATS.map((n, i) => btn('first', n, { v: i, on: s.firstDealer === i })).join('')}</div></section>
      ${game && ui.ask === 'start' ? `<p class="warn">今の記録は消えます。新しく始めますか？</p>` : ''}
      <div class="row">${btn('go', '戻る', { v: 'home' })}${btn('start', game && ui.ask === 'start' ? '記録を消して始める' : '始める', { cls: 'primary' })}</div>`;
  }

  // ---- ゲーム中 ----
  function board(r) {
    const cell = (i) => `<div><span>${SIDES[i]}${r.vul[i] && !r.finished ? '<em>バル</em>' : ''}</span><strong>${r.totals[i].toLocaleString()}</strong>${game.mode === 'rubber' ? `<small>${r.games[i]}ゲーム・途中の点 ${r.part[i]}</small>` : ''}</div>`;
    return `<section class="board">${cell(0)}${cell(1)}</section>`;
  }
  function steps(now) {
    const at = STEPS.findIndex((s) => s[0] === now);
    return `<ol class="steps">${STEPS.map(([k, n], i) => `<li class="${i < at ? 'done' : ''}"${i === at ? ' aria-current="step"' : ''}>${n}</li>`).join('')}</ol>`;
  }

  function play() {
    const r = S.replay(game), d = game.draft;
    if (r.finished) return finished(r);
    const title = game.mode === 'chicago' ? `${r.dealNumber}回目（全4回）` : `${game.deals.length + 1}回目`;
    const views = { deal: dealStep, auction: auctionStep, play: playStep, score: scoreStep };
    return `<div class="top">${btn('go', '≡ メニュー', { v: 'home', cls: 'link' })}<span>${title}</span>${btn('go', '記録', { v: 'history', cls: 'link' })}</div>
      ${board(r)}${steps(d.step)}${views[d.step](r, d)}`;
  }

  function dealStep(r) {
    return `<h1>${who(r.dealer)}が配ります</h1>
      <section class="card text"><ol><li>ジョーカーを除いた52枚をよく切ります。</li><li>左隣の人から時計回りに、1枚ずつ13枚まで配ります。</li><li>自分の手札を、マークごとに分けて並べます。</li></ol></section>
      <div class="info">今回は<b>${vulText(r.vul)}</b>です。${more('バルとは？', `<p>バルのペアは、ボーナスも失点も大きくなります。${game.mode === 'chicago' ? '1回目はどちらもノンバル、2・3回目は配った側だけ、4回目は両方がバルです。' : 'ラバーブリッジでは、1ゲーム取ったペアがバルになります。'}</p>`)}</div>
      ${btn('step', '配り終えた', { v: 'auction', cls: 'primary wide' })}`;
  }

  function auctionStep(r, d) {
    if (d.manual) return manualContract(d);
    const a = S.auctionState(r.dealer, d.calls);
    const log = `<div class="log" aria-label="ここまでの宣言">${SEATS.map((n, i) => `<b>${SEATS[(r.dealer + i) % 4]}</b>`).join('')}${d.calls.map((c) => `<span>${bidHtml(c)}</span>`).join('')}${a.finished ? '' : '<span class="now">？</span>'}</div>`;
    const undo = btn('undoCall', '1つ戻す', { off: !d.calls.length });
    if (a.passedOut) return `<h1>全員がパスでした</h1>${log}<section class="card text"><p>この回は点数なしです。${game.mode === 'chicago' ? '同じ人が配り直します。' : '次の人が配ります。'}</p></section><div class="row">${undo}${btn('passOut', '次へ進む', { cls: 'primary' })}</div>`;
    if (a.finished) {
      const c = a.contract;
      return `<h1>契約は ${contractHtml(c)} です</h1>${log}<section class="card text"><p><b>${who(c.declarer)}</b>がディクレアラー（親）です。${c.level}＋6で、<b>${c.level + 6}トリック以上</b>取る約束です。</p></section><div class="row">${undo}${btn('takeContract', 'プレイへ進む', { cls: 'primary' })}</div>`;
    }
    const passHint = !a.lastBid ? '4人ともパスなら配り直しです。' : '3人続けてパスすると決まりです。';
    return `<h1>${who(a.turn)}の番です</h1><p class="sub">宣言した内容を押してください。${passHint}</p>${log}
      ${btn('openHand', '何と言えばよいか、手札から目安を見る', { v: 'auction', cls: 'wide soft' })}
      <div class="grid3">${btn('call', 'パス', { v: 'P', cls: 'primary' })}${btn('call', 'ダブル', { v: 'X', off: !a.canDouble })}${btn('call', 'リダブル', { v: 'XX', off: !a.canRedouble })}</div>
      <div class="bids">${[1, 2, 3, 4, 5, 6, 7].map((l) => S.STRAINS.map((s) => btn('call', l + suit(s), { v: l + s, off: !a.canBid(l + s), aria: `${l} ${SUIT_NAME[s]}` })).join('')).join('')}</div>
      <div class="row">${d.calls.length ? undo : btn('step', '戻る', { v: 'deal' })}${btn('manual', '決まった契約だけ入れる', { v: 1 })}</div>
      ${more('宣言の決まり', '<p>数字に6を足した数だけトリックを取る約束です。前の宣言より高いものだけ言えます。同じ数字なら ♣ → ♦ → ♥ → ♠ → NT の順に高くなります。言えないものは押せないようにしています。</p>')}`;
  }

  function manualContract(d) {
    const c = d.contract || {}, ok = c.level && c.strain && c.declarer !== undefined;
    const pick = (key, list) => list.map(([v, l, aria]) => btn('set', l, { v: key + ':' + v, on: c[key] === v, aria })).join('');
    return `<h1>決まった契約を入れます</h1><section class="card">
      <h2>数字</h2><div class="grid7">${pick('level', [1, 2, 3, 4, 5, 6, 7].map((n) => [n, n]))}</div>
      <h2>切り札</h2><div class="grid5">${pick('strain', S.STRAINS.map((s) => [s, suit(s), SUIT_NAME[s]]))}</div>
      <h2>ディクレアラー（親）</h2><div class="grid4">${pick('declarer', SEATS.map((n, i) => [i, n]))}</div>
      <h2>ダブル</h2><div class="grid3">${pick('doubled', [[0, 'なし'], [1, 'ダブル'], [2, 'リダブル']])}</div></section>
      <div class="row">${btn('manual', '戻る', { v: 0 })}${btn('takeContract', ok ? 'プレイへ進む' : '上を選んでください', { cls: 'primary', off: !ok })}</div>`;
  }

  const count = (d) => d.winners.filter((w) => S.sideOf(w) === S.sideOf(d.contract.declarer)).length;

  function playStep(r, d) {
    const c = d.contract, need = c.level + 6, dummy = S.partnerOf(c.declarer), n = d.winners.length;
    const got = count(d), lost = n - got, side = S.sideOf(c.declarer);
    const leader = n ? d.winners[n - 1] : S.leftOf(c.declarer);
    let status = got >= need ? `<b>約束を達成しました。</b>残りも取れるだけ取りましょう。` : lost > 13 - need ? `約束の数には届かなくなりました。残りもできるだけ取りましょう。` : `約束まで、あと<b>${need - got}</b>トリック。`;
    const next = n === 13 ? '13トリック終わりました' : `${leader === dummy ? `ダミー（${SEATS[dummy]}）` : who(leader)}から出します`;
    return `<h1>${next}</h1>
      <p class="contract">契約 <b>${contractHtml(c)}</b>　切り札 <b>${c.strain === 'N' ? 'なし' : suit(c.strain) + SUIT_NAME[c.strain]}</b><br>親 ${who(c.declarer)}・ダミー ${who(dummy)}</p>
      ${n === 0 ? `<section class="card text"><ol><li>${who(S.leftOf(c.declarer))}が、最初の1枚を出します。</li><li>そのあと、${who(dummy)}が手札を全部、表に並べます。</li><li>親が、ダミーのカードも選んで出します。</li></ol></section>` : ''}
      <section class="tricks"><div><span>${SIDES[side]}（親の側）</span><strong>${got}</strong></div><div><span>${SIDES[1 - side]}</span><strong>${lost}</strong></div></section><p class="sub center">${status}</p>
      ${n < 13 ? `<h2>${n + 1}トリック目を取った人</h2><div class="compass">${SEATS.map((s, i) => btn('win', `${s}${game.names[i] ? `<small>${esc(game.names[i])}</small>` : ''}`, { v: i, cls: 's' + i })).join('')}</div>` : ''}
      <div class="row">${btn('undoTrick', n ? '1つ戻す' : '入札に戻る')}${btn('toScore', n === 13 ? '点数を見る' : '取れた数だけ入れる', { cls: n === 13 ? 'primary' : '' })}</div>
      ${more('誰の勝ちか迷ったら', '<ul><li>切り札が出ていたら、いちばん強い切り札の勝ち。</li><li>出ていなければ、最初に出たマークで、いちばん強いカードの勝ち。</li><li>強さは A・K・Q・J・10…2 の順です。</li></ul>')}`;
  }

  function scoreStep(r, d) {
    const c = d.contract, side = S.sideOf(c.declarer), t = d.tricks, need = c.level + 6;
    const s = S.scoreDeal(c, t, r.vul[side], game.mode), rubber = game.mode === 'rubber';
    const head = s.made ? (s.diff ? `達成。${s.diff}トリック多く取れました` : 'ちょうど達成しました') : `${-s.diff}トリック足りませんでした`;
    const honorChoice = (label, h) => btn('honors', label, { v: h ? h.side + ':' + h.points : '', on: h ? !!d.honors && d.honors.side === h.side && d.honors.points === h.points : !d.honors });
    const big = c.strain === 'N' ? [[150, 'A 4枚']] : [[100, '切り札の A・K・Q・J・10 のうち4枚'], [150, '5枚とも']];
    return `<h1>${head}</h1>
      <section class="card"><h2>${SIDES[side]}（親の側）が取ったトリック</h2>
      <div class="stepper">${btn('tricks', '−', { v: -1, off: t <= 0, aria: '1つ減らす' })}<strong>${t}</strong>${btn('tricks', '＋', { v: 1, off: t >= 13, aria: '1つ増やす' })}</div><p class="sub center">契約は ${contractHtml(c)}、約束は${need}トリックでした。</p></section>
      ${rubber ? `<section class="card"><h2>1人の手札に、次の組がそろっていましたか？</h2><div class="stack small">${honorChoice('いいえ')}${big.map(([p, l]) => [0, 1].map((i) => honorChoice(`${SIDES[i]}の人が、${l}（${p}点）`, { side: i, points: p })).join('')).join('')}</div></section>` : ''}
      <section class="card result"><h2>${SIDES[s.side]}に <b>${s.total.toLocaleString()}点</b></h2><table>${s.items.map((i) => `<tr><td>${i.label}${rubber ? `<small>線の${i.where === 'below' ? '下' : '上'}</small>` : ''}</td><td>${i.points.toLocaleString()}</td></tr>`).join('')}</table>
      ${d.honors ? `<p>ほかに、そろった組の点として${SIDES[d.honors.side]}に${d.honors.points}点入ります。</p>` : ''}</section>
      <div class="row">${btn('step', '戻る', { v: 'play' })}${btn('saveDeal', '記録して次へ', { cls: 'primary' })}</div>`;
  }

  function finished(r) {
    const [a, b] = r.totals;
    return `<h1>${a === b ? '引き分けです' : `${SIDES[a > b ? 0 : 1]}の勝ちです`}</h1><p class="sub">${a === b ? '' : `${Math.abs(a - b).toLocaleString()}点差でした。`}おつかれさまでした。</p>
      ${board(r)}${historyTable(r)}
      <div class="stack">${btn('again', '同じ4人でもう一度', { cls: 'primary' })}${btn('fixLast', game.closed ? '終了を取り消す' : '最後の回を直す')}${btn('go', 'はじめの画面へ', { v: 'home' })}</div>`;
  }

  function historyTable(r) {
    if (!r.rows.length) return '<section class="card"><p>まだ記録はありません。</p></section>';
    const row = (x, i) => `<tr><td>${i + 1}</td><td>${x.contract ? `${contractHtml(x.contract)} ${SEATS[x.contract.declarer]}<small>${x.score.made ? (x.score.diff ? `達成（＋${x.score.diff}）` : '達成') : `${-x.score.diff}足りず`}</small>` : '全員パス'}</td><td>${x.points[0] || ''}</td><td>${x.points[1] || ''}</td></tr>`;
    return `<section class="card"><table class="history"><tr><th>回</th><th>契約と親</th><th>南北</th><th>東西</th></tr>${r.rows.map(row).join('')}
      ${r.bonuses.map((b) => `<tr><td></td><td>${b.label}</td><td>${b.side ? '' : b.points}</td><td>${b.side ? b.points : ''}</td></tr>`).join('')}
      <tr class="sum"><td></td><td>合計</td><td>${r.totals[0]}</td><td>${r.totals[1]}</td></tr></table>
      ${game.mode === 'rubber' ? `<p class="sub">このうち線の下（約束したトリックの点）は、南北 ${r.below[0]}点、東西 ${r.below[1]}点です。</p>` : ''}</section>`;
  }

  function history() {
    const r = S.replay(game);
    return `<h1>これまでの記録</h1>${historyTable(r)}<div class="stack">${btn('go', '続ける', { v: 'deal', cls: 'primary' })}
      ${!game.deals.length || r.finished ? '' : (ui.ask === 'fix' ? `<p class="warn">今の回に入れた内容は消えます。前の回に戻りますか？</p>${btn('fixLast', '前の回に戻る')}` : btn(game.draft.step === 'deal' ? 'fixLast' : 'ask', '最後の回を直す', { v: 'fix' }))}
      ${game.mode === 'rubber' && game.deals.length && !r.finished ? (ui.ask === 'close' ? `<p class="warn">ここで終わりにして、途中の分のボーナスを足します。</p>${btn('close', '終わりにする')}` : btn('ask', '途中で終わりにする', { v: 'close' })) : ''}</div>`;
  }

  // ---- 手札の目安 ----
  function hand() {
    const h = ui.hand, a = A.analyze(h), left = 13 - a.total, sit = ui.situation;
    const row = (s) => `<div class="handrow"><b>${suit(s)}<small>${SUIT_NAME[s]}</small></b><div class="honors">${[...'AKQJ'].map((x) => btn('honor', x, { v: s + x, on: h[s].honors.includes(x), aria: SUIT_NAME[s] + 'の' + x })).join('')}</div>
      <div class="stepper">${btn('len', '−', { v: s + '-', off: h[s].length <= h[s].honors.length, aria: SUIT_NAME[s] + 'を1枚減らす' })}<strong>${h[s].length}<small>枚</small></strong>${btn('len', '＋', { v: s + '+', off: left <= 0, aria: SUIT_NAME[s] + 'を1枚増やす' })}</div></div>`;
    const type = (t, label) => btn('sit', label, { v: t, on: sit.type === t });
    const bids = sit.type === 'partner' ? ['1C', '1D', '1H', '1S', '1N', '2C', '2N'] : ['1C', '1D', '1H', '1S'];
    let out;
    if (left > 0) out = `<p>あと<b>${left}枚</b>入れると、目安が出ます。</p>`;
    else {
      const x = A.suggest(h, sit);
      out = x ? `<p class="sub">おすすめ</p><p class="call">${bidHtml(x.call)}</p><p>${x.why}</p>${x.next ? `<p>${x.next}</p>` : ''}`
        : sit.type === 'other' ? '<p>宣言が重なったあとは、下の「ふたりの合計の目安」で考えます。届きそうになければパスで大丈夫です。</p>' : '<p>パートナーか相手の宣言を選んでください。</p>';
    }
    return `<h1>手札から目安を見る</h1><p class="sub">${ui.back === 'home' ? '' : '番の人だけが見てください。'}持っている A・K・Q・J を押し、マークごとの枚数を合わせます。</p>
      <section class="card hand">${['S', 'H', 'D', 'C'].map(row).join('')}<p class="points">手札の点 <strong>${a.points}</strong><small>A4・K3・Q2・J1</small></p></section>
      <section class="card"><h2>ここまでの宣言</h2><div class="grid2">${type('open', 'まだ誰も宣言していない')}${type('partner', 'パートナーだけが宣言した')}${type('opponent', '相手だけが宣言した')}${type('other', 'それ以外')}</div>
      ${sit.type === 'partner' || sit.type === 'opponent' ? `<h2>何と言いましたか？</h2><div class="${sit.type === 'partner' ? 'grid7' : 'grid4'}">${bids.map((b) => btn('sitBid', bidHtml(b), { v: b, on: sit.bid === b })).join('')}</div>` : ''}</section>
      <section class="card advice" aria-live="polite">${out}</section>
      ${more('ふたりの合計の目安', '<table><tr><td>25点くらい</td><td>3NT・4♥・4♠</td></tr><tr><td>29点くらい</td><td>5♣・5♦</td></tr><tr><td>33点くらい</td><td>6の段（12トリック）</td></tr><tr><td>37点くらい</td><td>7の段（全部）</td></tr></table><p>マークを切り札にするなら、ふたりで8枚以上あると安心です。</p>')}
      ${more('この目安の決めごと', '<p>ハートとスペードは5枚以上で宣言し、1NT は15〜17点とする、よく使われる方法を簡単にしたものです。4人で同じ決めごとを使ってください。目安なので、違う宣言をしてもかまいません。</p>')}
      <div class="row">${btn('clearHand', '入れ直す')}${btn('closeHand', ui.back === 'home' ? '閉じる' : '手札を隠して戻る', { cls: 'primary' })}</div>`;
  }

  function help() {
    const table = (h, rows) => `<table class="history"><tr>${h.map((x) => `<th>${x}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
    return `<h1>言葉と点数の早見表</h1><section class="card">
      ${more('言葉の意味', `<dl>${C.glossary.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`)}
      ${more('達成したときの点', table(['切り札', '1トリック'], [['♣・♦', '20'], ['♥・♠', '30'], ['NT', '最初40、以後30']]) + '<p>7トリック目から数えます。約束した分は、ダブルで2倍、リダブルで4倍になります。</p>')}
      ${more('ボーナス（4回で勝負のとき）', table(['', 'ノンバル', 'バル'], [['約束の点が100点未満', '50', '50'], ['100点以上（ゲーム）', '300', '500'], ['6の段なら、さらに', '500', '750'], ['7の段なら、さらに', '1,000', '1,500']]))}
      ${more('足りなかったときの、相手の点', table(['', 'ノンバル', 'バル'], [['1トリックごと', '50', '100'], ['ダブル 1つ目', '100', '200'], ['ダブル 2・3つ目', '各200', '各300'], ['ダブル 4つ目から', '各300', '各300']]) + '<p>リダブルは、ダブルの2倍です。</p>')}
      ${more('ラバーブリッジの点', '<p>約束したトリックの点を「線の下」に書き、100点たまると1ゲームです。どちらかがゲームを取ると、両方の途中の点は0から数え直します（合計には残ります）。</p><p>先に2ゲーム取ると、2対0なら700点、2対1なら500点が付きます。途中で終わるときは、1ゲーム取っている側だけに300点、途中の点が片方だけにあればその側に100点です。</p>')}
      </section>${btn('go', '閉じる', { v: 'home', cls: 'primary wide' })}`;
  }

  // ---- 操作 ----
  const draft = () => game.draft;
  const go = (screen) => { ui.screen = screen; ui.ask = null; };
  const start = (names, mode, firstDealer) => { game = { names, mode, firstDealer, deals: [], closed: false, draft: newDraft() }; go('deal'); };

  const actions = {
    go: (v) => { if (v === 'lesson') ui.lesson = 0; if (v === 'setup' && game) ui.setup = { names: [...game.names], mode: game.mode, firstDealer: 0 }; go(v); },
    lesson: (v) => { ui.lesson += Number(v); },
    mode: (v) => { ui.setup.mode = v; }, first: (v) => { ui.setup.firstDealer = Number(v); },
    start: () => {
      if (game && game.deals.length && !S.replay(game).finished && ui.ask !== 'start') { ui.ask = 'start'; return; }
      start(ui.setup.names.map((n) => n.trim()), ui.setup.mode, ui.setup.firstDealer);
    },
    step: (v) => { draft().step = v; },
    call: (v) => { draft().calls.push(v); }, undoCall: () => { draft().calls.pop(); },
    manual: (v) => { draft().manual = v === '1'; draft().contract = v === '1' ? { doubled: 0 } : null; },
    set: (v) => { const [k, x] = v.split(':'); draft().contract[k] = k === 'strain' ? x : Number(x); },
    takeContract: () => {
      const d = draft();
      if (!d.manual) d.contract = S.auctionState(S.replay(game).dealer, d.calls).contract;
      d.winners = []; d.tricks = null; d.honors = null; d.step = 'play';
    },
    passOut: () => { game.deals.push({ contract: null }); game.draft = newDraft(); },
    win: (v) => { draft().winners.push(Number(v)); },
    undoTrick: () => { const d = draft(); d.winners.length ? d.winners.pop() : (d.step = 'auction'); },
    toScore: () => { const d = draft(); d.tricks = d.winners.length === 13 ? count(d) : d.contract.level + 6; d.step = 'score'; },
    tricks: (v) => { draft().tricks += Number(v); },
    honors: (v) => { const [s, p] = v.split(':').map(Number); draft().honors = v ? { side: s, points: p } : null; },
    saveDeal: () => {
      const d = draft();
      game.deals.push({ contract: d.contract, tricks: d.tricks, honors: d.honors, calls: d.calls, winners: d.winners, manual: d.manual });
      game.draft = newDraft();
    },
    fixLast: () => {
      if (game.closed) { game.closed = false; go('deal'); return; }
      const x = game.deals.pop();
      game.draft = Object.assign(newDraft(), x.contract ? { step: 'score', contract: x.contract, tricks: x.tricks, honors: x.honors, calls: x.calls, winners: x.winners, manual: x.manual } : { step: 'auction' });
      go('deal');
    },
    ask: (v) => { ui.ask = v; }, close: () => { game.closed = true; go('deal'); },
    again: () => { start(game.names, game.mode, S.replay(game).dealer); },
    openHand: (v) => {
      ui.hand = emptyHand(); ui.back = v ? 'deal' : 'home';
      ui.situation = v ? A.situationOf(S.replay(game).dealer, draft().calls) : { type: 'open' }; go('hand');
    },
    honor: (v) => {
      const x = ui.hand[v[0]], had = x.honors.includes(v[1]);
      const full = A.analyze(ui.hand).total >= 13;
      if (had) { x.honors = x.honors.replace(v[1], ''); x.length--; }
      else if (!full) { x.honors += v[1]; x.length++; }
      else if (x.length > x.honors.length) x.honors += v[1]; // 13枚入っているときは、小さい札を絵札に替える
    },
    len: (v) => { ui.hand[v[0]].length += v[1] === '+' ? 1 : -1; },
    sit: (v) => { ui.situation = { type: v }; }, sitBid: (v) => { ui.situation.bid = v; },
    clearHand: () => { ui.hand = emptyHand(); }, closeHand: () => { ui.hand = emptyHand(); go(ui.back); },
  };

  function render(top) {
    const screens = { home, lesson, setup, deal: play, history, hand, help };
    const html = (ui.notice ? `<p class="warn">${ui.notice}</p>` : '') + screens[ui.screen]();
    app.innerHTML = html.replace(/([♠♥♦♣])(?!\uFE0E)/g, '$1\uFE0E'); // スマホで絵文字に変わるのを防ぐ
    if (top) { window.scrollTo(0, 0); app.focus({ preventScroll: true }); }
  }
  const place = () => ui.screen + (ui.screen === 'deal' ? draft().step + game.deals.length : ui.screen === 'lesson' ? ui.lesson : '');

  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const before = place(), { act, v } = b.dataset;
    actions[act](v);
    save();
    const moved = place() !== before;
    render(moved);
    if (!moved) { // 描き直しても、キーボード操作の位置を保つ
      const same = [...app.querySelectorAll('[data-act]')].find((x) => x.dataset.act === act && x.dataset.v === v);
      if (same) same.focus({ preventScroll: true });
    }
  });
  app.addEventListener('input', (e) => { if (e.target.dataset.name) ui.setup.names[e.target.dataset.name] = e.target.value; });

  render();
})();
