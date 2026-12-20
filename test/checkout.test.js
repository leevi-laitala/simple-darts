import test from 'node:test';
import assert from 'node:assert/strict';
import { checkout } from '../public/checkout.js';
import { parseDart } from '../public/dart.js';

// Every score reachable with 1, 2 and 3 darts, worked out independently of
// checkout(): start from the finishing darts and keep adding one dart before.
function finishable(doubleOut) {
  const all = ['25', 'D25'];
  for (let n = 1; n <= 20; n++) all.push(`${n}`, `D${n}`, `T${n}`);
  const points = [...new Set(all.map((d) => parseDart(d).points))];
  const byDarts = [new Set(all.filter((d) => !doubleOut || d[0] === 'D').map((d) => parseDart(d).points))];
  for (let i = 1; i < 3; i++) {
    byDarts.push(new Set([...byDarts[i - 1]].flatMap((s) => [s, ...points.map((p) => s + p)])));
  }
  return byDarts;
}

for (const doubleOut of [true, false]) {
  test(`${doubleOut ? 'double' : 'single'} out: finds a correct finish whenever one exists`, () => {
    const possible = finishable(doubleOut);
    for (let dartsLeft = 1; dartsLeft <= 3; dartsLeft++) {
      for (let score = 0; score <= 501; score++) {
        const finish = checkout(score, dartsLeft, doubleOut);
        const where = `${score} with ${dartsLeft}: ${finish}`;
        assert.equal(finish !== null, possible[dartsLeft - 1].has(score), where);
        if (!finish) continue;
        const darts = finish.map(parseDart);
        assert.equal(darts.reduce((sum, d) => sum + d.points, 0), score, where);
        assert.ok(darts.length <= dartsLeft, where);
        if (doubleOut) assert.equal(darts.at(-1).multiplier, 2, where);
      }
    }
  });
}

test('suggests finishes a casual player would pick', () => {
  const out = (score, darts = 3, doubleOut = true) => checkout(score, darts, doubleOut)?.join(' ');
  assert.equal(out(51), '19 D16');
  assert.equal(out(60), '20 D20');
  assert.equal(out(40), 'D20');
  assert.equal(out(32), 'D16');
  assert.equal(out(3), '1 D1');
  assert.equal(out(100), 'T20 D20');
  assert.equal(out(170), 'T20 T20 D25');
  assert.equal(out(50), '18 D16');
  assert.equal(out(50, 1), 'D25');
  assert.equal(out(51, 3, false), 'T17');
  assert.equal(out(169), undefined);
  assert.equal(out(51, 1), undefined);
});
