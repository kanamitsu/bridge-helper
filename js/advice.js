// 手札から「何と言うとよいか」の目安を出す。画面には触らない計算だけのファイル。
// 前提（入門用の決めごと）：5枚メジャー、1NT は15〜17点、2♣ は22点以上の強い手。
// 決めごとを変えたいときは RULES の数字と、下の各関数を直す。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Advice = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const RULES = { open: 12, nt1: [15, 17], nt2: [20, 21], strong: 22, respond: 6 };
  const HONOR = { A: 4, K: 3, Q: 2, J: 1 };
  const RANK = { C: 0, D: 1, H: 2, S: 3 };
  const NAME = { S: 'スペード', H: 'ハート', D: 'ダイヤ', C: 'クラブ' };

  // hand = {S: {honors: 'AK', length: 5}, H: ..., D: ..., C: ...}
  function analyze(hand) {
    const len = {}; let points = 0, total = 0;
    for (const s of ['S', 'H', 'D', 'C']) {
      len[s] = hand[s].length; total += len[s];
      for (const h of hand[s].honors) points += HONOR[h];
    }
    const shape = Object.values(len).sort((a, b) => b - a).join('');
    return { points, len, total, balanced: ['4333', '4432', '5332'].includes(shape) };
  }

  const result = (call, why, next) => ({ call, why, next: next || '' });
  // いちばん長いマーク。同じ枚数なら、5枚以上は強いほう、4枚は弱いほう（安く言えるほう）。
  function longest(len, suits) {
    const max = Math.max(...suits.map((s) => len[s]));
    const tied = suits.filter((s) => len[s] === max).sort((a, b) => RANK[a] - RANK[b]);
    return max >= 5 ? tied[tied.length - 1] : tied[0];
  }

  function opening(h) {
    const { points: p, len, balanced } = h;
    if (p >= RULES.strong) return result('2C', `${p}点はとても強い手です。クラブの枚数に関係なく「2♣」と言って、強さを伝えます。`, 'パートナーは、弱くてもパスをしない約束です。');
    if (p < RULES.open) return result('P', `最初に宣言する目安は${RULES.open}点以上です。${p}点なので、パスにします。`);
    if (balanced && p >= RULES.nt1[0] && p <= RULES.nt1[1]) return result('1N', `${p}点で、4つのマークの枚数のかたよりが少ない手です。1NT は「15〜17点で、かたよりが少ない」と伝える言葉です。`);
    if (balanced && p >= RULES.nt2[0] && p <= RULES.nt2[1]) return result('2N', `${p}点で、枚数のかたよりが少ない手です。2NT は「20〜21点で、かたよりが少ない」と伝える言葉です。`);
    const best = longest(len, ['C', 'D', 'H', 'S']);
    if (len[best] >= 5) return result('1' + best, `${RULES.open}点以上あり、${NAME[best]}が${len[best]}枚と長いので、そのマークから始めます。`);
    const minor = len.D > len.C || (len.D === len.C && len.D >= 4) ? 'D' : 'C';
    return result('1' + minor, `${RULES.open}点以上ありますが、5枚以上のマークがありません。その場合は、ダイヤとクラブのうち長いほうから始めます。`, '3枚しかなくても使う言い方です。');
  }

  function respondSuit(h, bid) {
    const { points: p, len, balanced } = h, s = bid[1], major = s === 'H' || s === 'S';
    if (p < RULES.respond) return result('P', `パートナーに答える目安は${RULES.respond}点以上です。${p}点なので、パスにします。`);
    const slam = p >= 16 ? 'とても強い手なので、12トリック以上も狙えます。慣れた人がいれば相談してみてください。' : '';
    if (major) {
      if (len[s] >= 3) {
        const level = p <= 9 ? 2 : p <= 12 ? 3 : 4;
        const text = { 2: '6〜9点なので、1つだけ上げます。', 3: '10〜12点なので、2つ上げて「もう少しで100点に届く」と伝えます。', 4: '13点以上あるので、ボーナスの大きい4の段まで上げます。' }[level];
        return result(level + s, `${NAME[s]}が${len[s]}枚あり、ふたりで8枚以上になります。${text}`, slam);
      }
      if (s === 'H' && len.S >= 4) return result('1S', 'スペードが4枚以上あるので、1の段で伝えます。', 'パートナーは、もう一度何か言う約束です。');
      if (p <= 9) return result('1N', `${NAME[s]}は2枚以下で、6〜9点です。1NT で「少しだけ点がある」と伝えます。`);
      const others = ['C', 'D'].concat(s === 'S' && len.H >= 5 ? ['H'] : []);
      const best = longest(len, others);
      return result('2' + best, `10点以上あり、${NAME[best]}が${len[best]}枚あるので、2の段で伝えます。`, 'パートナーは、もう一度何か言う約束です。' + slam);
    }
    if (Math.max(len.H, len.S) >= 4) {
      const best = longest(len, ['H', 'S']);
      return result('1' + best, `${NAME[best]}が${len[best]}枚あります。まず、ハートかスペードの4枚以上を伝えます。`, 'パートナーは、もう一度何か言う約束です。' + slam);
    }
    if (!balanced) {
      if (s === 'C' && len.D >= 4) return result('1D', `ダイヤが${len.D}枚あるので、1の段で伝えます。`, 'パートナーは、もう一度何か言う約束です。' + slam);
      if (len[s] >= (s === 'C' ? 5 : 4) && p <= 12) return result((p <= 9 ? 2 : 3) + s, `${NAME[s]}が${len[s]}枚あり、パートナーと合います。${p <= 9 ? '6〜9点なので1つ' : '10〜12点なので2つ'}上げます。`);
      if (s === 'D' && len.C >= 4 && p >= 10) return result('2C', `10点以上あり、クラブが${len.C}枚あるので伝えます。`, 'パートナーは、もう一度何か言う約束です。' + slam);
    }
    if (p <= 10) return result('1N', 'ハートもスペードも4枚なく、6〜10点です。1NT で伝えます。');
    if (p <= 12) return result('2N', 'ハートもスペードも4枚なく、11〜12点です。2NT で「もう少しで100点に届く」と伝えます。');
    return result('3N', 'ハートもスペードも4枚なく、13点以上あります。ボーナスの大きい 3NT にします。', slam);
  }

  // パートナーの 1NT・2NT に答える。low はパートナーの最低点。
  function respondNT(h, bid) {
    const { points: p, len } = h, two = bid === '2N', low = two ? 20 : 15, high = two ? 21 : 17;
    const m = longest(len, ['H', 'S']);
    const sum = `パートナーの${low}〜${high}点と合わせて${low + p}〜${high + p}点です。`;
    const game = 25 - low; // ゲームに届く点
    if (low + p >= 37) return result('7N', sum + '37点以上なら、13トリック全部を狙えます。');
    if (low + p >= 33) return result('6N', sum + '33点以上なら、12トリックを狙えます。');
    if (high + p >= 33) return result('4N', sum + '4NT で「点が多いほうなら 6NT へ」と誘います。', 'パートナーは、点が少ないほうならパスをします。');
    if (len[m] >= 6 && p >= (two ? 4 : 8)) return result('4' + m, `${sum}${NAME[m]}が${len[m]}枚あり、ふたりで8枚以上になります。`);
    if (p >= game) {
      if (len[m] >= 5) return result('3' + m, `${sum}${NAME[m]}が${len[m]}枚あることを伝えます。`, `パートナーは、${NAME[m]}が3枚以上なら4${m === 'H' ? '♥' : '♠'}、2枚なら 3NT と言います。`);
      return result('3N', sum + '25点くらいあれば、3NT（9トリック）を狙えます。');
    }
    if (!two && p >= 8) return result('2N', sum + '2NT で「点が多いほうなら 3NT へ」と誘います。');
    if (!two && Math.max(len.D, len.H, len.S) >= 5) {
      const best = longest(len, ['D', 'H', 'S']);
      return result('2' + best, `点は少なめですが、${NAME[best]}が${len[best]}枚あります。切り札にしたほうがトリックを取りやすくなります。`, 'パートナーは、ここでパスをする約束です。');
    }
    return result('P', sum + 'ボーナスの大きい約束には届きにくいので、パスにします。');
  }

  function respondStrong(h) {
    const { points: p, len } = h, best = longest(len, ['C', 'D', 'H', 'S']);
    if (p < 8) return result('2D', `「2♣」はとても強い手の合図なので、パスはしません。8点未満のときは「2♦」と言います。`, 'ダイヤの枚数は関係ありません。');
    if (len[best] >= 5) return result((RANK[best] >= 2 ? 2 : 3) + best, `8点以上あり、${NAME[best]}が${len[best]}枚あることを伝えます。`);
    return result('2N', '8点以上あり、5枚以上のマークがないことを伝えます。');
  }

  // 相手が1の段でマークを宣言し、パートナーがまだ何も言っていないとき
  function overcall(h, bid) {
    const { points: p, len, balanced } = h, their = bid[1];
    const suits = ['C', 'D', 'H', 'S'].filter((s) => s !== their);
    const takeout = len[their] <= 2 && suits.every((s) => len[s] >= 3);
    if (p >= 17 && !(balanced && p <= 18)) return result('X', `${p}点の強い手です。まずダブルで「点がある」と伝え、次の番で自分のマークを言います。`);
    if (balanced && p >= 15 && p <= 18 && h.stopper) return result('1N', `15〜18点で枚数のかたよりが少なく、相手の${NAME[their]}も止められそうです。`);
    const best = longest(len, suits);
    if (len[best] >= 5) {
      const level = RANK[best] > RANK[their] ? 1 : 2, need = level === 1 ? 8 : 11;
      if (p >= need) return result(level + best, `${NAME[best]}が${len[best]}枚あり、${level}の段で言う目安の${need}点以上です。`);
    }
    if (p >= RULES.open && takeout) return result('X', `12点以上あり、相手の${NAME[their]}が少なく、ほかのマークは3枚以上あります。ダブルで「好きなマークを選んで」とパートナーに頼みます。`);
    return result('P', '割り込むには、5枚以上の長いマークか、十分な点が目安です。今回はパスにします。');
  }

  // situation = {type: 'open'|'partner'|'opponent', bid}
  function suggest(hand, situation) {
    const h = analyze(hand);
    if (h.total !== 13) return null;
    if (situation.type === 'open') return opening(h);
    const bid = situation.bid;
    if (situation.type === 'partner') {
      if (bid === '2C') return respondStrong(h);
      if (bid === '1N' || bid === '2N') return respondNT(h, bid);
      if (/^1[CDHS]$/.test(bid)) return respondSuit(h, bid);
    }
    if (situation.type === 'opponent' && /^1[CDHS]$/.test(bid)) {
      const t = hand[bid[1]];
      h.stopper = t.honors.includes('A') || (t.honors.includes('K') && t.length >= 2) || (t.honors.includes('Q') && t.length >= 3);
      return overcall(h, bid);
    }
    return null; // 目安を用意していない場面
  }

  // 入札の記録から、今の番の人がどの場面にいるかを決める
  function situationOf(dealer, calls) {
    const turn = (dealer + calls.length) % 4;
    const said = calls.map((c, i) => ({ c, seat: (dealer + i) % 4 })).filter((x) => x.c !== 'P');
    if (!said.length) return { type: 'open' };
    if (said.length > 1) return { type: 'other' };
    const type = (said[0].seat - turn + 4) % 4 === 2 ? 'partner' : 'opponent';
    const ok = type === 'partner' ? /^(1[CDHSN]|2C|2N)$/ : /^1[CDHS]$/;
    return ok.test(said[0].c) ? { type, bid: said[0].c } : { type: 'other' };
  }

  return { analyze, suggest, situationOf, RULES };
});
