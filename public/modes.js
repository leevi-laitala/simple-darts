// The rules of each game type. The engine handles players, turns, places and
// undo; a mode only says what a dart does to the player who threw it.
//
// A mode has:
//   minPlayers
//   title(options)      text for the top of the screen
//   newPlayer(options)  the fields a player starts with
//   startTurn(player)   called when a player's turn begins
//   dart(player, dart, state)
//       Apply one dart. player.darts already includes it. Return nothing to
//       carry on (the turn passes after three darts), or:
//         'end'    the turn is over early
//         'again'  the same player throws a whole new turn
//         'won'    the player is done and gets the best place still free
//         'lost'   the player is done and gets the worst place still free
//   card(player, dartsLeft, state)
//       What the card shows: { score, lives, note, tone }, where score and
//       lives are optional. dartsLeft is 0 when it isn't the player's turn.

import { checkout } from './checkout.js';
import { DARTS_PER_TURN, totalOf } from './dart.js';

// 301 and 501: count down to exactly zero.
const x01 = {
  minPlayers: 1,

  title: ({ start, doubleOut }) => `${start} · ${doubleOut ? 'Double out' : 'Single out'}`,

  newPlayer: ({ start }) => ({ score: start, scoreBeforeTurn: start, bust: false }),

  startTurn(player) {
    player.scoreBeforeTurn = player.score;
    player.bust = false;
  },

  dart(player, dart, { options }) {
    const left = player.score - dart.points;
    if (left === 0 && (!options.doubleOut || dart.multiplier === 2)) {
      player.score = 0;
      return 'won';
    }
    // With double out, 1 can't be finished, so it's a bust too.
    if (left < (options.doubleOut ? 2 : 1)) {
      player.score = player.scoreBeforeTurn;
      player.bust = true;
      return 'end';
    }
    player.score = left;
  },

  card(player, dartsLeft, { options }) {
    const { score, darts, place, bust } = player;
    if (place === 1) return { score, note: 'Winner', tone: 'good' };
    if (place) return { score, note: ordinal(place) };
    if (bust) return { score, note: 'Bust', tone: 'bad' };
    const finish = dartsLeft && checkout(score, dartsLeft, options.doubleOut);
    if (finish) return { score, note: `Finish ${finish.join(' ')}`, tone: 'good' };
    return { score, note: darts.length ? `${totalOf(darts)}` : '' };
  },
};

const ordinal = (n) => ['1st', '2nd', '3rd'][n - 1] ?? `${n}th`;

// Naula: throw more than the previous player, or lose a life.
// state.target is the total to beat, undefined for the first turn of the game.
const LIVES = 5;

const naula = {
  minPlayers: 2,

  title: () => 'Naula',

  // half:   the last life is half used, so there is no second try any more
  // retry:  this turn is the second try
  // failed: the last turn cost a life
  newPlayer: () => ({ lives: LIVES, half: false, retry: false, failed: false }),

  startTurn(player) {
    player.retry = false;
    player.failed = false;
  },

  dart(player, dart, state) {
    if (player.darts.length < DARTS_PER_TURN) return;
    const total = totalOf(player.darts);
    const failed = total <= state.target; // never true without a target

    // The first failure on the last life only halves it. The second try is
    // against the same target: the failed total is forgotten.
    if (failed && player.lives === 1 && !player.half) {
      player.half = true;
      player.retry = true;
      return 'again';
    }

    state.target = total; // also after a failure: the next player beats this
    if (!failed) return;
    player.failed = true;
    player.lives -= 1;
    if (player.lives === 0) return 'lost';
  },

  card(player, dartsLeft, { target }) {
    const { darts, place, failed, retry, half } = player;
    // Marked off from left to right, as on the chalkboard.
    const lost = LIVES - player.lives;
    const lives = Array.from({ length: LIVES }, (_, i) => {
      if (i < lost) return 'lost';
      return half && i === lost ? 'half' : 'full';
    });
    if (place === 1) return { lives, note: 'Winner', tone: 'good' };
    if (place) return { lives, note: 'Out', tone: 'bad' };

    const total = totalOf(darts);
    if (!dartsLeft && failed) return { lives, note: `${total}, lost a life`, tone: 'bad' };
    if (!dartsLeft || target === undefined) return { lives, note: darts.length ? `${total}` : '' };
    if (total > target) return { lives, note: `${total}`, tone: 'good' };
    if (darts.length) return { lives, note: `${total}, needs ${target + 1 - total} more`, tone: 'good' };
    return { lives, note: `${retry ? 'Try again, beat' : 'Beat'} ${target}`, tone: 'good' };
  },
};

export const modes = { x01, naula };
