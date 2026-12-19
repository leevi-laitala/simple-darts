import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, play, undo } from '../public/engine.js';
import { modes } from '../public/modes.js';

// Turns are written as totals, which is how the game is talked about. Each
// becomes three darts: 57 is T19 0 0, 78 is T20 18 0.
function turn(total) {
  const darts = [];
  for (let left = total; darts.length < 3; ) {
    const dart = left >= 60 ? 'T20' : left > 20 ? (left % 3 ? '20' : `T${left / 3}`) : `${left}`;
    darts.push(dart);
    left -= dart === 'T20' ? 60 : dart[0] === 'T' ? left : Number(dart);
  }
  return darts;
}
const naula = (players, ...totals) =>
  ({ ...newGame('naula', {}, players), darts: totals.flatMap(turn) });
const lives = (game) => play(game).players.map((p) => p.lives);
const cardOf = (game, i) => {
  const state = play(game);
  const dartsLeft = !state.over && state.active === i ? 3 - state.players[i].darts.length : 0;
  return modes.naula.card(state.players[i], dartsLeft, state);
};
const AB = ['Ann', 'Bo'];
const ABC = ['Ann', 'Bo', 'Cy'];

test('the helper writes the totals it is asked for', () => {
  for (const total of [0, 1, 2, 12, 20, 27, 40, 57, 60, 78, 100, 180]) {
    const state = play(naula(ABC, total));
    assert.equal(state.players[0].darts.reduce((sum, d) => sum + d.points, 0), total);
  }
});

test('everyone starts with five lives and the first turn is free', () => {
  assert.deepEqual(lives(naula(ABC)), [5, 5, 5]);
  assert.deepEqual(lives(naula(ABC, 0)), [5, 5, 5]);
});

test('the example: 57, then 27 loses a life, then the next one must beat 27', () => {
  assert.deepEqual(lives(naula(ABC, 57, 27)), [5, 4, 5]);
  assert.equal(play(naula(ABC, 57, 27)).target, 27);
  assert.deepEqual(lives(naula(ABC, 57, 27, 28)), [5, 4, 5]);
});

test('lives are marked off from left to right', () => {
  assert.deepEqual(cardOf(naula(AB, 57, 27), 1).lives, ['lost', 'full', 'full', 'full', 'full']);
  assert.deepEqual(cardOf(naula(AB, 57, 27, 60, 27), 1).lives, ['lost', 'lost', 'full', 'full', 'full']);
});

test('an equal total loses a life, one more is enough', () => {
  assert.deepEqual(lives(naula(AB, 57, 57)), [5, 4]);
  assert.deepEqual(lives(naula(AB, 57, 58)), [5, 5]);
  assert.deepEqual(lives(naula(AB, 0, 0)), [5, 4]);
});

// Ann always throws 60 and Bo 5, so Bo loses a life every round and Ann none.
const boFails = (times) => Array(times).fill([60, 5]).flat();

test('the fifth failure halves the last life and gives a second try at the same target', () => {
  const game = naula(ABC, ...Array(4).fill([60, 5, 6]).flat(), 78, 12);
  const state = play(game);
  assert.equal(state.active, 1, 'still Bo');
  assert.equal(state.target, 78, 'the failed 12 is forgotten');
  assert.deepEqual(state.players[1].darts, []);
  assert.deepEqual(cardOf(game, 1).lives, ['lost', 'lost', 'lost', 'lost', 'half']);
  assert.equal(cardOf(game, 1).note, 'Try again, beat 78');
});

test('a second try that succeeds keeps the half life and sets the target', () => {
  const state = play(naula(AB, ...boFails(4), 78, 12, 79));
  assert.equal(state.players[1].lives, 1);
  assert.equal(state.players[1].half, true);
  assert.equal(state.target, 79);
  assert.equal(state.active, 0);
  assert.equal(state.over, false);
});

test('a second try that fails knocks the player out, and the next one beats that total', () => {
  const game = naula(ABC, ...Array(4).fill([60, 5, 6]).flat(), 78, 12, 78);
  const state = play(game);
  assert.equal(state.players[1].lives, 0);
  assert.equal(state.players[1].place, 3);
  assert.equal(state.over, false);
  assert.equal(state.active, 2);
  assert.equal(state.target, 78);
  assert.equal(cardOf(game, 1).note, 'Out');
});

test('with half a life there is no second try', () => {
  const state = play(naula(AB, ...boFails(4), 78, 12, 79, 80, 12));
  assert.equal(state.players[1].lives, 0);
  assert.equal(state.over, true);
  assert.equal(state.winner.name, 'Ann');
});

test('knocked-out players are skipped and the last one alive wins', () => {
  const boOut = [...Array(4).fill([60, 5, 6]).flat(), 60, 5, 5];
  assert.equal(play(naula(ABC, ...boOut, 6)).active, 0);
  assert.equal(play(naula(ABC, ...boOut, 6, 60)).active, 2, 'Bo is skipped');

  const game = naula(ABC, ...boOut, 6, ...Array(4).fill([60, 5]).flat(), 60, 5, 5);
  const state = play(game);
  assert.deepEqual(state.players.map((p) => p.place), [1, 3, 2]);
  assert.equal(state.over, true);
  assert.equal(cardOf(game, 0).note, 'Winner');
  assert.equal(cardOf(game, 0).lives.filter((l) => l === 'full').length, 5);
});

test('the card says what to beat and how much is missing', () => {
  const after = (...labels) => {
    const game = naula(AB, 57);
    return cardOf({ ...game, darts: [...game.darts, ...labels] }, 1);
  };
  assert.equal(cardOf(naula(AB), 0).note, '');
  assert.equal(after().note, 'Beat 57');
  assert.equal(after('20').note, '20, needs 38 more');
  assert.equal(after('20', 'D19').note, '58', '38 more was exactly enough');
  assert.deepEqual([after('20', '20', '17').note, after('20', '20', '17').tone], ['57, lost a life', 'bad']);
});

test('undo goes back through a lost life, a second try, a knock-out and the win', () => {
  let game = naula(ABC, ...Array(4).fill([60, 5, 6]).flat(), 78, 12, 5, 6, ...Array(4).fill([60, 5]).flat(), 60, 5, 5);
  assert.equal(play(game).over, true);
  for (let n = game.darts.length - 1; n >= 0; n--) {
    const expected = play({ ...game, darts: game.darts.slice(0, n) });
    game = undo(game);
    assert.deepEqual(play(game), expected);
  }
});
