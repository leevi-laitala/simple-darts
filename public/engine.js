// Players, turns and darts. No rules of any particular game (see modes.js) and
// nothing about the screen (see app.js).
//
// A game is plain data:
//   { mode: 'x01', options: {...}, players: ['Ann', 'Bo'], darts: ['T20', '5'],
//     continued: false }
//
// `continued` is true once the others have chosen to play on after the win.
// Scores are never stored. play() works them out by replaying the darts from
// the start, so undo is "remove the last dart" and saving is one JSON string.

import { DARTS_PER_TURN, parseDart } from './dart.js';
import { modes } from './modes.js';

export const newGame = (mode, options, players) =>
  ({ mode, options, players, darts: [], continued: false });

export const addDart = (game, label) => ({ ...game, darts: [...game.darts, label] });

export const playOn = (game) => ({ ...game, continued: true });

export function undo(game) {
  const undone = { ...game, darts: game.darts.slice(0, -1) };
  // If that took back the win, the next win is announced again.
  return play(undone).winner ? undone : { ...undone, continued: false };
}

// Returns the state of the game after its last dart:
//   players  each with a name, the darts of their current or last turn, their
//            final place (null while still playing), and what the mode adds
//   active   whose turn it is, as a position in `players`
//   winner   the player in first place, or null
//   over     true when nobody has anything left to play for
//   turnEnded  only when playing alone: the darts on the card are from the turn
//            that just ended, and the next dart starts a new one
// A mode can add fields of its own, such as the score to beat.
export function play(game) {
  const mode = modes[game.mode];
  const state = {
    options: game.options,
    players: game.players.map((name) => ({
      name,
      darts: [],
      place: null,
      ...mode.newPlayer(game.options),
    })),
    active: 0,
    winner: null,
    over: false,
    turnEnded: false,
  };
  const freePlaces = state.players.map((_, i) => i + 1);
  mode.startTurn(state.players[0]);

  for (const label of game.darts) {
    if (state.over) break;
    if (state.turnEnded) startTurn(state, mode);
    const player = state.players[state.active];
    const dart = parseDart(label);
    player.darts.push(dart);

    const result = mode.dart(player, dart, state);
    if (result === 'again') {
      player.darts = [];
      continue;
    }
    if (result === 'won' || result === 'lost') {
      player.place = result === 'won' ? freePlaces.shift() : freePlaces.pop();
      const playing = state.players.filter((p) => p.place === null);
      if (playing.length === 1) playing[0].place = freePlaces.pop();
      state.winner = state.players.find((p) => p.place === 1) ?? null;
      state.over = playing.length <= 1;
    }
    if (!state.over && (result || player.darts.length === DARTS_PER_TURN)) nextTurn(state, mode);
  }
  return state;
}

function nextTurn(state, mode) {
  const previous = state.active;
  do {
    state.active = (state.active + 1) % state.players.length;
  } while (state.players[state.active].place !== null);
  // Alone, clearing the card now would hide the last dart, or a bust, at once.
  if (state.active === previous) state.turnEnded = true;
  else startTurn(state, mode);
}

function startTurn(state, mode) {
  state.turnEnded = false;
  const player = state.players[state.active];
  player.darts = [];
  mode.startTurn(player);
}
