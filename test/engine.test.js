import test from 'node:test';
import assert from 'node:assert/strict';
import { addDart, newGame, play, playOn, undo } from '../public/engine.js';
import { modes } from '../public/modes.js';

const x01 = (start, doubleOut, players, darts) =>
  ({ ...newGame('x01', { start, doubleOut }, players), darts: darts.split(' ').filter(Boolean) });
const scores = (game) => play(game).players.map((p) => p.score);
const labels = (player) => player.darts.map((d) => d.label).join(' ');

test('a miss, a triple 2 and a 15 take 21 off and pass the turn', () => {
  const state = play(x01(501, true, ['Ann', 'Bo'], '0 T2 15'));
  assert.equal(state.players[0].score, 480);
  assert.equal(state.active, 1);
});

test('the score counts down dart by dart within a turn', () => {
  assert.deepEqual(scores(x01(501, true, ['Ann'], 'T20')), [441]);
  assert.deepEqual(scores(x01(501, true, ['Ann'], 'T20 D25')), [391]);
});

test('the last turn stays on the card until that player is up again', () => {
  const players = ['Ann', 'Bo'];
  assert.equal(labels(play(x01(501, true, players, '1 2 3 4 5')).players[0]), '1 2 3');
  assert.equal(labels(play(x01(501, true, players, '1 2 3 4 5 6')).players[0]), '');
  assert.equal(labels(play(x01(501, true, players, '1 2 3 4 5 6')).players[1]), '4 5 6');
});

test('turns go round all players in order', () => {
  const active = (n) => play(x01(501, true, ['A', 'B', 'C'], '1 '.repeat(n))).active;
  assert.deepEqual([0, 2, 3, 6, 9].map(active), [0, 0, 1, 2, 0]);
});

// 301 - 180 - 81 = 40 left after two turns.
const TO_40 = 'T20 T20 T20 T20 20 1';

test('double out: a double on exactly zero wins', () => {
  const state = play(x01(301, true, ['Ann'], `${TO_40} D20`));
  assert.equal(state.winner.name, 'Ann');
  assert.equal(state.over, true);
  assert.equal(state.players[0].score, 0);
});

test('double out: the bullseye counts as a double', () => {
  assert.equal(play(x01(301, true, ['Ann'], 'T20 T20 T20 T20 11 0 D25')).winner?.name, 'Ann');
});

test('double out: zero without a double, one left, and below zero all bust', () => {
  for (const turn of ['20 20', '20 19', 'T20', '10 10 T20']) {
    const state = play(x01(301, true, ['Ann', 'Bo'], `${TO_40.replace('T20 T20 T20 ', 'T20 T20 T20 0 0 0 ')} 0 0 0 ${turn}`));
    assert.equal(state.winner, null, turn);
    assert.equal(state.players[0].score, 40, turn);
    assert.equal(state.players[0].bust, true, turn);
    assert.equal(state.active, 1, `${turn} ends the turn`);
  }
});

test('single out: any dart on exactly zero wins, and one left is playable', () => {
  assert.equal(play(x01(301, false, ['Ann'], `${TO_40} 20 20`)).winner?.name, 'Ann');
  const oneLeft = play(x01(301, false, ['Ann'], `${TO_40} 20 19`));
  assert.equal(oneLeft.players[0].score, 1);
  assert.equal(oneLeft.players[0].bust, false);
  assert.equal(play(x01(301, false, ['Ann'], `${TO_40} 20 19 1`)).winner?.name, 'Ann');
});

test('single out: going below zero busts', () => {
  const state = play(x01(301, false, ['Ann', 'Bo'], `T20 T20 T20 0 0 0 T20 20 1 0 0 0 T20`));
  assert.equal(state.players[0].score, 40);
  assert.equal(state.active, 1);
});

test('undo steps back through turns, busts and wins to the exact earlier state', () => {
  const full = x01(301, true, ['Ann', 'Bo'], `T20 T20 T20 5 0 D3 T20 20 1 25 T1 0 20 20 1 1 1 D20`);
  let game = newGame('x01', full.options, full.players);
  const history = [play(game)];
  for (const dart of full.darts) history.push(play((game = addDart(game, dart))));
  assert.equal(history.at(-1).winner.name, 'Ann');
  while (history.length) {
    assert.deepEqual(play(game), history.pop());
    game = undo(game);
  }
  assert.deepEqual(undo(newGame('x01', full.options, full.players)).darts, []);
});

