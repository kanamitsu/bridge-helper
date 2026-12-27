const test = require('node:test'), assert = require('node:assert/strict');
const A = require('../js/advice.js'), S = require('../js/scoring.js');
const hand = (t) => { const o = {}; t.split(' ').forEach((x, i) => { o['SHDC'[i]] = { length: x === '-' ? 0 : x.length, honors: x.replace(/[^AKQJ]/g, '') }; }); return o; };
const say = (t, type = 'open', bid) => A.suggest(hand(t), { type, bid })?.call;

test('最初の宣言', () => {
  assert.equal(say('AKxxx Kxx Qx xxx'), '1S');
  assert.equal(say('AKxx Kxx Qxx Kxx'), '1N');
  assert.equal(say('AKxx Kxxx Qxx xx'), '1D');
  assert.equal(say('AKxx Kxx Qxx xxx'), '1C');
  assert.equal(say('AKxxx xxx Qx xxx'), 'P');
  assert.equal(say('AKQx AKx AQx xxx'), '2C');
  assert.equal(say('AKQxx KQxxx x xx'), '1S');
});
test('パートナーに答える', () => {
  assert.equal(say('Kxx Axxx xxx xxx', 'partner', '1S'), '2S');
  assert.equal(say('Kxxx AKx Qxx xxx', 'partner', '1S'), '3S');
  assert.equal(say('Kxxx AKx Qxx Kxx', 'partner', '1S'), '4S');
  assert.equal(say('Kxxx xx Axxx xxx', 'partner', '1H'), '1S');
  assert.equal(say('xx Kxx Axxx xxxx', 'partner', '1S'), '1N');
  assert.equal(say('Kxxx Axxx xxx xx', 'partner', '1C'), '1H');
  assert.equal(say('Kxx AQx Qxxx xxx', 'partner', '1N'), '3N');
  assert.equal(say('Jxxxxx xx xxx xx', 'partner', '1N'), '2S');
  assert.equal(say('xxx xxx xxxx xxx', 'partner', '2C'), '2D');
});
test('相手が先に宣言', () => {
  assert.equal(say('AQxxx Kxx xx xxx', 'opponent', '1H'), '1S');
  assert.equal(say('AQxx x Kxxx Kxxx', 'opponent', '1H'), 'X');
  assert.equal(say('xxxx xxx Kxx Kxx', 'opponent', '1H'), 'P');
});
test('場面の判定', () => {
  assert.equal(A.situationOf(0, ['P', 'P']).type, 'open');
  assert.deepEqual(A.situationOf(0, ['1S', 'P']), { type: 'partner', bid: '1S' });
  assert.deepEqual(A.situationOf(0, ['1S', 'P', 'P']), { type: 'opponent', bid: '1S' });
  assert.equal(A.situationOf(0, ['1S', '2C']).type, 'other');
});
test('でたらめな手札6万通りでも、言えない宣言を勧めない', () => {
  const deck = [...'SHDC'].flatMap((s) => [...'AKQJ', ...'xxxxxxxxx'].map((r) => [s, r]));
  const cases = [['open'], ...['1C', '1D', '1H', '1S', '1N', '2C', '2N'].map((b) => ['partner', b]), ...['1C', '1D', '1H', '1S'].map((b) => ['opponent', b])];
  for (let n = 0; n < 5000; n++) {
    for (let i = 0; i < 13; i++) { const j = i + Math.floor(Math.random() * (52 - i)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const h = {}; for (const s of 'SHDC') { const cs = deck.slice(0, 13).filter((x) => x[0] === s); h[s] = { length: cs.length, honors: cs.map((x) => x[1]).filter((r) => r !== 'x').join('') }; }
    for (const [type, bid] of cases) {
      const r = A.suggest(h, { type, bid }), calls = type === 'open' ? [] : type === 'partner' ? [bid, 'P'] : [bid], st = S.auctionState(0, calls);
      assert.ok(r && (r.call === 'P' || (r.call === 'X' ? st.canDouble : S.isBid(r.call) && st.canBid(r.call))), JSON.stringify([h, type, bid, r]));
      if (/^[1-7][SHDC]$/.test(r.call) && !['2C', '2D'].includes(r.call)) assert.ok(h[r.call[1]].length >= 3, JSON.stringify([h, type, bid, r]));
    }
  }
});
