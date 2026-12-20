// Finds one good way to finish a leg with the darts left in the turn.

import { parseDart } from './dart.js';

// How hard each dart is to hit, for a casual player. The suggestion is the
// finish with the lowest sum, so 50 is "18 D16" rather than a bullseye, but
// still "D25" when only one dart is left.
function difficulty({ number, multiplier }) {
  if (number === 25) return multiplier === 2 ? 7 : 4;
  return multiplier === 1 ? 2 : 4;
}

// Doubles people like to finish on, best first. D16 leads because hitting the
// single instead still leaves a double: 32, 16, 8, 4, 2.
const FAVOURITE_DOUBLES = [16, 20, 8, 18, 12, 10, 4, 14, 6, 2];

// Every dart that scores, highest first.
const DARTS = [];
for (let n = 1; n <= 20; n++) DARTS.push(`${n}`, `D${n}`, `T${n}`);
DARTS.push('25', 'D25');
DARTS.forEach((label, i) => (DARTS[i] = parseDart(label)));
DARTS.sort((a, b) => b.points - a.points);

// Returns labels such as ["19", "D16"], or null if there is no way to finish.
export function checkout(score, dartsLeft, doubleOut) {
  let best = null;

  function consider(darts) {
    const last = darts.at(-1);
    const favourite = FAVOURITE_DOUBLES.indexOf(last.number);
    const rank = [
      darts.reduce((sum, dart) => sum + difficulty(dart), 0),
      darts.length,
      doubleOut && favourite !== -1 ? favourite : 99,
    ];
    if (!best || isLower(rank, best.rank)) best = { darts, rank };
  }

  function search(left, thrown) {
    for (const dart of DARTS) {
      if (dart.points === left && (!doubleOut || dart.multiplier === 2)) {
        consider([...thrown, dart]);
      }
    }
    if (thrown.length + 1 >= dartsLeft) return;
    for (const dart of DARTS) {
      if (dart.points < left) search(left - dart.points, [...thrown, dart]);
    }
  }

  if (score > 0 && score <= 60 * dartsLeft) search(score, []);
  return best && best.darts.map((dart) => dart.label);
}

// Compares two lists of numbers, first difference wins.
function isLower(a, b) {
  const i = a.findIndex((value, index) => value !== b[index]);
  return i !== -1 && a[i] < b[i];
}
