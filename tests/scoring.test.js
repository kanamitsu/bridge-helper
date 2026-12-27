const test = require('node:test'), assert = require('node:assert/strict');
const S = require('../js/scoring.js');
const c = (t, declarer = 0) => ({ level: +t[0], strain: t[1], doubled: t.length - 2, declarer }); // 例 '4Sx'
const pts = (t, tricks, vul) => { const r = S.scoreDeal(c(t), tricks, vul, 'chicago'); return r.made ? r.total : -r.total; };

test('1回ごとの点数（よく知られた値）', () => {
  for (const [t, n, nv, v] of [
    ['1C', 7, 70, 70], ['1N', 7, 90, 90], ['1N', 8, 120, 120], ['2H', 8, 110, 110], ['2H', 9, 140, 140],
    ['3N', 9, 400, 600], ['3N', 10, 430, 630], ['4S', 10, 420, 620], ['4S', 11, 450, 650], ['5D', 11, 400, 600],
    ['6H', 12, 980, 1430], ['6N', 12, 990, 1440], ['6C', 12, 920, 1370], ['7S', 13, 1510, 2210], ['7N', 13, 1520, 2220],
    ['2Sx', 8, 470, 670], ['2Sx', 9, 570, 870], ['1Nxx', 7, 560, 760], ['1Cx', 7, 140, 140], ['1Cxx', 8, 430, 630],
    ['7Nxx', 13, 2280, 2980],
    ['4S', 9, -50, -100], ['4S', 7, -150, -300], ['4Sx', 9, -100, -200], ['4Sx', 8, -300, -500],
    ['4Sx', 7, -500, -800], ['4Sx', 6, -800, -1100], ['4Sxx', 6, -1600, -2200], ['7Nxx', 0, -7000, -7600],
  ]) { assert.equal(pts(t, n, false), nv, t + n + ' NV'); assert.equal(pts(t, n, true), v, t + n + ' V'); }
});

test('シカゴ：バルの順、全員パスは配り直し、4回で終わり', () => {
  const g = { mode: 'chicago', firstDealer: 1, deals: [] };
  assert.deepEqual(S.replay(g).vul, [false, false]);
  g.deals.push({ contract: null });
  assert.equal(S.replay(g).dealer, 1); assert.equal(S.replay(g).dealNumber, 1);
  g.deals.push({ contract: c('3N'), tricks: 9 });
  let r = S.replay(g); assert.equal(r.dealer, 2); assert.deepEqual(r.vul, [true, false]);
  g.deals.push({ contract: c('4S', 1), tricks: 9 });
  r = S.replay(g); assert.deepEqual(r.vul, [false, true]); assert.deepEqual(r.totals, [450, 0]);
  g.deals.push({ contract: c('2H', 1), tricks: 8 });
  assert.deepEqual(S.replay(g).vul, [true, true]);
  g.deals.push({ contract: c('3N'), tricks: 9 });
  r = S.replay(g); assert.equal(r.finished, true); assert.deepEqual(r.totals, [1050, 110]);
});

test('ラバー：途中の点が積み上がり、ゲームで消える', () => {
  const g = { mode: 'rubber', firstDealer: 0, deals: [
    { contract: c('2H'), tricks: 9 }, { contract: c('1N', 1), tricks: 7 }, { contract: c('1N'), tricks: 7, honors: { side: 0, points: 150 } } ] };
  let r = S.replay(g);
  assert.deepEqual(r.games, [1, 0]); assert.deepEqual(r.part, [0, 0]); assert.deepEqual(r.vul, [true, false]);
  assert.deepEqual(r.totals, [60 + 30 + 40 + 150, 40]);
  g.deals.push({ contract: c('3N'), tricks: 9 });
  r = S.replay(g); assert.equal(r.finished, true); assert.equal(r.bonuses[0].points, 700); assert.deepEqual(r.totals, [280 + 100 + 700, 40]);
});

test('ラバー：2対1は500、途中終了は300と100', () => {
  const win = (d) => ({ contract: c('3N', d), tricks: 9 });
  assert.equal(S.replay({ mode: 'rubber', firstDealer: 0, deals: [win(0), win(1), win(1)] }).bonuses[0].points, 500);
  const r = S.replay({ mode: 'rubber', firstDealer: 0, closed: true, deals: [win(0), { contract: c('1N', 1), tricks: 7 }] });
  assert.deepEqual(r.totals, [400, 140]);
});

test('入札：親の決まり方・ダブル・終わり方', () => {
  let a = S.auctionState(0, ['1S', 'P', '2S', 'P', '4S', 'P', 'P', 'P']);
  assert.deepEqual(a.contract, { level: 4, strain: 'S', doubled: 0, declarer: 0 });
  a = S.auctionState(3, ['P', '1H', '2H', '3H', 'P', 'P']); // 相手が先に同じマークを言っても関係ない
  assert.equal(a.finished, false);
  assert.equal(S.auctionState(3, ['P', '1H', '2H', '3H', 'P', 'P', 'P']).contract.declarer, 0);
  assert.equal(S.auctionState(0, ['P', 'P', 'P']).finished, false);
  assert.equal(S.auctionState(0, ['P', 'P', 'P', 'P']).passedOut, true);
  a = S.auctionState(0, ['P', 'P', 'P', '1C']); assert.equal(a.finished, false);
  assert.equal(a.canDouble, true); assert.equal(a.canBid('1C'), false); assert.equal(a.canBid('1D'), true);
  a = S.auctionState(0, ['1C', 'X']); assert.equal(a.canRedouble, true); assert.equal(a.canDouble, false);
  assert.equal(S.auctionState(0, ['1C', 'X', 'P']).canRedouble, false);
  assert.equal(S.auctionState(0, ['1C', 'X', '1D']).doubled, 0);
  assert.equal(S.auctionState(0, ['1C', 'P', 'P', 'X', 'P', 'P', 'P']).contract.doubled, 1);
});
