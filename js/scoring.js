// 点数計算と、入札（オークション）のルール。画面には触らない計算だけのファイル。
// 席は 0=北 1=東 2=南 3=西（時計回り）。ペアは 0=南北 1=東西。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Scoring = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const STRAINS = ['C', 'D', 'H', 'S', 'N']; // 弱い順。N はノートランプ
  const TRICK_POINTS = { C: 20, D: 20, H: 30, S: 30, N: 30 };
  const CHICAGO_DEALS = 4;
  const sideOf = (seat) => seat % 2;
  const leftOf = (seat) => (seat + 1) % 4;
  const partnerOf = (seat) => (seat + 2) % 4;

  // 1回分の点数。contract = {level, strain, doubled: 0|1|2, declarer}
  // mode: 'chicago'（1回ごとに完結） / 'rubber'
  // 返す items の where は、ラバーブリッジで線の下(below)・上(above)のどちらに書くか。
  function scoreDeal(contract, tricks, vulnerable, mode) {
    const { level, strain, doubled } = contract;
    const mult = [1, 2, 4][doubled];
    const diff = tricks - (level + 6);
    const items = [];
    const add = (label, points, where = 'above') => items.push({ label, points, where });

    if (diff < 0) {
      const down = -diff;
      let points = 0;
      for (let i = 1; i <= down; i++) {
        if (!doubled) points += vulnerable ? 100 : 50;
        else {
          let p;
          if (i === 1) p = vulnerable ? 200 : 100;
          else if (i <= 3) p = vulnerable ? 300 : 200;
          else p = 300;
          points += p * doubled; // リダブルはダブルの2倍
        }
      }
      add(`${down}トリック足りなかった分`, points);
      return { made: false, diff, side: 1 - sideOf(contract.declarer), items, total: points, trickPoints: 0 };
    }

    const trickPoints = (TRICK_POINTS[strain] * level + (strain === 'N' ? 10 : 0)) * mult;
    add('約束したトリックの点', trickPoints, 'below');
    if (diff > 0) {
      const each = doubled ? (vulnerable ? 200 : 100) * doubled : TRICK_POINTS[strain];
      add(`多く取れた ${diff}トリックの点`, each * diff);
    }
    if (doubled) add(doubled === 1 ? 'ダブルされて達成したボーナス' : 'リダブルで達成したボーナス', 50 * doubled);
    if (level === 6) add('スモールスラム（12トリックの約束）のボーナス', vulnerable ? 750 : 500);
    if (level === 7) add('グランドスラム（13トリックの約束）のボーナス', vulnerable ? 1500 : 1000);
    if (mode === 'chicago') {
      if (trickPoints >= 100) add('ゲーム（約束の点が100点以上）のボーナス', vulnerable ? 500 : 300);
      else add('達成のボーナス（パートスコア）', 50);
    }
    return { made: true, diff, side: sideOf(contract.declarer), items, trickPoints,
      total: items.reduce((s, i) => s + i.points, 0) };
  }

  // シカゴ：1回目は両方ノンバル、2・3回目は配った側だけバル、4回目は両方バル。
  function chicagoVul(dealIndex, dealer) {
    if (dealIndex === 0) return [false, false];
    if (dealIndex >= 3) return [true, true];
    return [sideOf(dealer) === 0, sideOf(dealer) === 1];
  }

  // 記録を最初から計算し直して、今の状態を返す。
  // game = {mode, firstDealer, deals: [{contract|null, tricks, honors: {side, points}|null}], closed}
  function replay(game) {
    const rubber = game.mode === 'rubber';
    let dealer = game.firstDealer;
    let counted = 0; // シカゴで数える回数（全員パスは数えない）
    let games = [0, 0], part = [0, 0], finished = false;
    const totals = [0, 0], below = [0, 0], rows = [], bonuses = [];
    const vulNow = () => rubber ? games.map((g) => g > 0) : chicagoVul(counted, dealer);

    for (const deal of game.deals) {
      const vul = vulNow();
      const row = { dealer, vul, contract: deal.contract, tricks: deal.tricks, points: [0, 0], score: null, wonGame: false };
      if (deal.contract) {
        const s = scoreDeal(deal.contract, deal.tricks, vul[sideOf(deal.contract.declarer)], game.mode);
        row.score = s;
        row.points[s.side] += s.total;
        if (rubber) {
          if (s.made) {
            part[s.side] += s.trickPoints;
            below[s.side] += s.trickPoints;
            if (part[s.side] >= 100) { games[s.side]++; part = [0, 0]; row.wonGame = true; }
          }
          if (deal.honors) { row.honors = deal.honors; row.points[deal.honors.side] += deal.honors.points; }
        }
        counted++;
        dealer = leftOf(dealer);
      } else if (rubber) {
        dealer = leftOf(dealer); // シカゴの全員パスは同じ人が配り直す
      }
      totals[0] += row.points[0]; totals[1] += row.points[1];
      rows.push(row);
      if (rubber && Math.max(...games) === 2) { finished = true; break; }
      if (!rubber && counted === CHICAGO_DEALS) { finished = true; break; }
    }

    if (rubber) {
      const bonus = (side, label, points) => { bonuses.push({ side, label, points }); totals[side] += points; };
      if (finished) {
        const w = games[0] === 2 ? 0 : 1;
        bonus(w, 'ラバー（2ゲーム先取）のボーナス', games[1 - w] ? 500 : 700);
      } else if (game.closed) {
        if (games[0] !== games[1]) bonus(games[0] ? 0 : 1, '途中終了：1ゲーム取っている側', 300);
        if ((part[0] > 0) !== (part[1] > 0)) bonus(part[0] ? 0 : 1, '途中終了：途中の点がある側', 100);
      }
    }
    if (game.closed) finished = true;
    return { rows, totals, below, games, part, bonuses, finished, dealer, vul: vulNow(), dealNumber: counted + 1 };
  }

  // ---- 入札 ----
  // call は 'P'（パス） 'X'（ダブル） 'XX'（リダブル） '1C'〜'7N'
  const bidRank = (bid) => (Number(bid[0]) - 1) * 5 + STRAINS.indexOf(bid[1]);
  const isBid = (call) => /^[1-7][CDHSN]$/.test(call);

  function auctionState(dealer, calls) {
    let lastBid = null, lastBidder = null, doubled = 0;
    calls.forEach((call, i) => {
      if (isBid(call)) { lastBid = call; lastBidder = (dealer + i) % 4; doubled = 0; }
      else if (call === 'X') doubled = 1;
      else if (call === 'XX') doubled = 2;
    });
    const turn = (dealer + calls.length) % 4;
    const passes = calls.length - 1 - calls.map((c) => c !== 'P').lastIndexOf(true);
    const passedOut = !lastBid && passes >= 4;
    const finished = passedOut || (!!lastBid && passes >= 3);
    let contract = null;
    if (finished && lastBid) {
      // 親は、最後に競り勝ったペアのうち、そのマークを先に言った人
      const declarer = calls.reduce((found, call, i) => {
        const seat = (dealer + i) % 4;
        return found === null && isBid(call) && call[1] === lastBid[1] && sideOf(seat) === sideOf(lastBidder) ? seat : found;
      }, null);
      contract = { level: Number(lastBid[0]), strain: lastBid[1], doubled, declarer };
    }
    const opponentBid = lastBid && sideOf(lastBidder) !== sideOf(turn);
    return { turn, finished, passedOut, contract, lastBid, lastBidder, doubled,
      canDouble: !finished && !!opponentBid && doubled === 0,
      canRedouble: !finished && !!lastBid && !opponentBid && doubled === 1,
      canBid: (bid) => !finished && (!lastBid || bidRank(bid) > bidRank(lastBid)) };
  }

  return { STRAINS, sideOf, leftOf, partnerOf, scoreDeal, chicagoVul, replay, auctionState, isBid, bidRank };
});