test('a game survives being saved as JSON', () => {
  const game = x01(501, true, ['Ann', 'Bo'], 'T20 D25 0 7');
  assert.deepEqual(play(JSON.parse(JSON.stringify(game))), play(game));
});

test('a damaged save is rejected, not scored wrongly', () => {
  for (const bad of ['T25', 'D0', '21', 'X5', '-1', '', null, 5.5]) {
    assert.throws(() => play({ ...x01(501, true, ['Ann'], ''), darts: [bad] }), undefined, String(bad));
  }
});

test('the card shows the turn total, a finish, or a bust', () => {
  const card = (darts, left) => {
    const game = x01(301, true, ['Ann', 'Bo'], darts);
    const state = play(game);
    return modes.x01.card(state.players[0], left, state);
  };
  assert.deepEqual(card('20 5', 1), { score: 276, note: '25' });
  assert.deepEqual(card('', 3), { score: 301, note: '' });
  assert.deepEqual(card('T20 T20 T20 0 0 0 T20 10 0 0 0 0', 3), { score: 51, note: 'Finish 11 D20', tone: 'good' });
  assert.deepEqual(card('T20 T20 T20 0 0 0 T20 20 1 0 0 0 T20', 0), { score: 40, note: 'Bust', tone: 'bad' });
});

// Each player needs 40 after this: 180, then 60 20 1.
const ALL_TO_40 = 'T20 T20 T20 T20 T20 T20 T20 T20 T20 T20 20 1 T20 20 1 T20 20 1';
const places = (game) => play(game).players.map((p) => p.place);

test('after a win the others can play on for the remaining places', () => {
  const players = ['Ann', 'Bo', 'Cy'];
  const won = x01(301, true, players, `${ALL_TO_40} 0 0 0 D20`);
  assert.deepEqual(places(won), [null, 1, null]);
  assert.equal(play(won).winner.name, 'Bo');
  assert.equal(play(won).over, false);
  assert.equal(play(won).active, 2);

  const later = { ...playOn(won), darts: [...won.darts, '0', '0', '0', '0', '0', '0'] };
  assert.equal(play(later).active, 2, 'Bo is skipped');

  const done = addDart(later, 'D20');
  assert.deepEqual(places(done), [3, 1, 2]);
  assert.equal(play(done).winner.name, 'Bo', 'finishing later does not change the winner');
  assert.equal(play(done).over, true);
});

test('with two players a win ends the game', () => {
  const state = play(x01(301, true, ['Ann', 'Bo'], `T20 T20 T20 0 0 0 T20 20 1 0 0 0 D20`));
  assert.equal(state.over, true);
  assert.deepEqual(state.players.map((p) => p.place), [1, 2]);
});

test('undoing the win asks again next time, undoing later darts does not', () => {
  const won = playOn(x01(301, true, ['Ann', 'Bo', 'Cy'], `${ALL_TO_40} D20`));
  assert.equal(undo(addDart(won, '5')).continued, true);
  assert.equal(undo(won).continued, false);
});

test('playing alone, the last turn stays on the card until the next dart', () => {
  const solo = (darts) => play(x01(301, true, ['Ann'], darts));
  assert.equal(labels(solo('1 2 3').players[0]), '1 2 3');
  assert.equal(solo('1 2 3').turnEnded, true);
  assert.equal(labels(solo('1 2 3 4').players[0]), '4');
  assert.equal(solo('1 2 3 4').turnEnded, false);

  const bust = solo(`${TO_40} 20 T20`);
  assert.equal(bust.players[0].bust, true);
  assert.equal(bust.players[0].score, 40);
  assert.equal(labels(bust.players[0]), '20 T20');
  const next = solo(`${TO_40} 20 T20 5`);
  assert.equal(next.players[0].bust, false);
  assert.equal(next.players[0].score, 35);
});
